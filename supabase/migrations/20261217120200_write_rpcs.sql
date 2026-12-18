-- =============================================================================
-- BLOOM security slice: RPC-only writes with per-IP rate limiting.
--
-- Additive and idempotent: it creates/replaces three functions and one
-- bookkeeping table. No gift, photo or pin_attempts row is touched.
--
-- After this migration the anon client never inserts/updates tables directly:
--   create_gift        - inserts the gift, owns salt/pin_hash/manage_token,
--                        limited to 5 gifts per IP per hour; rejects a PIN
--                        that is not exactly 4 digits
--   add_gift_photo     - inserts a photo row, authorised by the manage token;
--                        the path must sit inside the gift's folder and the
--                        order must be 0-5
--   record_gift_metric - whitelisted counters (music|reveal|replay|scratch)
--
-- Depends on 20261217120000_security.sql (RLS lockdown, manage_token_hash)
-- and 20261217120100_verify_pin.sql (the same token-hash style).
-- Apply before deploying the RPC-only client.
-- =============================================================================

-- 1. Rate-limit ledger: one row per created gift, keyed by the caller IP.
--    Only the security-definer function touches it; API roles stay denied.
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

-- 2. create_gift: the only way a gift comes into existence.
--
--    The caller IP is read from the request headers PostgREST exposes. When
--    the header is absent (local dev, direct psql) the limit is skipped
--    rather than blocking everyone. The advisory lock serialises parallel
--    calls from the same IP so they cannot all pass the count check.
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

  -- pgcrypto lives in the `extensions` schema on Supabase and search_path is
  -- empty here, so sha256 is schema-qualified.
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

-- 3. add_gift_photo: the token proves the caller created this gift, so a
--    stranger cannot attach photos to someone else's gift.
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

-- 4. record_gift_metric: whitelisted counters only, so a caller cannot write
--    arbitrary columns through this RPC.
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

-- 5. Only the anon (unauthenticated visitor) role may call these; they stay
--    unavailable to API roles we revoke from PUBLIC.
revoke all on function public.create_gift(text, text, text, text, text, text, text, text, timestamptz) from public;
revoke all on function public.add_gift_photo(uuid, text, text, int) from public;
revoke all on function public.record_gift_metric(uuid, text) from public;

grant execute on function public.create_gift(text, text, text, text, text, text, text, text, timestamptz) to anon;
grant execute on function public.add_gift_photo(uuid, text, text, int) to anon;
grant execute on function public.record_gift_metric(uuid, text) to anon;
