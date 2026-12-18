-- =============================================================================
-- BLOOM security slice: server-side PIN verification with lockout.
--
-- Additive and idempotent: it only creates/replaces one function and its
-- grants. No table, column or row is touched.
--
-- The client sends the raw PIN over the anon API; hashing, the attempt log and
-- the lockout all happen here, so the salt and pin_hash never leave the DB.
-- Legacy rows keep working: pin_hash is still sha256(pin || salt) as hex.
--
-- Depends on 20261217120000_security.sql (pin_attempts, RLS lockdown).
-- Apply before deploying the RPC-only client (it does not break the old one).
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

  -- pgcrypto lives in the `extensions` schema on Supabase and search_path is
  -- empty here, so sha256 is schema-qualified.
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

-- The recipient-facing anon role calls it from the lock screen, and the
-- sign-gift-media edge function calls it as service_role (its own role, not
-- anon). It stays unavailable to the other API roles we revoke from PUBLIC.
revoke all on function public.verify_gift_pin(uuid, text) from public;
grant execute on function public.verify_gift_pin(uuid, text) to anon;
grant execute on function public.verify_gift_pin(uuid, text) to service_role;
