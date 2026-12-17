# BLOOM Overhaul — Design

- **Date:** 2026-12-17
- **Status:** Draft for approval
- **Approach:** A — Foundation first, then surfaces

## Intent and why

BLOOM is a romantic interactive gift experience: a 6-step compose wizard turns
a bouquet style, letter, Spotify track, photos and a collage theme into a
PIN-locked secret link. The recipient opens the link and moves through a
loading wreath, PIN lock, bouquet reveal, gift box intro, scratch-off
polaroids, a wax-sealed letter and a vinyl music player.

The app is going to be **sent to a real person on a real URL**. This pass
makes it worthy of that: modern stack, hardened security, fast on a phone,
and genuinely beautiful UI without losing its romantic scrapbook soul.

## Goals

1. **Performance** — fast first paint and smooth animation on a mid-range
   phone.
2. **Maintainability** — TypeScript, real module boundaries instead of
   single-file pages, and a focused test suite.
3. **Beauty** — a UI overhaul that sharpens the existing identity: clean,
   deliberate, no "AI slop".
4. **Robustness** — the security and data-integrity work a real send
   demands.

## Non-goals

- **No new features** (small charming ones only if they fall out of the
  work naturally).
- **No backend replacement** — Supabase stays.
- **No stack rewrite** — React + Vite stay; no framework churn.
- **No visual identity replacement** — sharpen the soul, don't redesign it.
- No native app, no accounts system for recipients.

## Anti-goals

These make the project a failure even if it "works":

- Looking like generic AI output (default purple, stock card grids, template
  heroes, shadow soup).
- Regressing the intricate canvas/GSAP animations during the migration.
- Anything that can leak her photos, or break on her phone.
- Over-engineering: the weekend budget is real, and each slice must be
  independently valuable.

## Constraints

- **Weekend-sized overhaul**, delivered in slices, each approved before the
  next starts.
- **Delivery:** a pushed branch + PR on `Gourav-Shetty/bloom`. No direct
  pushes to `main`.
- **Hosting:** Vercel (already wired, Production environment exists).
- **Backend:** Supabase (already integrated; Postgres + Storage).
- **Privacy matters**: letters and photos belong to one recipient.

## Approaches considered

- **A. Foundation first, then surfaces (picked).** Modernize the code and
  security first, then overhaul the gift UI, then the compose UI, then polish.
  Payoff is back-loaded but nothing gets built twice.
- **B. Experience first.** The gift page look comes immediately, but the UI
  would be rebuilt twice (once on old code, again during the TS migration).
  Most total work.
- **C. Rewrite from scratch.** Cleanest result, but the canvas/GSAP work is
  where regressions hide and a rewrite cannot fit the budget. Rejected.

## Decisions made by the human

| Topic | Decision |
|---|---|
| Improvement axes | Performance + maintainability core; full UI overhaul on top |
| Quality bar | Production: the gift gets sent for real |
| Stack | Keep React/Vite/GSAP/Motion/Supabase, but modernize everything (latest majors, Tailwind 4) |
| Language | TypeScript |
| Animation libs | Keep both: GSAP for choreography, Motion for component transitions |
| UI direction | Sharpen the existing identity; use design-taste-frontend + frontend-ui-engineering; clean and beautiful, no AI slop |
| UI order | Both surfaces, gift page first |
| PIN | Keep the 4-digit PIN UX, harden it: server-side verification, rate limiting, lockout |
| Tests | Focused Vitest suite on critical logic |
| Deadline | None |
| Delivery | Push branch + PR |
| Gift lifecycle | Permanent by default, but revocable/deletable with its photos |
| Compose page | Stays open to anyone, throttled, with upload limits |
| Live data | One gift already lives in Supabase and must keep working — compatibility path required |
| Revocation | Sender-only, via a private management link issued at creation |
| Environment access | Full Supabase/Vercel access (dashboard/CLI) will be provided |
| Recipient device | Cover the union: iOS Safari, Android Chrome, and in-app webview escape hatch |

## Calls made by the builder (me)

- **Tailwind 3 → 4** migration is the concrete form of "modernize".
- **Vercel hosting stays** (already deployed there).
- **No new features** this pass.
- **WCAG AA** accessibility as part of the production bar.
- **Asset compression**: the ~10MB of PNG stickers/wallpaper become WebP
  (alpha preserved) with lazy loading.
