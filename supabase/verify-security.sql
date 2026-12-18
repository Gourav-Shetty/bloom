-- =============================================================================
-- BLOOM security verification
--
-- Run in the Supabase dashboard SQL editor (as `postgres`, the project owner)
-- IMMEDIATELY after applying supabase/migrations/20261217120000_security.sql,
-- and again after any later security migration.
--
-- Read-only except section 14, which creates a throwaway gift and rolls it
-- back. Every block raises
--   NOTICE  PASS: ...
-- or
--   EXCEPTION FAIL: ...   (the statement errors, so a failure is loud)
-- The final section (expected error) is commented with what you should see.
--
-- Before running, set the live gift id in section 13 if you want the live-gift
-- check; otherwise that block is skipped.
-- =============================================================================

-- 1. The public view exists.
do $$
begin
  if to_regclass('public.gift_public') is null then
    raise exception 'FAIL: view public.gift_public does not exist';
  end if;
  raise notice 'PASS: view gift_public exists';
end $$;

-- 2. The view exposes exactly the six public columns - no salt, pin_hash,
--    message, video_path, spotify_track_id or metrics.
do $$
declare
  actual text;
  expected text := 'id,sender_name,recipient_name,scheduled_for,bouquet_style,sticker_theme';
begin
  select string_agg(attname, ',' order by attnum)
    into actual
    from pg_attribute
   where attrelid = 'public.gift_public'::regclass
     and attnum > 0
     and not attisdropped;
  if actual is distinct from expected then
    raise exception 'FAIL: gift_public columns are [%], expected [%]', actual, expected;
  end if;
  raise notice 'PASS: gift_public exposes exactly [%]', expected;
end $$;

-- 3. The view is owner-rights (security_invoker = false), so anon can read it
--    even though `gifts` is RLS-denied. Do not "fix" this to true.
do $$
declare
  opts text;
begin
  select coalesce(array_to_string(reloptions, ','), '')
    into opts
    from pg_class
   where oid = 'public.gift_public'::regclass;
  if opts like '%security_invoker=true%' or opts like '%security_invoker=on%' then
    raise exception 'FAIL: gift_public is security_invoker; anon would be blocked by gifts RLS';
  end if;
  raise notice 'PASS: gift_public is an owner-rights view';
end $$;

-- 4. gifts.manage_token_hash exists, is text and nullable (the live gift has
--    no token yet; it is backfilled separately).
do $$
begin
  if not exists (
    select 1
      from information_schema.columns
     where table_schema = 'public'
       and table_name = 'gifts'
       and column_name = 'manage_token_hash'
       and data_type = 'text'
       and is_nullable = 'YES'
  ) then
    raise exception 'FAIL: gifts.manage_token_hash is missing, not text, or not nullable';
  end if;
  raise notice 'PASS: gifts.manage_token_hash exists (text, nullable)';
end $$;

-- 5. pin_attempts exists with the expected shape.
do $$
declare
  cols text;
begin
  select string_agg(column_name || ':' || data_type, ', ' order by ordinal_position)
    into cols
    from information_schema.columns
   where table_schema = 'public'
     and table_name = 'pin_attempts';
  if cols is distinct from 'gift_id:uuid, attempted_at:timestamp with time zone, success:boolean' then
    raise exception 'FAIL: pin_attempts columns are [%]', cols;
  end if;
  raise notice 'PASS: pin_attempts has the expected columns';
end $$;

-- 6. RLS is enabled (and not FORCEd) on gifts, photos and pin_attempts.
--    FORCE would break the owner-rights gift_public view.
do $$
declare
  r record;
  checked int := 0;
