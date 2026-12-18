CREATE TABLE gifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  sender_name TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  monogram VARCHAR(2) NOT NULL,
  salt TEXT NOT NULL,
  pin_hash TEXT NOT NULL,
  message TEXT NOT NULL,
  bouquet_style TEXT NOT NULL,
  sticker_theme TEXT NOT NULL,
  video_path TEXT,
  spotify_track_id TEXT,
  scheduled_for TIMESTAMP WITH TIME ZONE,
  opened_at TIMESTAMP WITH TIME ZONE,
  replay_count INTEGER DEFAULT 0,
  music_played_at TIMESTAMP WITH TIME ZONE,
  reveal_completed_at TIMESTAMP WITH TIME ZONE,
  photos_scratched_count INTEGER DEFAULT 0
);

CREATE TABLE photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gift_id UUID REFERENCES gifts(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  order_index INTEGER NOT NULL
);

-- =============================================================================
-- Security slice (mirrors migrations/20261217120000_security.sql)
-- =============================================================================

ALTER TABLE gifts ADD COLUMN IF NOT EXISTS manage_token_hash TEXT;

CREATE TABLE IF NOT EXISTS pin_attempts (
  gift_id UUID,
  attempted_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  success BOOLEAN
);

CREATE OR REPLACE VIEW gift_public
WITH (security_invoker = false) AS
SELECT id, sender_name, recipient_name, scheduled_for, bouquet_style, sticker_theme
FROM gifts;

-- Read-only: default privileges grant ALL on new relations to API roles.
REVOKE ALL ON gift_public FROM anon, authenticated;
REVOKE ALL ON gift_public FROM public;
GRANT SELECT ON gift_public TO anon;

ALTER TABLE gifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE pin_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS pin_attempts_deny_api_roles ON pin_attempts;
CREATE POLICY pin_attempts_deny_api_roles ON pin_attempts
  AS RESTRICTIVE
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- =============================================================================
-- Server-side PIN verification (mirrors
-- migrations/20261217120100_verify_pin.sql)
-- =============================================================================

create or replace function public.verify_gift_pin(p_gift_id uuid, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_salt text;
  v_pin_hash text;
  v_fail_count int;
  v_last_fail timestamptz;
  v_retry int;
  v_gift jsonb;
  v_photos jsonb;
begin
  if p_gift_id is null then
    return jsonb_build_object('ok', false, 'code', 'WRONG_PIN');
  end if;

  -- Serialize attempts per gift: without this, parallel guesses all read the
  -- same failure count and slip past the lockout.
  perform pg_advisory_xact_lock(hashtextextended(p_gift_id::text, 0));

  -- 1. Lockout first, before the hash check, so guesses are refused even when
  --    one of them would be correct. Rule: 5 failures within 15 minutes lock
  --    the gift for 15 minutes after the most recent failure.
  select count(*), max(attempted_at)
    into v_fail_count, v_last_fail
    from public.pin_attempts
   where gift_id = p_gift_id
     and success = false
     and attempted_at > now() - interval '15 minutes';

  if v_fail_count >= 5 then
    v_retry := ceil(extract(epoch from (v_last_fail + interval '15 minutes' - now())))::int;
    if v_retry > 0 then
      return jsonb_build_object('ok', false, 'code', 'LOCKED', 'retry_after_seconds', v_retry);
    end if;
  end if;

  -- 2. Hash check, legacy-compatible: sha256(pin || salt) as hex. An unknown
  --    gift answers WRONG_PIN like a bad PIN (the id is public anyway).
  select salt, pin_hash
    into v_salt, v_pin_hash
    from public.gifts
   where id = p_gift_id;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'WRONG_PIN');
  end if;

  if p_pin is null
     or encode(extensions.sha256(convert_to(p_pin || v_salt, 'UTF8')), 'hex') is distinct from v_pin_hash then
    insert into public.pin_attempts (gift_id, success) values (p_gift_id, false);

    -- The attempt that reaches the threshold already reports LOCKED.
    select count(*), max(attempted_at)
      into v_fail_count, v_last_fail
      from public.pin_attempts
     where gift_id = p_gift_id
       and success = false
       and attempted_at > now() - interval '15 minutes';

    if v_fail_count >= 5 then
      v_retry := ceil(extract(epoch from (v_last_fail + interval '15 minutes' - now())))::int;
      return jsonb_build_object('ok', false, 'code', 'LOCKED',
                                'retry_after_seconds', greatest(v_retry, 1));
    end if;

    return jsonb_build_object('ok', false, 'code', 'WRONG_PIN');
  end if;

  -- 3. Success clears the failure window and records the open.
  delete from public.pin_attempts where gift_id = p_gift_id and success = false;
  insert into public.pin_attempts (gift_id, success) values (p_gift_id, true);

  update public.gifts
     set opened_at = now()
   where id = p_gift_id
     and opened_at is null;

  -- 4. The private payload: exactly the GiftPrivate fields (never salt,
  --    pin_hash or manage_token_hash) plus the photo refs.
  select jsonb_build_object(
           'id', g.id,
           'sender_name', g.sender_name,
           'recipient_name', g.recipient_name,
           'scheduled_for', g.scheduled_for,
           'bouquet_style', g.bouquet_style,
           'sticker_theme', g.sticker_theme,
           'monogram', g.monogram,
           'message', g.message,
           'spotify_track_id', g.spotify_track_id,
           'opened_at', g.opened_at,
           'replay_count', coalesce(g.replay_count, 0),
           'music_played_at', g.music_played_at,
           'reveal_completed_at', g.reveal_completed_at,
           'photos_scratched_count', coalesce(g.photos_scratched_count, 0)
         )
    into v_gift
    from public.gifts g
   where g.id = p_gift_id;

  select coalesce(
           jsonb_agg(
             jsonb_build_object('id', p.id, 'storage_path', p.storage_path, 'order_index', p.order_index)
             order by p.order_index
           ),
           '[]'::jsonb
         )
    into v_photos
    from public.photos p
   where p.gift_id = p_gift_id;

  return jsonb_build_object('ok', true, 'gift', v_gift, 'photos', v_photos);
