# BLOOM Overhaul Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Modernize, harden and beautify BLOOM into a production-ready gift experience without losing the live gift already stored in Supabase.

**Architecture:** React 19 + Vite SPA, TypeScript strict (allowJs during migration), Tailwind 4, GSAP + Motion, Supabase (Postgres + Storage) accessed exclusively through RPCs after the security slice, Vercel hosting. Pages are split into feature modules under `src/features/`.

**Tech Stack:** React 19, Vite 8, TypeScript, Tailwind CSS 4, GSAP, Motion (framer-motion successor), Supabase JS, Vitest + Testing Library + axe, vite-plugin-pwa, sharp (asset pipeline).

**Spec:** `docs/superpowers/specs/2026-12-17-bloom-overhaul-design.md`

## Global Constraints

- TypeScript `strict: true`; `allowJs` only while migrating, every touched file gets converted.
- Keep the stack: React, Vite, GSAP, Motion, Supabase, Vercel. No framework or backend replacement.
- No new features. Refactor, harden, polish only.
- Preserve the romantic scrapbook identity (cream `#FFFDD0` family, crimson `#6E1B24`, sage, tan; Playfair Display / Outfit / script accents).
- Mobile-first: 390px is the primary target; no horizontal scroll at 320px; interactive targets ≥ 44px; WCAG 2.1 AA.
- The live gift in the Supabase `gifts` table must keep opening after every slice. Legacy rows keep `salt` + `pin_hash`; verification must remain compatible with `sha256(pin + salt)`.
- Supabase migrations are additive and rehearsed locally before touching production. RLS lockdown is applied only once the new client is deployed (cutover in Task 8).
- The storage bucket is named `photos` (the README's `bloom-media` is wrong and gets corrected).
- The mock/local backend is dev-only and must be unreachable in production builds.
- Service-role keys never enter the repo or a committed `.env`.
- Work happens on branch `feat/overhaul`; delivery is a pushed branch + PR. Each slice (Phase) is approved by the user before the next starts.
- Slices: every task ends green (`npm run typecheck && npm test && npm run build`) before commit.

## Review Focus

Failure modes the spec implies but no task's happy-path tests cover; each is pinned by a test in the task named.

1. **The live gift locks her out** after a verification/RLS change (legacy hash row, existing bucket paths) — pinned in Task 8 and Task 7.
2. **iOS Safari / in-app webview**: audio autoplay stays blocked, PWA can't install, `100vh`/canvas memory breakage — pinned in Task 15 (`isInAppBrowser`, blocked-audio hint), PWA verified manually in Task 21.
3. **Photo inputs** that aren't clean JPEG/PNGs (HEIC from iPhone, 40MB files, non-images) silently break upload or canvas scratch — pinned in Task 11 and Task 19.
4. **Signed URL expiry (10 min) or a network drop mid-reveal** leaves scratched photos blank with no recovery path — pinned in Task 15.
5. **PIN lockout with clock skew / wrong-attempt spam** locks out the legitimate recipient with no understandable message or way back in — pinned in Task 8 and Task 13.

---

## Phase 1 — Foundation

### Task 1: Tooling baseline

**Files:**
- Create: `tsconfig.json`, `vitest.config.ts`, `src/test/setup.ts`
- Modify: `package.json` (scripts + devDeps), `.gitignore`
- Delete: `src/App.css` (dead Vite boilerplate; nothing imports it)

**Interfaces:**
- Produces: `npm run typecheck`, `npm test` (Vitest, jsdom, Testing Library), `npm run lint` working for every later task.

- [ ] **Step 1: Install tooling**

Run: `npm i -D typescript vitest jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom @vitest/coverage-v8`

- [ ] **Step 2: Write `tsconfig.json`**

`strict: true`, `allowJs: true`, `checkJs: false`, `jsx: "react-jsx"`, `moduleResolution: "bundler"`, `noEmit: true`, `types: ["vite/client"]`, include `src`.

- [ ] **Step 3: Write `vitest.config.ts` and `src/test/setup.ts`**

Config: `environment: 'jsdom'`, `setupFiles: ['src/test/setup.ts']`, reuse the React plugin. Setup imports `@testing-library/jest-dom/vitest`.

- [ ] **Step 4: Write a smoke test**

`src/test/smoke.test.tsx`:
```tsx
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from '../App'

describe('app', () => {
  it('renders the compose route by default', async () => {
    window.history.pushState({}, '', '/compose')
    render(<App />)
    expect(await screen.findByText(/BLOOM/i)).toBeInTheDocument()
  })
})
```

- [ ] **Step 5: Verify**

Run: `npm run typecheck && npm test`
Expected: typecheck passes (JS files unchecked), smoke test passes.

- [ ] **Step 6: Delete dead code and commit**

Delete `src/App.css`. Add `mock_db.json`, `public/uploads/` to `.gitignore`. Add scripts `"typecheck": "tsc --noEmit"`, `"test": "vitest run"`, `"test:watch": "vitest"`.
Commit: `chore: add TypeScript and Vitest baseline, drop dead CSS`

### Task 2: Typed data layer

**Files:**
- Create: `src/lib/types.ts`, `src/lib/supabase.ts`, `src/lib/mock/client.ts` (moved from `src/supabase.js`)
- Test: `src/lib/supabase.test.ts`
- Modify: all imports of `../supabase` in pages/components
- Delete: `src/supabase.js`

**Interfaces:**
- Produces:
```ts
export interface GiftPublic {
  id: string
  sender_name: string
  recipient_name: string
  scheduled_for: string | null
  bouquet_style: string
  sticker_theme: string
}
export interface GiftPrivate extends GiftPublic {
  monogram: string
  message: string
  spotify_track_id: string | null
  opened_at: string | null
  replay_count: number
  music_played_at: string | null
  reveal_completed_at: string | null
  photos_scratched_count: number
}
export interface GiftPhoto { id: string; gift_id: string; storage_path: string; order_index: number; signedUrl?: string }

export type BackendMode = 'supabase' | 'mock' | 'error'
export function resolveBackendMode(opts: { isDev: boolean; hasEnv: boolean }): BackendMode
export type BloomClient = SupabaseClient & { isMock?: boolean }
export const supabase // SupabaseClient when real, mock client in dev-only fallback
export const BUCKET = 'photos'
```
- Consumes: existing mock implementation (localStorage + IndexedDB + vite middleware) moved verbatim.

- [ ] **Step 1: Write the failing test** `src/lib/supabase.test.ts`
```ts
import { describe, expect, it } from 'vitest'
import { resolveBackendMode } from './supabase'

describe('resolveBackendMode', () => {
  it('uses supabase whenever env vars exist', () => {
    expect(resolveBackendMode({ isDev: true, hasEnv: true })).toBe('supabase')
    expect(resolveBackendMode({ isDev: false, hasEnv: true })).toBe('supabase')
  })
  it('falls back to the mock only in dev', () => {
    expect(resolveBackendMode({ isDev: true, hasEnv: false })).toBe('mock')
  })
  it('refuses to run in production without env vars', () => {
    expect(resolveBackendMode({ isDev: false, hasEnv: false })).toBe('error')
  })
})
```
- [ ] **Step 2: Run it, expect failure** (`resolveBackendMode` does not exist yet).
- [ ] **Step 3: Implement**

`src/lib/supabase.ts` exports `resolveBackendMode` and builds the client: real `createClient` when env vars exist; mock only when `import.meta.env.DEV`; otherwise a stub whose calls throw `Error('Supabase is not configured')`. Move the mock (MockQueryBuilder, MockTable, mock storage, IndexedDB helpers) into `src/lib/mock/client.ts` and type it against `Pick<SupabaseClient, 'from' | 'storage'>`. Delete `sha256`/`generateSalt`/`generateUUID` exports only after later tasks stop importing them (keep them for now, typed).

- [ ] **Step 4: Run test to verify it passes.**
- [ ] **Step 5: Update all imports** (`from '../supabase'` → `from '../lib/supabase'`), run `npm run typecheck && npm test && npm run build`.
- [ ] **Step 6: Commit** `refactor: typed data layer with dev-only mock backend`

### Task 3: Asset pipeline, screenshots out of public, self-hosted fonts

**Files:**
- Create: `scripts/optimize-assets.mjs`
- Modify: `package.json` (`"assets": "node scripts/optimize-assets.mjs"`), `src/index.css` (drop the Google Fonts `@import`), `src/main.tsx` (font imports), `README.md` (screenshot paths)
- Move: `public/assets/screenshot{1,2,3}.png` → `docs/screenshots/`

**Interfaces:**
- Produces: `public/assets/*.webp` for every sticker/wallpaper/bouquet/wreath/giftbox asset; fonts loaded from `@fontsource/playfair-display`, `@fontsource/outfit`, `@fontsource/dancing-script`.

- [ ] **Step 1: Install** `npm i -D sharp` and `npm i @fontsource/playfair-display @fontsource/outfit @fontsource/dancing-script`
- [ ] **Step 2: Write `scripts/optimize-assets.mjs`**

Converts every `public/assets/*.png` (except screenshots) to WebP quality 82 (alpha preserved) with sharp, writes next to the original, prints a before/after size table. Idempotent: skips when the `.webp` is newer than the source. Originals stay in git history, not the working tree afterwards (`git rm` them once references are updated).

- [ ] **Step 3: Update every asset reference** from `.png` to `.webp` in `src/**` and `index.html`/manifest.
- [ ] **Step 4: Replace the Google Fonts import** with `@fontsource` imports in `src/main.tsx`; keep the same `font-script` stack minus the unused Marck/Satisfy fallbacks.
- [ ] **Step 5: Verify**

Run: `npm run assets && npm run build`
Expected: all images resolve (no 404 in `dist`), no `fonts.googleapis.com` left (`grep -r "fonts.googleapis" src index.html` → empty), size report shows the total shrunk by >70%.

- [ ] **Step 6: Commit** `perf: WebP assets and self-hosted fonts`

### Task 4: Gift feature split + state machine + scratch logic

**Files:**
- Create: `src/features/gift/GiftPage.tsx`, `src/features/gift/gift-machine.ts`, `src/features/gift/themes.ts`, `src/features/gift/components/{FallingPetals,Envelope,TouchSparkles,VinylPlayer,PinPad}.tsx`, `src/features/gift/components/stages/{LoadingStage,CountdownStage,BouquetStage,EnvelopeStage,CollageStage}.tsx`, `src/lib/scratch.ts`
- Test: `src/features/gift/gift-machine.test.ts`, `src/lib/scratch.test.ts`
- Delete: `src/pages/GiftPage.jsx`

**Interfaces:**
- Produces:
```ts
export type GiftStage = 'loading' | 'countdown' | 'lock' | 'bouquet' | 'envelope' | 'collage' | 'error'
export type GiftEvent =
  | { type: 'LOADED'; scheduledFor: string | null }
  | { type: 'UNLOCKED' } | { type: 'PIN_OK' } | { type: 'NEXT' } | { type: 'REPLAY' }
  | { type: 'ERROR'; message: string }
export function giftReducer(state: { stage: GiftStage; error?: string }, event: GiftEvent): { stage: GiftStage; error?: string }

export const REVEAL_THRESHOLD = 0.3
export function scratchPercentage(alpha: Uint8ClampedArray, step?: number): number // 0..1
```
- Consumes: data layer from Task 2.

- [ ] **Step 1: Write failing tests**

`gift-machine.test.ts`: LOADED with a future `scheduledFor` → `countdown`; LOADED with null/past → `lock`; PIN_OK → bouquet; NEXT walks bouquet→envelope→collage; REPLAY from collage with scheduled → countdown, without → lock; ERROR → error stage keeping the message.

`scratch.test.ts`: all-transparent alpha → 1; all-opaque → 0; exactly half zeroed at the default step → ~0.5; result is clamped to [0, 1].

- [ ] **Step 2: Run tests, expect failure.**
- [ ] **Step 3: Implement the reducer and `scratchPercentage`** (sample every `step`-th pixel, count `alpha === 0`). Fix the existing sampling formula bug while porting (old code divided by `step * 16`).
- [ ] **Step 4: Move the subcomponents** into their new files with no behavior change; the page becomes stage orchestration + data loading only. `ScratchPhoto` switches to `scratchPercentage` + `REVEAL_THRESHOLD`.
- [ ] **Step 5: Verify** `npm run typecheck && npm test && npm run build`; manually open `/preview` and click through all six stages.
- [ ] **Step 6: Commit** `refactor: split GiftPage into feature modules with a tested state machine`

### Task 5: Compose feature split + validation

**Files:**
- Create: `src/features/compose/ComposePage.tsx`, `src/features/compose/presets.ts`, `src/features/compose/validation.ts`, `src/features/compose/steps/{StepNames,StepBouquet,StepLetter,StepSoundtrack,StepPhotos,StepTheme,StepDone}.tsx`
- Test: `src/features/compose/validation.test.ts`
- Delete: `src/pages/ComposePage.jsx`

**Interfaces:**
- Produces:
```ts
export interface ComposeDraft {
  senderName: string; recipientName: string; monogram: string; pin: string
  message: string; bouquetStyle: string; stickerTheme: string
  spotifyLink: string; scheduledFor: string
  photos: Array<{ file: File; previewUrl: string; orderIndex: number }>
}
export function validateStep(step: number, draft: ComposeDraft): string[]
```
- Consumes: Task 2 data layer.

- [ ] **Step 1: Failing tests**

`validation.test.ts`: step 1 with empty names → errors for each missing field; monogram of length 1 → error; pin `'12'` → error; pin `'12ab'` → error; complete draft → `[]`; step 3 without a message → error. (Same rules the current `alert`s enforce.)

- [ ] **Step 2: Run, expect failure.**
- [ ] **Step 3: Implement `validateStep`.** The page still shows the messages via `alert` for now (behavior preserved); the UI slice replaces them.
- [ ] **Step 4: Move presets and steps into their files**, no behavior change.
- [ ] **Step 5: Verify** `npm run typecheck && npm test && npm run build`; walk the wizard manually.
- [ ] **Step 6: Commit** `refactor: split ComposePage into steps with extracted validation`

### Task 6: Tailwind 4 + Motion package

**Files:**
- Modify: `src/index.css`, `package.json`, `postcss.config.js`, all `framer-motion` imports
- Delete: `tailwind.config.js`

**Interfaces:**
- Produces: design tokens (`cream`, `crimson`, `sage`, `tan`, fonts) available as Tailwind utilities from `@theme` in CSS.

- [ ] **Step 1: Follow the official Tailwind 4 upgrade guide** (tailwindcss.com, current docs checked at implementation time): install `tailwindcss@4 @tailwindcss/postcss`, replace the three `@tailwind` directives with `@import "tailwindcss";`, move the `theme.extend` values from `tailwind.config.js` into an `@theme { --color-cream: …; --font-serif: …; }` block.
- [ ] **Step 2: Migrate `framer-motion` → `motion`**: `npm i motion`, `npm rm framer-motion`, rewrite imports to `motion/react` per its migration note.
- [ ] **Step 3: Verify** `npm run typecheck && npm test && npm run build`; visually spot-check `/compose` and `/preview` at 390 and 1440 (tokens and animations intact).
- [ ] **Step 4: Commit** `chore: migrate to Tailwind 4 and the motion package`

---

## Phase 2 — Security & robustness

### Task 7: Schema + RLS migration (rehearsed locally)

**Files:**
- Create: `supabase/migrations/20261217120000_security.sql`, `supabase/README.md`
- Modify: `supabase/schema.sql` (append the new objects)

**Interfaces:**
- Produces in SQL:
  - `table pin_attempts (gift_id uuid, attempted_at timestamptz default now(), success boolean)`
  - `gifts.manage_token_hash text` (nullable; backfilled for the live gift in Task 10)
  - `view gift_public` exposing `id, sender_name, recipient_name, scheduled_for, bouquet_style, sticker_theme` only
  - `alter table gifts enable row level security;` with **no** anon policies; `alter table photos enable row level security;` likewise; `grant select on gift_public to anon`

- [ ] **Step 1: Write the migration** with `create ... if not exists` guards so it is idempotent.
- [ ] **Step 2: Rehearse locally**

Run: `supabase start` (or a throwaway Postgres via Docker) then `supabase db reset`; seed a legacy gift row copied from the production schema shape (salt + pin_hash + one photo).
Expected: view returns only public columns; `select * from gifts` as anon returns nothing; `select pin_hash from gift_public` fails (column doesn't exist).

- [ ] **Step 3: Verify the fixture**

Run (local): `set role anon; select * from gift_public; select * from gifts;`
Expected: only the public columns; the direct table select is denied.

- [ ] **Step 4: Do NOT apply to production yet** (cutover is Task 8's last step). Commit: `feat(db): RLS lockdown with a public gift view`

### Task 8: `verify_gift_pin` RPC + lock screen rewrite

**Files:**
- Create: `supabase/migrations/20261217120100_verify_pin.sql`, `src/features/gift/gift-data.ts`
- Modify: `src/features/gift/GiftPage.tsx`, `src/features/gift/components/PinPad.tsx`
- Test: `src/features/gift/gift-data.test.ts`

**Interfaces:**
- Produces:
```sql
create function verify_gift_pin(p_gift_id uuid, p_pin text) returns jsonb
-- returns { ok: true, gift: { …GiftPrivate columns… }, photos: [{id, storage_path, order_index}] }
-- returns { ok: false, code: 'WRONG_PIN' | 'LOCKED', retry_after_seconds?: int }
```
Lockout rule: 5 failed attempts within 15 minutes → locked for 15 minutes; attempts recorded in `pin_attempts`; success clears the window. Hash check: `pin_hash = encode(digest(p_pin || salt, 'sha256'), 'hex')` (legacy-compatible). On first success it sets `opened_at`.
```ts
export type PhotoRef = Pick<GiftPhoto, 'id' | 'storage_path' | 'order_index'>
export type VerifyPinResult =
  | { ok: true; gift: GiftPrivate; photos: PhotoRef[] }
  | { ok: false; code: 'WRONG_PIN' | 'LOCKED'; retryAfterSeconds?: number }
export async function verifyGiftPin(client: BloomClient, giftId: string, pin: string): Promise<VerifyPinResult>
```
- Consumes: Task 7's RLS state, Task 2's typed client.

- [ ] **Step 1: Failing tests** (`gift-data.test.ts`, mocked `client.rpc`)
  - rpc resolves ok payload → returns typed gift + photos.
  - rpc resolves `{ok:false, code:'LOCKED', retry_after_seconds: 600}` → `retryAfterSeconds` mapped.
  - rpc rejects → `WRONG_PIN` with the error logged, no throw.
- [ ] **Step 2: Run, expect failure.**
- [ ] **Step 3: Write the SQL function and the client wrapper.**
- [ ] **Step 4: Rewrite the lock screen** to call `verifyGiftPin` (no client-side hashing, no `select('*')` with `eq('pin_hash')`), show the lockout message with remaining time, keep shake on wrong PIN.
- [ ] **Step 5: Local integration check** (Review Focus #1 and #5)

Run against the local DB from Task 7: 4 wrong PINs → WRONG_PIN each; 5th → LOCKED with retry_after; a clock-skewed attempt (`update pin_attempts set attempted_at = now() - interval '16 minutes'`) → unlocked again; legacy fixture with the correct PIN → ok payload including its photo paths.
Expected: exactly that. If Docker/local Supabase is unavailable, record this in the PR as manual QA done on the Vercel preview instead.

- [ ] **Step 6: Cutover prep** — deploy steps live in the PR description: new client deployed first, then the migration applied. Verify the live gift on the preview URL before applying. Commit: `feat(security): server-side PIN verification with lockout`

### Task 9: `create_gift`, `add_gift_photo`, `record_gift_metric` RPCs

**Files:**
- Create: `supabase/migrations/20261217120200_write_rpcs.sql`, `src/features/compose/create-gift.ts`, `src/features/gift/metrics.ts`
- Modify: `src/features/compose/ComposePage.tsx`, `src/features/gift/GiftPage.tsx`, `src/features/gift/components/CollageStage.tsx`
- Test: `src/features/compose/create-gift.test.ts`, `src/lib/file-validation.test.ts`

**Interfaces:**
- Produces:
```sql
create function create_gift(p_sender text, p_recipient text, p_monogram text, p_pin text, p_message text,
  p_bouquet text, p_theme text, p_spotify text, p_scheduled timestamptz) returns jsonb
-- rate limit: max 5 gifts per IP per hour, IP from current_setting('request.headers')::json ->> 'x-forwarded-for'
-- generates salt + pin_hash server-side; manage_token (32 bytes hex) returned once, sha256 stored;
-- returns { gift_id, manage_token }
create function add_gift_photo(p_gift_id uuid, p_manage_token text, p_path text, p_order int) returns void
create function record_gift_metric(p_gift_id uuid, p_metric text) returns void -- whitelist: music|reveal|replay|scratch
```
```ts
export async function createGift(client: BloomClient, draft: ComposeDraft): Promise<{ giftId: string; manageToken: string }>
export function validatePhotoFiles(existing: number, files: File[]): string[] // count ≤ 6, each ≤ 8MB, mime in image/jpeg|png|webp|heic
export async function recordMetric(client: BloomClient, giftId: string, metric: 'music'|'reveal'|'replay'|'scratch'): Promise<void>
```
- Consumes: Task 8's client wrapper style; Task 5's `ComposeDraft`.

- [ ] **Step 1: Failing tests**
  - `createGift` maps rpc success → `{ giftId, manageToken }`; rpc error `RATE_LIMITED` → throws `Error` with a friendly message.
  - `validatePhotoFiles`: 7th file rejected; 9MB file rejected; `.pdf` rejected; HEIC accepted with a note string; clean files → `[]`.
  - `recordMetric` no-throws on rpc failure.
- [ ] **Step 2: Run, expect failure.**
- [ ] **Step 3: Write the SQL functions and the client modules.**
- [ ] **Step 4: Rewire compose** `handleGenerateGift` to `createGift` (no client hashing), upload files, `add_gift_photo` per photo, keep the manage token in state for the success screen.
- [ ] **Step 5: Rewire metrics** in GiftPage/CollageStage to `recordMetric`; delete the direct `update` calls.
- [ ] **Step 6: Verify** `npm run typecheck && npm test && npm run build`; manual compose → preview gift in a dev server with the local backend; local DB rate-limit check: 6th gift within an hour → error. Commit: `feat(security): RPC-only writes with IP rate limiting`

### Task 10: Management link + revoke edge function

**Files:**
- Create: `src/features/manage/ManagePage.tsx`, `supabase/functions/revoke-gift/index.ts`, `supabase/migrations/20261217120300_manage.sql`
- Modify: `src/App.tsx` (route `/manage/:giftId/:token`), compose success screen (show manage link)
- Test: `src/features/manage/manage.test.tsx`

**Interfaces:**
- Produces:
```sql
create function get_manage_state(p_gift_id uuid, p_token text) returns jsonb -- { recipient_name, created_at, photos_count }
```
```
POST /functions/v1/revoke-gift  { gift_id, token } → 200 { deleted: true } | 403 | 404
-- verifies sha256(token) = manage_token_hash, deletes storage objects for the gift, deletes the gift row
```
```tsx
export function ManagePage(): JSX.Element // shows summary, "Delete this gift forever" with a typed confirmation
```
- Consumes: Task 9's `manageToken`.

- [ ] **Step 1: Failing tests** (mock `supabase.functions.invoke` and rpc)
  - manage page with a valid state renders recipient name and photo count.
  - clicking delete requires typing `delete` before the destructive button enables.
  - invoke resolves → success state; invoke 403 → error message, no success.
- [ ] **Step 2: Run, expect failure.**
- [ ] **Step 3: Write the SQL, the edge function (Deno, service role from env), and the page.**
- [ ] **Step 4: Backfill the live gift's manage token** (one-off SQL run locally-prepped, applied by us with full access at cutover): generate a token, store its hash, hand the raw token to the user. Documented in `supabase/README.md`.
- [ ] **Step 5: Verify** tests green; locally `supabase functions serve` + invoke with a seeded gift → objects and row gone. Commit: `feat: sender-only gift revocation via management link`

### Task 11: Storage hardening + upload limits

**Files:**
- Create: `supabase/migrations/20261217120400_storage.sql`
- Modify: `src/features/compose/steps/StepPhotos.tsx`, `README.md` (bucket name)
- Test: extends `src/lib/file-validation.test.ts`

**Interfaces:**
- Produces: bucket `photos` with `file_size_limit = 8388608` and `allowed_mime_types = {image/jpeg,image/png,image/webp,image/heic}`; storage policies: anon may `insert` and may `select` (needed to sign known paths), never `update`/`delete`/`list` of other prefixes.

- [ ] **Step 1: Write the migration** (idempotent `update storage.buckets ... where id = 'photos'` + `create policy if not exists` equivalents via `drop policy if exists` + `create policy`).
- [ ] **Step 2: Update the compose uploader** to call `validatePhotoFiles` before accepting, and show the errors inline (role="alert").
- [ ] **Step 3: Tests** for the UI: dropping a 9MB file shows the size error and adds nothing; a PDF shows the type error.
- [ ] **Step 4: Verify** tests green; local upload of a valid file works; 9MB file rejected by the bucket as well (`supabase start` storage logs). Commit: `feat(security): bucket limits and upload validation`

---

## Phase 3 — Gift experience UI overhaul

Guidance for every task in this phase: design-taste-frontend (taste rules, anti-slop checklist, copy rules, motion rules) + frontend-ui-engineering (component structure, states, a11y). The existing identity stays: parchment cards, script headlines, crimson/sage/cream, scrapbook stickers.

### Task 12: Design tokens, typography scale, motion preferences

**Files:**
- Create: `src/ui/Button.tsx`, `src/ui/Card.tsx`, `src/lib/use-reduced-motion.ts`
- Modify: `src/index.css` (`@theme` tokens: type scale, semantic colors, radii, shadows; `@media (prefers-reduced-motion: reduce)` global rule)
- Test: `src/ui/Button.test.tsx`, `src/lib/use-reduced-motion.test.ts`

**Interfaces:**
```tsx
export function Button(props: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'seal'; size?: 'sm' | 'md' | 'lg' }): JSX.Element
export function useReducedMotion(): boolean // matchMedia('(prefers-reduced-motion: reduce)') with change listener
```

- [ ] **Step 1: Failing tests**: `useReducedMotion` returns the media-query state and updates on change (mock `matchMedia`); Button renders each variant, forwards props, is focusable, and has no axe violations (`jest-axe`).
- [ ] **Step 2: Run, expect failure** (install `jest-axe` first).
- [ ] **Step 3: Implement tokens, the hook, and the primitives.** Type scale: one display / h1 / h2 / body / caption scale replacing ad-hoc `text-[10px]`-style values in new code.
- [ ] **Step 4: Verify** tests green; visual check both surfaces at 390 and 1440. Commit: `feat(ui): design tokens, primitives and reduced-motion support`

### Task 13: PIN pad rebuild

**Files:**
- Create: `src/features/gift/components/use-pin.ts`
- Modify: `src/features/gift/components/PinPad.tsx`
- Test: `src/features/gift/components/PinPad.test.tsx`

**Interfaces:**
```ts
export function usePin(opts: { length?: number; onSubmit: (pin: string) => Promise<void> }): {
  pin: string; status: 'idle' | 'checking' | 'error' | 'locked'; errorMessage: string | null
  press(digit: string): void; backspace(): void; clear(): void
}
```

- [ ] **Step 1: Failing tests**: typing 4 digits calls `onSubmit` once; `backspace` removes the last digit; digits ignored while `checking` or `locked`; physical keyboard events (0-9, Backspace, Enter) drive it; error message is announced via `aria-live="polite"`; lockout renders the retry time.
- [ ] **Step 2: Run, expect failure.**
- [ ] **Step 3: Implement** the hook + pad (44px targets, focus-visible rings, disabled states).
- [ ] **Step 4: Verify** tests green, manual check on a phone-sized viewport. Commit: `feat(ui): accessible PIN pad with lockout feedback`

### Task 14: Stage screens polish (loading, countdown, bouquet, envelope, error)

**Files:**
- Modify: `src/features/gift/components/stages/*.tsx`, `src/features/gift/GiftPage.tsx`
- Test: `src/features/gift/components/stages/stages.test.tsx`

**Interfaces:**
- Consumes: `gift-machine.ts`, `useReducedMotion`.
- Produces: `formatCountdown(ms: number): { days: number; hours: number; minutes: number; seconds: number }` in `src/lib/time.ts`; an `ErrorStage` with a retry button replacing every `alert()`.

- [ ] **Step 1: Failing tests**: countdown formats with fake timers (63_061_000ms → 0d 17h 31m 1s); countdown reaching zero transitions to `lock` (reducer); error stage renders a message + retry that re-runs loading; no `window.alert` is called anywhere (spy).
- [ ] **Step 2: Run, expect failure.**
- [ ] **Step 3: Implement** the polish, replace `alert()`s with the error stage, honor reduced motion in every entrance animation.
- [ ] **Step 4: Verify** tests green. Commit: `feat(ui): polished gift stages with real error states`

### Task 15: Collage stage, vinyl player, particle performance

**Files:**
- Modify: `src/features/gift/components/stages/CollageStage.tsx`, `VinylPlayer.tsx`, `FallingPetals.tsx`, `TouchSparkles.tsx`
- Test: `src/features/gift/components/VinylPlayer.test.tsx`, `src/lib/webview.test.ts`

**Interfaces:**
```ts
export function isInAppBrowser(userAgent: string): boolean // WhatsApp | Instagram | FBAN | FBAV | Line | Snapchat
```
- VinylPlayer states: `loading | playing | paused | unavailable | blocked`; a visible "open in browser" hint when `isInAppBrowser` and audio is blocked; a retry on photo signed-URL failure.

- [ ] **Step 1: Failing tests**: `isInAppBrowser` true for the WhatsApp UA, false for iOS Safari; player with a rejected `play()` promise renders the blocked hint; a signed-URL load error shows a per-photo retry.
- [ ] **Step 2: Run, expect failure.**
- [ ] **Step 3: Implement**: audio unlock on first user gesture; particles get devicePixelRatio scaling, pause on `document.hidden`, and turn off entirely under reduced motion; the collage becomes a responsive scrapbook (single column at 390, three at ≥1024) with the letter/photos/player in reading order.
- [ ] **Step 4: Verify** tests green; manual QA at 390 with CPU throttling (particles off, no jank on scratch). Commit: `feat(ui): collage overhaul with resilient player and lighter particles`

### Task 16: ScratchPhoto interaction + accessibility

**Files:**
- Modify: `src/components/ScratchPhoto.tsx` → move to `src/features/gift/components/ScratchPhoto.tsx`
- Test: `src/features/gift/components/ScratchPhoto.test.tsx`

**Interfaces:**
- Consumes: `scratchPercentage`, `REVEAL_THRESHOLD` (Task 4).
- Produces: props `{ imageSrc: string; alt: string; orderIndex: number; onReveal: () => void }`; keyboard/AT fallback button "Reveal photo" that appears on focus.

- [ ] **Step 1: Failing tests**: pointer events unified via `pointerdown/pointermove/pointerup` (fire a pointer sequence, threshold crossed → `onReveal` once); the reveal button triggers `onReveal`; `aria-label` present; axe clean.
- [ ] **Step 2: Run, expect failure.**
- [ ] **Step 3: Implement**, add a real alt text from gift context ("Memory photo 1 of 3"), remove the per-photo confetti in favor of one on final reveal (less noise, fewer particles on phones).
- [ ] **Step 4: Verify** tests green. Commit: `feat(ui): accessible scratch cards`

### Task 17: Gift surface responsive + a11y pass

**Files:**
- Modify: whatever the audit flags under `src/features/gift/`
- Test: `src/features/gift/GiftPage.a11y.test.tsx`

- [ ] **Step 1: Write the axe test** rendering every stage with fixture data (loading, countdown, lock, bouquet, envelope, collage) and asserting no violations.
- [ ] **Step 2: Run it**, note violations, fix them (heading order, contrast, names, landmark structure).
- [ ] **Step 3: Manual matrix** at 320/390/768/1024/1440: no horizontal scroll, no overlapping text, tap targets ≥ 44px. Fix what breaks.
- [ ] **Step 4: Verify** `npm run typecheck && npm test && npm run build`. Commit: `fix(a11y): gift surface audit fixes`

---

## Phase 4 — Compose wizard UI overhaul

### Task 18: Wizard frame with inline validation

**Files:**
- Create: `src/features/compose/Wizard.tsx`
- Modify: `src/features/compose/ComposePage.tsx`, `validation.ts` (add per-field error objects)
- Test: `src/features/compose/Wizard.test.tsx`

**Interfaces:**
```ts
export interface FieldErrors { [field: string]: string }
export function validateStepFields(step: number, draft: ComposeDraft): FieldErrors
export function Wizard(props: { step: number; totalSteps: number; onStepChange(step: number): void; children: ReactNode }): JSX.Element
```

- [ ] **Step 1: Failing tests**: clicking Next with empty names renders a `role="alert"` under each field and does not advance; a valid step advances; changing step focuses the step heading; the stepper exposes `aria-current="step"`.
- [ ] **Step 2: Run, expect failure.**
- [ ] **Step 3: Implement**; replace every `alert()` with inline errors; keep the floral stepper as a real `<nav>` with text labels.
- [ ] **Step 4: Verify** tests green. Commit: `feat(ui): compose wizard with accessible inline validation`

### Task 19: Compose steps + success screen redesign

**Files:**
- Modify: `src/features/compose/steps/*.tsx`
- Test: `src/features/compose/steps/StepPhotos.test.tsx`, `src/features/compose/steps/StepDone.test.tsx`

- [ ] **Step 1: Failing tests**: photos can be reordered with the keyboard (move up/down buttons announce the new position); remove button is named; the done step shows the share link, the QR, and the management link with a copy button that sets `copied` for 2s.
- [ ] **Step 2: Run, expect failure.**
- [ ] **Step 3: Implement** the redesign: labels above inputs, real selectable cards (`button` semantics instead of clickable `div`s), the letter step shows character count, the soundtrack step validates a Spotify track URL.
- [ ] **Step 4: Verify** tests green. Commit: `feat(ui): compose steps overhaul`

### Task 20: Compose surface responsive + a11y pass

Same shape as Task 17 for the compose surface: axe test across all steps (`ComposePage.a11y.test.tsx`), then fix the 320/390/768/1440 matrix. Commit: `fix(a11y): compose surface audit fixes`

---

## Phase 5 — Finish

### Task 21: PWA with vite-plugin-pwa

**Files:**
- Modify: `vite.config.js` → `vite.config.ts`, `public/manifest.webmanifest` (or generate), `index.html`
- Delete: `public/sw.js`, the inline service-worker script in `index.html`
- Create: `public/icons/icon-192.png`, `public/icons/icon-512.png` (from `wreath.webp`)

- [ ] **Step 1: Install** `npm i -D vite-plugin-pwa`
- [ ] **Step 2: Configure** `VitePWA({ registerType: 'autoUpdate', manifest: { name: 'BLOOM', theme_color: '#6E1B24', icons: [...] }, workbox: { globPatterns: ['**/*.{js,css,html,webp,woff2}'], navigateFallbackDenylist: [/^\/g\//] } })` (the gift page must never be served a stale shell behind the PIN).
- [ ] **Step 3: Verify** `npm run build` emits `sw.js` + `manifest.webmanifest`; `npm run preview` → app loads, DevTools shows the service worker active, offline reload serves the shell; `/g/abc` is not cached.
- [ ] **Step 4: Commit** `feat: modern PWA with workbox`

### Task 22: Final verification, review, PR

**Files:**
- Create: `.github/pull_request_template.md`? No — just the PR body.
- Modify: `README.md` (stack table: TypeScript, Tailwind 4, PWA plugin; bucket name; setup with `.env.example`)

- [ ] **Step 1: Create `.env.example`** with `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` placeholders and a README warning that the service role key never goes in the frontend.
- [ ] **Step 2: Full gate**

Run: `npm run typecheck && npm test && npm run lint && npm run build`
Expected: all green. Record the bundle/asset size numbers in the PR.

- [ ] **Step 3: Run the code-review skill** over the whole branch diff; fix what it flags.
- [ ] **Step 4: Push and open the PR**

Run: `git push -u origin feat/overhaul && gh pr create --title "BLOOM overhaul: production-ready gift experience" --body "..."`
PR body: summary per slice, the deploy/cutover checklist (env vars in Vercel, migration after client deploy, manage-token backfill, verify the live gift on preview), test plan, and the open manual QA items.

- [ ] **Step 5: Deploy checklist walk-through with the user** (they hold the Vercel/Supabase dashboards): set env vars, deploy the branch preview, verify the live gift, then apply migrations to production.

---

## Self-review notes

- All five spec slices map to phases 1–5; success criteria are covered by tasks 1, 4, 5, 8, 10, 11, 17, 20, 22.
- Interfaces are introduced once and consumed by later tasks via their Consumes blocks (`verifyGiftPin` in 13–17, `manageToken` in 19, `scratchPercentage` in 16, `isInAppBrowser` in 15).
- The cutover ordering (client before RLS migration) appears in Task 7 (do not apply) and Task 8 (deploy prep) so the live gift can never lose access mid-slice.
