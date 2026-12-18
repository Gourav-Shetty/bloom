-- =============================================================================
-- BLOOM security slice: sender-only management state.
--
-- Additive and idempotent: it creates/replaces one function and its grants.
-- No table, column or row is touched.
--
-- get_manage_state(p_gift_id, p_token) lets the holder of the private
-- management link see a small summary before deleting anything. The raw token
-- never reaches the DB: the client sends it, the function hashes it and
-- compares the hash with gifts.manage_token_hash (same scheme as
-- create_gift/add_gift_photo in 20261217120200_write_rpcs.sql).
--
-- Returns { recipient_name, created_at, photos_count } for a valid token and
-- null for an unknown gift, a legacy gift without a management token, or a
-- wrong token - the three cases are deliberately indistinguishable.
--
-- Depends on 20261217120000_security.sql (manage_token_hash, RLS lockdown).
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

  -- pgcrypto lives in the `extensions` schema on Supabase and search_path is
  -- empty here, so sha256 is schema-qualified.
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

-- Only the anon (unauthenticated visitor) role may call it; it stays
-- unavailable to API roles we revoke from PUBLIC.
revoke all on function public.get_manage_state(uuid, text) from public;
grant execute on function public.get_manage_state(uuid, text) to anon;
