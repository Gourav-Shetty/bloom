# Supabase

BLOOM's backend is Supabase: Postgres for gifts and Storage for the photos.

- `schema.sql` - full reference schema for a fresh project: the original
  `gifts`/`photos` tables plus the security objects (view, RLS, `pin_attempts`,
  `manage_token_hash`).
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

Later migrations (`verify_pin`, write RPCs, manage, storage) are owned by their
tasks; this README's cutover section stays authoritative for ordering.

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

3. Run `migrations/20261217120000_security.sql`.
4. Run `verify-security.sql`; every block must PASS (section 13 shows the
   expected error).
5. Re-run the migration; it must not error and the checks must still pass
   (idempotency).

Expected anon behaviour:

```sql
set role anon;
select * from gift_public;        -- public columns only
select * from gifts;             -- 0 rows
select pin_hash from gift_public; -- ERROR: column does not exist
```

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
