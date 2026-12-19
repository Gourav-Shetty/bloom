# Compose UI Redesign ("Atelier") Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the compose side of BLOOM from scratch in the "Atelier" design language - sleek, minimal, warm, no AI-slop - while the gift experience keeps its scrapbook warmth.

**Architecture:** New primitive layer `src/ui/atelier/` (Field, Stepper, StepTitle, PaperCard, SealButton) plus adapted ReactBits source in `src/ui/bits/`; the compose step components are rebuilt on them, keeping the existing state, validation and data functions untouched. The gift surface is not restyled - atelier primitives are compose-only.

**Tech Stack:** React 19, Vite, Tailwind CSS 4 (`@theme` tokens), Motion, GSAP (gift side only), ReactBits components (source, MIT + Commons Clause), Vitest + Testing Library + jest-axe.

**Spec:** `docs/superpowers/specs/2026-12-19-compose-ui-redesign-design.md`

## Global Constraints

- Keep the brand palette (cream family, crimson `#6E1B24`, sage, tan) and fonts (Playfair Display display, Outfit body, script accents).
- Functionality identical: same six steps, fields, rules, presets; no new features.
- The gift experience (`src/features/gift/`, `src/features/manage/`) is visually unchanged - do not touch its classes.
- Mobile-first: 390px primary, no horizontal scroll at 320px, targets ≥ 44px, WCAG AA.
- ReactBits: one ambient background at most; every animation honors `prefers-reduced-motion`.
- Existing behavioral test assertions are preserved - queries and copy may change, assertions may not be dropped.
- Every task ends green: `npm run typecheck && npm test && npm run build`.

## Review Focus

1. **Reduced motion**: every new animation (bits, stagger, step transitions) rests under `prefers-reduced-motion` and content is never hidden - pinned in Task 2 and Task 3.
2. **Dropped assertions**: the redesign rewrites tests with new copy; an assertion quietly lost is a regression - pinned in Tasks 3-6.
3. **320px overflow**: the new hairline/underline layouts are wider than the old boxed ones - pinned in Task 7.
4. **Gift surface leakage**: shared tokens could restyle the gift page - pinned in Task 1 and Task 7.
5. **Manage link + copy timers**: the success screen only shows the manage link when a token exists, and the copy state must not race - pinned in Task 6.

---

### Task 1: Atelier tokens and primitives

**Files:**
- Create: `src/ui/atelier/Field.tsx`, `src/ui/atelier/Stepper.tsx`, `src/ui/atelier/StepTitle.tsx`, `src/ui/atelier/PaperCard.tsx`, `src/ui/atelier/index.ts`
- Test: `src/ui/atelier/atelier.test.tsx`
- Modify: `src/index.css` (extend `@theme`: atelier paper/ink/hairline tokens, dot-grid background utility)

**Interfaces:**
- Consumes: `src/lib/use-reduced-motion.ts`, Tailwind 4 `@theme` tokens.
- Produces:
```tsx
export function Field(props: { id: string; label: string; error?: string; hint?: string; children: ReactNode }): JSX.Element
// label htmlFor=id above the control; error rendered as <p role="alert" id={`${id}-error`}>
export function Stepper(props: { steps: string[]; current: number }): JSX.Element
// nav aria-label="Progress" > ol; aria-current="step" on the active item;
// below md: "Step {current+1} of {steps.length}" + hairline progress bar; md+: all labels
export function StepTitle(props: { step: number; title: string; subtitle?: string }): JSX.Element
export function PaperCard(props: { children: ReactNode; className?: string }): JSX.Element
```

- [ ] **Step 1: Write failing tests** in `atelier.test.tsx`

```tsx
it('associates its label and announces its error', () => {
  render(<Field id="recipient" label="Recipient" error="Tell me her name"><input id="recipient" /></Field>)
  expect(screen.getByLabelText('Recipient')).toBeInTheDocument()
  expect(screen.getByRole('alert')).toHaveTextContent('Tell me her name')
})
it('marks the active step and keeps all labels in the DOM', () => {
  render(<Stepper steps={['Names', 'Bouquet', 'Letter', 'Song', 'Photos', 'Theme']} current={2} />)
  expect(screen.getByText('Letter').closest('[aria-current="step"]')).not.toBeNull()
  expect(screen.getAllByRole('listitem')).toHaveLength(6)
})
```