begin
  for r in
    select c.relname, c.relrowsecurity, c.relforcerowsecurity
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public'
       and c.relname in ('gifts', 'photos', 'pin_attempts')
  loop
    checked := checked + 1;
    if not r.relrowsecurity then
      raise exception 'FAIL: RLS is not enabled on %', r.relname;
    end if;
    if r.relforcerowsecurity then
      raise exception 'FAIL: RLS is FORCEd on %; the gift_public view would return nothing', r.relname;
    end if;
  end loop;
  if checked <> 3 then
    raise exception 'FAIL: expected 3 tables with RLS, checked %', checked;
  end if;
  raise notice 'PASS: RLS enabled (not forced) on gifts, photos, pin_attempts';
end $$;

-- 7. anon has SELECT on the view.
do $$
begin
  if not has_table_privilege('anon', 'public.gift_public', 'select') then
    raise exception 'FAIL: anon lacks SELECT on gift_public';
  end if;
  raise notice 'PASS: anon has SELECT on gift_public';
end $$;

-- 8. The view is READ-ONLY for API roles. Supabase's default privileges grant
--    ALL on new relations to anon/authenticated, and an owner-rights view is
--    auto-updatable: without the revoke, anon could edit or delete gifts
--    through it.
do $$
declare
  priv text;
  offenders text := '';
begin
  foreach priv in array array['insert', 'update', 'delete', 'truncate']
  loop
    if has_table_privilege('anon', 'public.gift_public', priv) then
      offenders := offenders || format(' anon:%s', priv);
    end if;
    if has_table_privilege('authenticated', 'public.gift_public', priv) then
      offenders := offenders || format(' authenticated:%s', priv);
    end if;
  end loop;
  if offenders <> '' then
    raise exception 'FAIL: gift_public still grants write privileges:%', offenders;
  end if;
  raise notice 'PASS: gift_public is read-only for anon/authenticated';
end $$;

-- 9. No permissive anon (or PUBLIC) policy survives on gifts/photos. If this
--    fails, the production project still has a legacy policy to remove.
do $$
declare
  offenders text;
begin
  select string_agg(format('%s.%s [%s]', schemaname, tablename, policyname), ', ')
    into offenders
    from pg_policies
   where schemaname = 'public'
     and tablename in ('gifts', 'photos')
     and permissive = 'PERMISSIVE'
     and ('anon' = any(roles) or 'public' = any(roles));
  if offenders is not null then
    raise exception 'FAIL: permissive anon policies still exist: %', offenders;
  end if;
  raise notice 'PASS: no permissive anon policies on gifts/photos';
end $$;

-- 10. pin_attempts carries the restrictive deny for API roles.
do $$
begin
  if not exists (
    select 1
      from pg_policies
     where schemaname = 'public'
       and tablename = 'pin_attempts'
       and permissive = 'RESTRICTIVE'
       and 'anon' = any(roles)
  ) then
    raise exception 'FAIL: pin_attempts has no restrictive deny policy for anon';
  end if;
  raise notice 'PASS: pin_attempts denies anon via a restrictive policy';
end $$;

-- 11. Behaviour as anon: the view is readable (but not writable), the base
--     tables disclose nothing. (Role switch is local to this block.)
do $$
declare
  n bigint;
begin
  set local role anon;

  select count(*) into n from gift_public;
  raise notice 'PASS: anon can read gift_public (% rows)', n;

  select count(*) into n from gifts;
  if n <> 0 then
    raise exception 'FAIL: anon sees % rows in gifts', n;
  end if;
  raise notice 'PASS: anon sees 0 rows in gifts';

  select count(*) into n from photos;
  if n <> 0 then
    raise exception 'FAIL: anon sees % rows in photos', n;
  end if;
  raise notice 'PASS: anon sees 0 rows in photos';

  select count(*) into n from pin_attempts;
  if n <> 0 then
    raise exception 'FAIL: anon sees % rows in pin_attempts', n;
  end if;
  raise notice 'PASS: anon sees 0 rows in pin_attempts';

  -- A write through the view must fail even if a grant ever sneaks back.
  -- (Attempted while still anon; the failed write rolls back on its own.)
  begin
    update gift_public set sender_name = sender_name;
    raise exception 'FAIL: anon can UPDATE through gift_public';
  exception
    when insufficient_privilege then
      raise notice 'PASS: anon UPDATE through gift_public is denied';
  end;

  reset role;
