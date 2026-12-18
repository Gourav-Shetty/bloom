# Supabase

BLOOM's backend is Supabase: Postgres for gifts and Storage for the photos.

- `schema.sql` - full reference schema for a fresh project. It mirrors every
  migration: the original `gifts`/`photos` tables, the security objects (view,
  RLS, `pin_attempts`, `manage_token_hash`), the PIN-verification and write
  RPCs, the management-state RPC, and the `photos` storage bucket policies.
- `migrations/` - ordered SQL migrations for the existing project. Each one is
  additive and idempotent; apply in filename order.
- `verify-security.sql` - runnable post-migration assertions with their
  expected results documented inline.

The storage bucket is **`photos`** (private). Older docs that say
`bloom-media` are wrong.

## Migrations

| file | what it does |
|---|---|
| `20261217120000_security.sql` | RLS lockdown on `gifts`/`photos`, owner-rights `gift_public` view, `pin_attempts` log with a deny policy, nullable `gifts.manage_token_hash`. |
| `20261217120100_verify_pin.sql` | `verify_gift_pin(gift_id, pin)`: the server-side hash check (legacy `sha256(pin || salt)` compatible), attempt log and 5-in-15-minutes lockout. |
| `20261217120200_write_rpcs.sql` | `gift_rate_limits` plus the only write paths: `create_gift` (5 gifts per IP per hour), `add_gift_photo` (manage-token authorised), `record_gift_metric` (whitelisted counters). |
| `20261217120300_manage.sql` | `get_manage_state(gift_id, token)`: the anon-callable, security-definer summary behind the sender's management link. Returns `null` unless `sha256(token)` matches `manage_token_hash`. |
| `20261217120400_storage.sql` | `photos` bucket limits (8MB, `image/jpeg|png|webp|heic`) and object policies: anon may only insert in that bucket; never select, update or delete. |

This README's cutover section stays authoritative for ordering.

## Local rehearsal (needs Docker + the Supabase CLI)

Not every machine has Docker, so this rehearsal is best-effort; production
verification happens at cutover (see below).

```bash
supabase start
```

