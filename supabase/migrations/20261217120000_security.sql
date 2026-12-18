-- =============================================================================
-- BLOOM security slice: RLS lockdown, public gift view, PIN attempt log.
--
-- Additive and idempotent: safe to re-run. It never drops or rewrites gift
-- data columns, and it leaves existing rows (including the live gift's salt
-- and pin_hash) untouched.
--
-- THIS FILE IS APPLIED IN TWO PHASES (cutover: supabase/README.md):
--   PHASE 1 - everything above the "PHASE 3 - LOCKDOWN" marker. Additive
--     objects only; safe while the old direct-table client is live.
--   PHASE 3 - the marked section at the end. It enables RLS on gifts/photos,
--     which the old client cannot survive: run it only after the new client
--     is deployed and the recipient's installed PWA has picked it up.
--
-- Post-apply assertions: supabase/verify-security.sql.
-- =============================================================================

-- =============================================================================
-- PHASE 1 - ADDITIVE (safe with the old client live)
-- =============================================================================

-- 1. Management-token hash for sender-only revocation (nullable; the live
--    gift's token is backfilled separately, never in this migration).
alter table gifts add column if not exists manage_token_hash text;

-- 2. PIN attempt log. Only security-definer functions write here; API roles
--    are denied by RLS below. This is a new table the old client never
--    touches, so its RLS and deny policy ship with the additive part.
create table if not exists pin_attempts (
  gift_id uuid,
  attempted_at timestamptz default now(),
  success boolean
);

alter table pin_attempts enable row level security;

-- An explicit restrictive deny, so pin_attempts stays closed even if a
-- permissive policy is ever added by mistake.
drop policy if exists pin_attempts_deny_api_roles on pin_attempts;
create policy pin_attempts_deny_api_roles on pin_attempts
  as restrictive
  for all
  to anon, authenticated
  using (false)
  with check (false);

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

-- =============================================================================
-- PHASE 3 - LOCKDOWN (breaks the old direct-table client)
--
-- RLS with no anon policies: direct access to gifts/photos returns nothing.
-- Reads go through gift_public and, after the PIN, through security-definer
-- RPCs. Cutover order, rollback and live-gift verification: supabase/README.md.
-- Do not run this section until the new client is live on the recipient's
-- device.
-- =============================================================================

alter table gifts enable row level security;
alter table photos enable row level security;