- **PWA refresh** with a maintained plugin (`vite-plugin-pwa`) instead of
  the hand-rolled service worker.
- The local-disk fallback stays for dev only and must never be reachable in
  production builds.
- `mock_db.json` is a dev artifact: gitignored, not shipped.

## Slice plan (the how)

Each slice is a reviewable commit set on one branch; you approve before the
next begins.

### Slice 1 — Foundation
- TypeScript migration (strict; `allowJs` tolerated during the migration).
- Dependencies to current majors; Tailwind 4 (CSS-first config); Motion
  package modernization.
- Split `GiftPage` (~70KB) and `ComposePage` (~33KB) into feature modules
  (`features/gift/…`, `features/compose/…`, shared `lib/`, `ui/`).
- Typed data layer over Supabase; dev-only local fallback.
- Asset pipeline: PNG → WebP, lazy loading.
- Vitest + focused tests: PIN hashing/verification, data layer, reveal
  state machine.
- Strict ESLint.

### Slice 2 — Security & robustness
- Server-side PIN verification (Supabase RPC/edge function), with attempt
  rate limiting and lockout.
- **Live-gift compatibility**: the existing gift keeps opening at its current
  link throughout and after the overhaul. Legacy hash rows are verified via
  the old scheme until (optionally) migrated; `/g/:id` routes stay stable;
  deletion must cover the existing gift's storage objects too.
- Upload limits (size/count) on compose.
- Gift revocation/deletion (row + storage objects) from a **management link**
  issued at creation; the link is private to the sender.
- RLS policy review against the production project; signed URLs only for
  private media. Migrations are additive and tested on a local/staging
  Supabase before touching production.
- Reconcile the storage bucket naming discrepancy (README says
  `bloom-media`, code uses `photos`) against the real project.
- Compose remains open but rate limited.
- Service-role keys stay out of the repo and out of any committed `.env`.

### Slice 3 — Gift experience UI overhaul
- design-taste-frontend applied for taste/anti-slop/motion/copy discipline;
  frontend-ui-engineering for component architecture, states and a11y.
- Typography scale, spacing, hierarchy, motion refinement, reduced-motion.
- Full state coverage: loading, error, offline, wrong-PIN, empty.
- Mobile-first (390px primary), no horizontal scroll at 320px, 44px targets.
- WCAG AA pass on this surface.

### Slice 4 — Compose wizard UI overhaul
- Same treatment: stepper, uploader, validation feedback, letter editor,
  theme picker; AA pass.

### Slice 5 — Finish
- PWA refresh; performance budget verification; final accessibility audit;
  code review of the whole diff; push branch + open PR.

## Success criteria

- `tsc --noEmit` clean under strict; `npm run build` and lint clean.
- Focused tests pass (PIN verify, data layer, reveal flow).
- No horizontal scroll at 320px; tap targets ≥ 44px; axe clean on both
  surfaces (AA).
- Initial route JS+CSS meaningfully smaller; images served as WebP and
  lazy-loaded; largest image asset well under 500KB.
- PIN brute force infeasible: lockout enforced server-side.
- The existing live gift still opens (PIN, photos, music, letter) at its
  current link after every slice.
- A sent gift can be revoked, removing its row and its storage objects.
- A Vercel preview of the branch works against Supabase with no local
  fallback active.
- Visual QA at 1440/768/390 on both surfaces, animations intact.

## Risks

- **Animation regressions** during TS/split work: mitigate by migrating file
  by file and visually verifying each slice.
- **Tailwind 4 migration** is breaking: do it early, in the foundation slice.
- **Canvas scratch logic** is fiddly: covered by a test of its completion
  threshold plus manual QA.
- **Supabase schema changes**: additive migrations only; no downtime; the
  production project holds a live gift, so every migration is rehearsed
  locally before it runs there.
- **Weekend budget**: slices are ordered so stopping early still leaves a
  working, improved app.

## What's left to the builder

- Type scale, spacing tokens, and component-level visual decisions (guided
  by the two UI skills).
- Exact Supabase RPC/edge-function shape for PIN verification.
- Module boundaries and folder naming inside `features/`.
- Test selection within "critical logic".