end;
$$;

revoke all on function public.verify_gift_pin(uuid, text) from public;
grant execute on function public.verify_gift_pin(uuid, text) to anon;
grant execute on function public.verify_gift_pin(uuid, text) to service_role;

-- =============================================================================
-- RPC-only writes (mirrors migrations/20261217120200_write_rpcs.sql)
-- =============================================================================

-- Rate-limit ledger: one row per created gift, keyed by the caller IP.
create table if not exists public.gift_rate_limits (
  ip text not null,
  created_at timestamptz not null default now()
);

create index if not exists gift_rate_limits_ip_created_at_idx
  on public.gift_rate_limits (ip, created_at);

alter table public.gift_rate_limits enable row level security;

revoke all on table public.gift_rate_limits from public, anon, authenticated;

drop policy if exists gift_rate_limits_deny_api_roles on public.gift_rate_limits;
create policy gift_rate_limits_deny_api_roles on public.gift_rate_limits
  as restrictive
  for all
  to anon, authenticated
  using (false)
  with check (false);

-- create_gift: the only way a gift comes into existence.
create or replace function public.create_gift(
  p_sender text,
  p_recipient text,
  p_monogram text,
  p_pin text,
  p_message text,
  p_bouquet text,
  p_theme text,
  p_spotify text,
  p_scheduled timestamptz
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ip text;
  v_recent int;
  v_salt text;
  v_manage_token text;
  v_gift_id uuid;
begin
  -- The wizard validates this too, but the server is the source of truth:
  -- a malformed PIN would make the gift impossible to open.
  if p_pin is null or p_pin !~ '^\d{4}$' then
    raise exception 'INVALID_PIN';
  end if;

  -- x-forwarded-for may be a list ("client, proxy"); the first entry is the client.
  v_ip := coalesce(
    trim(split_part(
      nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for',
      ',', 1
    )),
    ''
  );

  if v_ip <> '' then
    perform pg_advisory_xact_lock(hashtextextended(v_ip, 0));

    select count(*)
      into v_recent
      from public.gift_rate_limits
     where ip = v_ip
       and created_at > now() - interval '1 hour';

    if v_recent >= 5 then
      raise exception 'RATE_LIMITED';
    end if;
  end if;

  -- 16 random bytes for the salt, 32 for the one-time management token.
  v_salt := replace(gen_random_uuid()::text, '-', '');
  v_manage_token := replace(gen_random_uuid()::text, '-', '')
                     || replace(gen_random_uuid()::text, '-', '');

  insert into public.gifts (
    sender_name, recipient_name, monogram, salt, pin_hash, message,
    bouquet_style, sticker_theme, spotify_track_id, scheduled_for,
    manage_token_hash
  ) values (
    p_sender,
    p_recipient,
    upper(left(coalesce(p_monogram, ''), 2)),
    v_salt,
    encode(extensions.sha256(convert_to(coalesce(p_pin, '') || v_salt, 'UTF8')), 'hex'),
    p_message,
    p_bouquet,
    p_theme,
    p_spotify,
    p_scheduled,
    encode(extensions.sha256(convert_to(v_manage_token, 'UTF8')), 'hex')
  )
  returning id into v_gift_id;

  if v_ip <> '' then
    insert into public.gift_rate_limits (ip) values (v_ip);
  end if;

  return jsonb_build_object('gift_id', v_gift_id, 'manage_token', v_manage_token);
end;
$$;

-- add_gift_photo: the token proves the caller created this gift, so a
-- stranger cannot attach photos to someone else's gift.
create or replace function public.add_gift_photo(
  p_gift_id uuid,
  p_manage_token text,
  p_path text,
  p_order int
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hash text;
begin
  select manage_token_hash
    into v_hash
    from public.gifts
   where id = p_gift_id;

  if not found
     or v_hash is null
     or encode(extensions.sha256(convert_to(coalesce(p_manage_token, ''), 'UTF8')), 'hex') is distinct from v_hash then
    raise exception 'INVALID_MANAGE_TOKEN';
  end if;

  -- A photo may only live inside its own gift's folder, so one valid token
  -- cannot point a gift at another gift's (or an arbitrary) object. The
  -- client only ever sends "<gift id>/<uuid>.<ext>", so `..` is never legit.
  if p_path is null
     or p_path not like p_gift_id::text || '/%'
     or p_path like '%..%' then
    raise exception 'INVALID_PHOTO_PATH';
  end if;

  -- At most six photos per gift (orders 0-5).
  if p_order is null or p_order < 0 or p_order > 5 then
    raise exception 'INVALID_PHOTO_ORDER';
  end if;

  insert into public.photos (gift_id, storage_path, order_index)
  values (p_gift_id, p_path, p_order);
end;
$$;

-- record_gift_metric: whitelisted counters only, so a caller cannot write
-- arbitrary columns through this RPC.
create or replace function public.record_gift_metric(
  p_gift_id uuid,
  p_metric text
) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  case p_metric
    when 'music' then
      update public.gifts
         set music_played_at = now()
       where id = p_gift_id
         and music_played_at is null;
    when 'reveal' then
      update public.gifts
         set reveal_completed_at = now()
       where id = p_gift_id
         and reveal_completed_at is null;
    when 'replay' then
      update public.gifts
         set replay_count = coalesce(replay_count, 0) + 1
       where id = p_gift_id;
    when 'scratch' then
      update public.gifts
         set photos_scratched_count = coalesce(photos_scratched_count, 0) + 1
       where id = p_gift_id;
    else
      raise exception 'INVALID_METRIC';
  end case;
end;
$$;

revoke all on function public.create_gift(text, text, text, text, text, text, text, text, timestamptz) from public;
revoke all on function public.add_gift_photo(uuid, text, text, int) from public;
revoke all on function public.record_gift_metric(uuid, text) from public;

grant execute on function public.create_gift(text, text, text, text, text, text, text, text, timestamptz) to anon;
grant execute on function public.add_gift_photo(uuid, text, text, int) to anon;
grant execute on function public.record_gift_metric(uuid, text) to anon;

-- =============================================================================
-- Sender-only management state (mirrors
-- migrations/20261217120300_manage.sql)
-- =============================================================================

create or replace function public.get_manage_state(p_gift_id uuid, p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_gift public.gifts%rowtype;
  v_photos_count int;
begin
  select * into v_gift from public.gifts where id = p_gift_id;

  if not found
     or v_gift.manage_token_hash is null
     or encode(extensions.sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex') is distinct from v_gift.manage_token_hash then
    return null;
  end if;

  select count(*) into v_photos_count from public.photos where gift_id = p_gift_id;

  return jsonb_build_object(
    'recipient_name', v_gift.recipient_name,
    'created_at', v_gift.created_at,
    'photos_count', v_photos_count
  );
end;
$$;

revoke all on function public.get_manage_state(uuid, text) from public;
grant execute on function public.get_manage_state(uuid, text) to anon;

-- =============================================================================
-- Storage bucket and object policies (mirrors
-- migrations/20261217120400_storage.sql)
-- =============================================================================
-- The migration assumes the dashboard-created bucket; this reference schema
-- creates it so a fresh project needs no manual step, then applies the same
-- limits and policies.

insert into storage.buckets (id, name, public)
values ('photos', 'photos', false)
on conflict (id) do nothing;

update storage.buckets
   set public = false,
       file_size_limit = 8388608,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
 where id = 'photos';

-- The client only ever inserts new photos while composing a gift. It gets no
-- SELECT: Storage implements listing and signed-URL creation as the same
-- SELECT, so any read policy would expose every gift's objects. Reads are
-- signed by the sign-gift-media edge function with the service role.
drop policy if exists "photos anon upload" on storage.objects;
create policy "photos anon upload" on storage.objects
  for insert
  to anon
  with check (bucket_id = 'photos');

-- Removes the read policy an earlier draft created, and any legacy one.
drop policy if exists "photos anon read" on storage.objects;

-- Restrictive policies always AND with permissive grants, so update/delete
-- stay denied even if an old "allow all" policy survives on the project.
drop policy if exists "photos anon no update" on storage.objects;
create policy "photos anon no update" on storage.objects
  as restrictive
  for update
  to anon
  using (false)
  with check (false);

drop policy if exists "photos anon no delete" on storage.objects;
create policy "photos anon no delete" on storage.objects
  as restrictive
  for delete
  to anon
  using (false);

-- Restrictive deny: a leftover permissive SELECT policy would otherwise OR
-- with this and re-open the bucket. service_role bypasses RLS.
drop policy if exists "photos anon no select" on storage.objects;
create policy "photos anon no select" on storage.objects
  as restrictive
  for select
  to anon
  using (false);
