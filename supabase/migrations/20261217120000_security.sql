-- =============================================================================
-- BLOOM security slice: RLS lockdown, public gift view, PIN attempt log.
--
-- Additive and idempotent: safe to re-run. It never drops or rewrites gift
-- data columns, and it leaves existing rows (including the live gift's salt
-- and pin_hash) untouched.
--
-- DO NOT APPLY TO PRODUCTION until the RPC-only client is deployed: it enables
-- RLS on gifts/photos, which the old direct-table client cannot survive.
-- Cutover order, rollback and live-gift verification: supabase/README.md.
-- Post-apply assertions: supabase/verify-security.sql.
-- =============================================================================

-- 1. Management-token hash for sender-only revocation (nullable; the live
--    gift's token is backfilled separately, never in this migration).
alter table gifts add column if not exists manage_token_hash text;

-- 2. PIN attempt log. Only security-definer functions write here; API roles
--    are denied by RLS (see step 4).
create table if not exists pin_attempts (
  gift_id uuid,
  attempted_at timestamptz default now(),
  success boolean
);

-- 3. The only anon-readable surface: exactly the columns the open link needs
--    before the PIN. This is intentionally a plain owner-rights view, not
--    security_invoker: anon is denied on `gifts` itself, and the view is the
--    narrow replacement for the direct read.
create or replace view gift_public
with (security_invoker = false) as
select id, sender_name, recipient_name, scheduled_for, bouquet_style, sticker_theme
  from gifts;

-- The view is auto-updatable and runs with owner rights, and Supabase's
-- default privileges hand anon/authenticated ALL on new public relations:
-- strip every write grant, then hand back read-only access.
revoke all on gift_public from anon, authenticated;
revoke all on gift_public from public;
grant select on gift_public to anon;

-- 4. RLS lockdown. gifts/photos get NO anon policies: direct access returns
--    nothing. Reads go through gift_public and, after the PIN, through
--    security-definer RPCs.
alter table gifts enable row level security;
alter table photos enable row level security;
alter table pin_attempts enable row level security;

-- pin_attempts: an explicit restrictive deny, so it stays closed even if a
-- permissive policy is ever added by mistake.
drop policy if exists pin_attempts_deny_api_roles on pin_attempts;
create policy pin_attempts_deny_api_roles on pin_attempts
  as restrictive
  for all
  to anon, authenticated
  using (false)
  with check (false);