- [ ] **Step 2: Run them** (`npx vitest run src/ui/atelier`) - expect failure (modules don't exist).
- [ ] **Step 3: Implement the primitives** with the tokens; every component passes an axe check in the same test file.
- [ ] **Step 4: Verify** `npm run typecheck && npm test && npm run build`.
- [ ] **Step 5: Check the gift surface** - grep that no gift/manage file imports from `ui/atelier`.
- [ ] **Step 6: Commit** `feat(ui): atelier tokens and compose primitives`

### Task 2: ReactBits components, adapted

**Files:**
- Create: `src/ui/bits/BlurText.tsx`, `src/ui/bits/SplitText.tsx`, `src/ui/bits/CountUp.tsx`, `src/ui/bits/DotGrid.tsx`, `src/ui/bits/index.ts`
- Test: `src/ui/bits/bits.test.tsx`

**Interfaces:**
- Consumes: `useReducedMotion()`.
- Produces:
```tsx
export function BlurText(props: { text: string; className?: string; delay?: number }): JSX.Element
export function SplitText(props: { text: string; className?: string }): JSX.Element
export function CountUp(props: { to: number; className?: string }): JSX.Element
export function DotGrid(props: { className?: string }): JSX.Element // single canvas, DPR-aware, cleans up
```

- [ ] **Step 1: Check the current ReactBits docs** (reactbits.dev) for these four components and their install method, then add the source (CLI or copy) - adapt markup to our tokens instead of pasting raw classes.
- [ ] **Step 2: Write failing tests**

```tsx
it('renders the full text immediately under reduced motion', () => {
  mockReducedMotion(true)
  render(<BlurText text="Her name." />)
  expect(screen.getByText('Her name.')).toBeVisible()
})
it('cleans up the dot grid canvas on unmount', () => {
  const cancel = vi.spyOn(window, 'cancelAnimationFrame')
  const { unmount } = render(<DotGrid />)
  unmount()
  expect(cancel).toHaveBeenCalled()
})
```

- [ ] **Step 3: Run them** - expect failure.
- [ ] **Step 4: Implement** reduced-motion short-circuits in every bit; DotGrid caps DPR at 2, pauses on `document.hidden`, and cancels its rAF on unmount.
- [ ] **Step 5: Verify** the gate, and record the build-size delta (before/after `npm run build`) in the report; if DotGrid costs more than ~40KB gzip, replace it with a CSS dot pattern.
- [ ] **Step 6: Commit** `feat(ui): adapted ReactBits motion components`

### Task 3: Wizard shell rebuild

**Files:**
- Modify: `src/features/compose/ComposePage.tsx`, `src/features/compose/Wizard.tsx`
- Test: `src/features/compose/Wizard.test.tsx`, `src/features/compose/ComposePage.a11y.test.tsx`

**Interfaces:**
- Consumes: Task 1 primitives, Task 2 bits, `validateStepFields` from `validation.ts`.
- Produces: the quiet-column shell - paper canvas with dot grid, SplitText wordmark, Stepper, BlurText step titles, staggered step content.

- [ ] **Step 1: Update the failing tests first**: re-render the wizard in the new shell. Keep every existing behavioral assertion (advance/block per step, focus on heading after step change, first-invalid focus, error clearing on edit, aria-current) while the queries move to the new copy (`Her name.`, `Recipient`, ...). Add: the step title animates via BlurText but is present immediately under reduced motion.
- [ ] **Step 2: Run them** - expect failure on the new structure.
- [ ] **Step 3: Implement the shell** (single narrow column max-w ~600px; transitions via Motion with stagger; reduced motion jumps straight to the end state).
- [ ] **Step 4: Verify** gate + axe test on the shell.
- [ ] **Step 5: Commit** `feat(ui): atelier wizard shell`

### Task 4: Steps 1-2 rebuild (Names, Bouquet)

**Files:**
- Modify: `src/features/compose/steps/StepNames.tsx`, `src/features/compose/steps/StepBouquet.tsx`
- Test: `src/features/compose/steps/StepNames.test.tsx`, `src/features/compose/steps/StepBouquet.test.tsx`

**Interfaces:**
- Consumes: `Field`, `PaperCard`; `BOUQUET_PRESETS` from `presets.ts`.

- [ ] **Step 1: Failing tests**: each invalid field renders its own `role="alert"` under the field; monogram caps to 2 chars; PIN accepts only 4 digits; a bouquet card is a `button` with `aria-pressed` reflecting selection; axe clean.
- [ ] **Step 2: Run** - expect failure.
- [ ] **Step 3: Implement** the Atelier versions (underline inputs, flat paper selection cards with a colour swatch, no emoji-led labels).
- [ ] **Step 4: Verify** gate.
- [ ] **Step 5: Commit** `feat(ui): atelier names and bouquet steps`

### Task 5: Steps 3-4 rebuild (Letter, Soundtrack)

**Files:**
- Modify: `src/features/compose/steps/StepLetter.tsx`, `src/features/compose/steps/StepSoundtrack.tsx`
- Test: `src/features/compose/steps/StepLetter.test.tsx`, `src/features/compose/steps/StepSoundtrack.test.tsx`

**Interfaces:**
- Consumes: `Field`; the existing Spotify URL helpers.

- [ ] **Step 1: Failing tests**: the letter field is capped at 2000 chars (typing 2001 truncates) and the counter reads `N / 2000`; no "Autosaved" text; an invalid Spotify URL shows the step error, a valid one shows the embed preview; axe clean.
- [ ] **Step 2: Run** - expect failure.
- [ ] **Step 3: Implement** (script writing surface on warm paper; `maxLength={2000}`; soundtrack input with embed preview).
- [ ] **Step 4: Verify** gate.
- [ ] **Step 5: Commit** `feat(ui): atelier letter and soundtrack steps`

### Task 6: Steps 5-6 rebuild (Photos, Theme) + success screen

**Files:**
- Modify: `src/features/compose/steps/StepPhotos.tsx`, `src/features/compose/steps/StepTheme.tsx`, `src/features/compose/steps/StepDone.tsx`
- Test: `src/features/compose/steps/StepPhotos.test.tsx`, `src/features/compose/steps/StepTheme.test.tsx`, `src/features/compose/steps/StepDone.test.tsx`

**Interfaces:**
- Consumes: `Field`; `validatePhotoFiles`; `manageLink` prop of `StepDone`.

- [ ] **Step 1: Failing tests**: keep every existing StepPhotos/StepDone assertion (keyboard reorder announces position, aria-disabled at the ends, HEIC note, copy timer keeps the latest copy, manage link shown only with a token); add: theme cards are `aria-pressed` buttons; "It's sealed." heading focused on mount; axe clean.
- [ ] **Step 2: Run** - expect failure.
- [ ] **Step 3: Implement** the photo gallery, theme picker and the success screen per the mockup (share link + QR, dashed save-it manage warning, "Compose another").
- [ ] **Step 4: Verify** gate.
- [ ] **Step 5: Commit** `feat(ui): atelier photos, theme and sealed screen`

### Task 7: Responsive + a11y pass, final gate, PR

**Files:**
- Modify: whatever the audit flags under `src/features/compose/` and `src/ui/atelier/`
- Test: `src/features/compose/ComposePage.a11y.test.tsx` (extended)

- [ ] **Step 1: Extend the axe test** to walk every step of the new UI (including the error and success states) and assert no violations.
- [ ] **Step 2: Fix what it finds** (heading order, contrast, names, landmarks).
- [ ] **Step 3: Manual matrix** at 320/390/768/1024/1440: no horizontal scroll, no overlap, 44px targets; keyboard walk of the whole wizard.
- [ ] **Step 4: Confirm the gift page is untouched** (`git diff --stat main -- src/features/gift src/features/manage` is empty).
- [ ] **Step 5: Full gate + push + PR**

Run: `npm run typecheck && npm test && npm run lint && npm run build`
Then: `git push -u origin feat/atelier-compose && gh pr create --title "Compose UI redesign: Atelier" --body "..."`
PR body: screenshots of each step, the spec link, the deferred items, and the test plan.

---

## Self-review notes

- Spec coverage: tokens/primitives (T1), ReactBits (T2), shell/stepper/transition (T3), all six steps + success (T4-T6), responsive/a11y/final gate/PR (T7) - every spec section has a task.
- The gift surface stays untouched by construction (compose-only primitives, verified in T1 and T7).
- Interfaces are introduced once: `Field`/`Stepper` (T1) consumed in T3-T6; bits (T2) consumed in T3.