Then, in the local Studio SQL editor (http://localhost:54323):

1. Run the two original `CREATE TABLE` statements at the top of `schema.sql`
   (everything above the "Security slice" marker).
2. Seed a legacy gift and one photo:

   ```sql
   insert into gifts
     (sender_name, recipient_name, monogram, salt, pin_hash, message, bouquet_style, sticker_theme)
   values
     ('Romeo', 'Juliet', 'RJ', 'demosalt',
      encode(digest('1234demosalt', 'sha256'), 'hex'),
      'My dearest Juliet', 'blushing-roses', 'red-valentine')
   returning id;

   insert into photos (gift_id, storage_path, order_index)
   values ('<the id above>', '<the id above>/photo-1.jpg', 0);
   ```

3. Run the function migrations in order: `20261217120000_security.sql`,
   `20261217120100_verify_pin.sql`, `20261217120200_write_rpcs.sql`,
   `20261217120300_manage.sql` (`20261217120400_storage.sql` needs the
   `storage` schema - see below).
4. Run `verify-security.sql`; every block must PASS (section 13 shows the
   expected error).
5. Re-run the migrations; they must not error and the checks must still pass
   (idempotency).

Expected anon behaviour:

```sql
set role anon;
select * from gift_public;        -- public columns only
select * from gifts;             -- 0 rows
select pin_hash from gift_public; -- ERROR: column does not exist
```

## Storage (`photos` bucket)

The bucket is private and exists in the dashboard; `20261217120400_storage.sql`
only tightens it. Apply it in the dashboard SQL editor with the other
migrations (it needs the `storage` schema, so it cannot be rehearsed in a bare
Postgres like the function migrations).

1. Storage -> `photos` bucket exists (private). If not, create it first: the
   migration raises rather than silently skipping.
2. Apply `migrations/20261217120400_storage.sql`.
3. Verify in the SQL editor:

   ```sql
   select id, public, file_size_limit, allowed_mime_types
     from storage.buckets where id = 'photos';
   -- photos | false | 8388608 | {image/jpeg,image/png,image/webp,image/heic}

   select policyname, roles, cmd, permissive
     from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
    order by policyname;
   ```

4. Drop any other permissive policy on `storage.objects` that an old setup left
   for `anon`: permissive policies OR together, so one leftover "allow all"
   would re-open the bucket despite the new ones.
5. Exercise it at cutover: a valid JPEG/PNG upload from compose succeeds, a
   9MB file and a PDF are rejected by Storage itself (`supabase start` storage
   logs locally, or the network tab on the deployed app), and opening a gift
   returns signed photo URLs from `sign-gift-media`.

`anon` gets no SELECT on `storage.objects`: Storage implements both listing and
signed-URL creation as SELECT, so any read policy would expose every gift's
objects. Media URLs are signed server-side by the `sign-gift-media` edge
function after it re-verifies the PIN.

## Edge functions

`supabase/functions/sign-gift-media` hands the recipient's browser short-lived
(10 minute) signed URLs for one gift's photos. It takes `{ gift_id, pin }`,
re-verifies the PIN through `verify_gift_pin` (same attempt log and lockout
rules; failures come back as the same `WRONG_PIN`/`LOCKED` payload) and only
then signs with the service role. Since the bucket grants anon no SELECT, this
is the only path from a photo row to a media URL.

`supabase/functions/revoke-gift` permanently deletes a gift: it verifies the
management token against `manage_token_hash`, removes the gift's storage
objects (registered photo paths, the video, and anything left under the gift's
folder), then deletes the gift row (photo rows cascade). It needs the service
role, which Supabase injects as `SUPABASE_SERVICE_ROLE_KEY`; it never lives in
this repo.

```bash
# Deploy (from the repo root, with the project linked and the CLI logged in):
supabase functions deploy revoke-gift

# Serve it locally (needs Docker) with the same env names:
supabase functions serve revoke-gift --env-file supabase/.env.local

# Invoke it against a seeded gift:
curl -i -X POST http://localhost:54321/functions/v1/revoke-gift \
  -H "Authorization: Bearer <anon key>" \
  -H "Content-Type: application/json" \
  -d '{"gift_id":"<gift uuid>","token":"<raw manage token>"}'
```

Deployment is part of the final deploy walkthrough; nothing here touches
production by itself.

## Backfilling the live gift's manage token

Gifts created before the management link existed have a `null`
`manage_token_hash` and no management link. To issue one for the live gift, run
this **once** in the dashboard SQL editor with the live gift id filled in, and
copy the returned token immediately - it is shown only once:

```sql
with token as (
  select replace(gen_random_uuid()::text, '-', '')
      || replace(gen_random_uuid()::text, '-', '') as raw
)
update gifts g
   set manage_token_hash = encode(sha256(convert_to(t.raw, 'UTF8')), 'hex')
  from token t
 where g.id = '<LIVE_GIFT_ID>'
returning t.raw as manage_token;
```

The management link is then `<app origin>/manage/<LIVE_GIFT_ID>/<manage_token>`.
Hand it to the sender and store it nowhere else: re-running the snippet rotates
the token and invalidates the previous link.

## Cutover: applying the security migration to production

`20261217120000_security.sql` enables RLS on `gifts`/`photos`. The old client
reads those tables directly, so it breaks the moment the migration lands.
**Apply it only after the new client is deployed**, and verify the live gift
immediately after.

Order:

1. The new, RPC-only client is deployed and live on Vercel. The additive
   function migrations it needs are already applied (they do not break the old
   client).
2. Record preflight facts: the live gift id, its `salt`/`pin_hash` presence,
   its photo count, and `select count(*) from gifts`.
3. Take a backup (dashboard database backup, or export the live gift row and
   its `photos` rows).
4. Apply `migrations/20261217120000_security.sql` (dashboard SQL editor, or
   `supabase db push` when linked). Never with a service-role key in the repo.
5. Immediately run `verify-security.sql` with the live gift id set in
   section 12. Every block must PASS.
6. Immediately open the live gift link on a phone: PIN screen renders, the
   correct PIN opens it, photos scratch, music plays. Then create a test gift
   through the compose flow.
7. Only then consider the change closed.

Rollback, if step 5 or 6 fails (the migration changes no gift data):

```sql
alter table gifts disable row level security;
alter table photos disable row level security;
alter table pin_attempts disable row level security;
drop view if exists gift_public;
-- manage_token_hash and pin_attempts can stay: the old client ignores them.
```

Then redeploy the previous client.

## Notes

- `gift_public` is deliberately an owner-rights view (`security_invoker =
  false`) so `anon` can read it while `gifts` itself is RLS-denied. Do not
  "harden" it to `security_invoker = true`; that would lock the recipient out.
- `gift_public` is read-only: all grants for `anon`/`authenticated` are revoked
  and only `SELECT` is handed back to `anon`. It is an auto-updatable view, so
  re-granting write access would let the anon key edit or delete gifts through
  it. `verify-security.sql` asserts this.
- `gifts`, `photos` and `pin_attempts` have RLS enabled with no permissive
  anon policies. All access is the view (public columns) or security-definer
  RPCs (everything else).
- Service-role keys never enter the repo or a committed `.env`.