exception
  when others then
    reset role;
    raise;
end $$;

-- 12. pin_hash cannot be selected from the view.
do $$
begin
  begin
    execute 'select pin_hash from public.gift_public limit 1';
    raise exception 'FAIL: gift_public exposes pin_hash';
  exception
    when undefined_column then
      raise notice 'PASS: gift_public has no pin_hash column';
  end;
end $$;

-- 13. Live-gift check: paste the live gift's uuid into live_gift_id first.
do $$
declare
  live_gift_id uuid := null; -- TODO: set to the live gift's id before running
  has_salt boolean;
  has_pin_hash boolean;
  photo_count int;
  view_rows int;
begin
  if live_gift_id is null then
    raise notice 'SKIP: live-gift check (set live_gift_id in section 13)';
    return;
  end if;

  select salt is not null, pin_hash is not null
    into has_salt, has_pin_hash
    from gifts
   where id = live_gift_id;
  if not found then
    raise exception 'FAIL: live gift % not found in gifts', live_gift_id;
  end if;
  if not (has_salt and has_pin_hash) then
    raise exception 'FAIL: live gift % lost its salt or pin_hash', live_gift_id;
  end if;

  select count(*) into photo_count from photos where gift_id = live_gift_id;

  set local role anon;
  select count(*) into view_rows from gift_public where id = live_gift_id;
  reset role;

  if view_rows <> 1 then
    raise exception 'FAIL: anon sees % rows for the live gift in gift_public', view_rows;
  end if;
  raise notice 'PASS: live gift % intact (% photos) and readable through gift_public', live_gift_id, photo_count;
end $$;

-- 14. Functional PIN path under production conditions. A throwaway gift is
--     created through the anon RPC, then verify_gift_pin is called as anon
--     with a wrong PIN and must answer WRONG_PIN. This catches what static
--     checks cannot see: sha256() not resolving (pgcrypto lives in
--     `extensions` on Supabase and the functions run with search_path = '')
--     or a missing execute grant. It also checks service_role's grant, which
--     sign-gift-media needs. Everything is rolled back.
begin;

do $$
declare
  v_created jsonb;
  v_gift_id uuid;
  v_result jsonb;
begin
  if exists (select 1 from pg_roles where rolname = 'service_role')
     and not has_function_privilege('service_role', 'public.verify_gift_pin(uuid, text)', 'execute') then
    raise exception 'FAIL: service_role cannot execute verify_gift_pin (sign-gift-media needs it)';
  end if;

  set local role anon;

  select public.create_gift(
    'verify', 'verify', 'VV', '1234', 'verify', 'blushing-roses', 'red-valentine', null, null
  ) into v_created;
  v_gift_id := (v_created ->> 'gift_id')::uuid;

  select public.verify_gift_pin(v_gift_id, '0000') into v_result;

  reset role;

  if v_result ->> 'code' is distinct from 'WRONG_PIN' then
    raise exception 'FAIL: wrong PIN returned % instead of WRONG_PIN', v_result;
  end if;
  raise notice 'PASS: wrong PIN on a throwaway gift returns WRONG_PIN (sha256 resolves, grants work)';
exception
  when others then
    reset role;
    raise;
end $$;

rollback;

-- =============================================================================
-- 15. Expected error: anon cannot insert into pin_attempts.
--     Run this last, on its own. Expected:
--       ERROR: new row violates row-level security policy for table "pin_attempts"
--     (or: permission denied for table pin_attempts)
-- =============================================================================
-- begin;
-- set local role anon;
-- insert into pin_attempts (gift_id, success) values (gen_random_uuid(), false);
-- rollback;
