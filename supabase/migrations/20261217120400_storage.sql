-- =============================================================================
-- BLOOM security slice: storage bucket limits and object policies.
--
-- Additive and idempotent: safe to re-run. It moves or deletes no object and
-- touches no gift/photo row.
--
-- PREREQUISITE: the private `photos` bucket already exists (create it in the
-- dashboard - Storage -> New bucket - before applying this). The migration
-- raises instead of silently doing nothing when it is missing.
--
-- Apply in the dashboard SQL editor (postgres role) as part of the cutover.
-- This migration needs the `storage` schema, which a bare Postgres (PGlite or
-- a local rehearsal without Supabase) does not have, so it is verified on the
-- Supabase project at cutover, not in the unit-test rehearsal. See
-- supabase/README.md for the cutover order.
--
-- THIS FILE IS APPLIED IN TWO PHASES (cutover: supabase/README.md):
--   PHASE 1 - everything above the "PHASE 3 - LOCKDOWN" marker: bucket limits,
--     anon upload, and restrictive no-update/no-delete.
--   PHASE 3 - the marked section at the end: the anon SELECT lockdown. The old
--     client signs URLs itself (Storage implements signing as SELECT), so it
--     must wait until the new client is live.
--
-- Post-apply verification (SQL editor):
--
--   select id, public, file_size_limit, allowed_mime_types
--     from storage.buckets where id = 'photos';
--   -- expected: photos | false | 8388608 | {image/jpeg,image/png,image/webp,image/heic}
--
--   select policyname, roles, cmd, permissive
--     from pg_policies
--    where schemaname = 'storage' and tablename = 'objects'
--    order by policyname;
--   -- expected Bloom rows: anon upload (INSERT, permissive),
--   -- anon no update (UPDATE, restrictive), anon no delete (DELETE,
--   -- restrictive) and, after phase 3, anon no select (SELECT, restrictive).
--   -- There is NO permissive anon SELECT policy: signed URLs come from the
--   -- sign-gift-media edge function, which runs with the service role.
--   -- Drop any other permissive anon policy on storage.objects: it would OR
--   -- with these and re-open the bucket (the restrictive denies still win for
--   -- select/update/delete).
-- =============================================================================

-- =============================================================================
-- PHASE 1 - ADDITIVE (safe with the old client live)
-- =============================================================================

-- 1. Bucket limits. file_size_limit is in bytes (8MB); allowed_mime_types
--    gates the Content-Type at upload time, so oversized or non-image bodies
--    are rejected by Storage itself, not only by the client. The bucket is
--    private: media is only ever served through signed URLs.
do $$
begin
  if not exists (select 1 from storage.buckets where id = 'photos') then
    raise exception 'storage bucket "photos" does not exist - create it (private) before applying this migration';
  end if;
end $$;

update storage.buckets
   set public = false,
       file_size_limit = 8388608,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
 where id = 'photos';

-- 2. Object policies for the photos bucket. The client only ever needs to
--    insert new photos while composing a gift. It gets no SELECT: Storage
--    implements listing and signed-URL creation as the same SELECT, so any
--    read policy would expose every gift's objects. The sign-gift-media edge
--    function signs URLs after re-verifying the PIN, with the service role.
--    Updates and deletes stay closed: revoking a gift removes its objects from
--    the revoke-gift edge function, also with the service role.
drop policy if exists "photos anon upload" on storage.objects;
create policy "photos anon upload" on storage.objects
  for insert
  to anon
  with check (bucket_id = 'photos');

-- 3. Belt and braces against legacy permissive policies on the production
--    project: restrictive policies always AND with permissive grants, so
--    update/delete stay denied even if an old "allow all" policy survives.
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

-- =============================================================================
-- PHASE 3 - LOCKDOWN (breaks the old client's media)
--
-- The old client signs URLs itself, and Storage implements that as a SELECT
-- on storage.objects: denying SELECT before the new client is live would
-- break every gift's photos. Cutover order: supabase/README.md.
-- =============================================================================

-- Removes the read policy an earlier draft of this migration created, and any
-- legacy one with the same name, so re-applying is safe.
drop policy if exists "photos anon read" on storage.objects;

-- Restrictive deny: permissive policies OR together, so a leftover legacy
-- "allow all" SELECT from the old client would re-open the bucket. A
-- restrictive policy ANDs instead, so anon can never list or sign objects
-- even while such a policy exists. service_role bypasses RLS, so
-- sign-gift-media keeps signing server-side.
drop policy if exists "photos anon no select" on storage.objects;
create policy "photos anon no select" on storage.objects
  as restrictive
  for select
  to anon
  using (false);
