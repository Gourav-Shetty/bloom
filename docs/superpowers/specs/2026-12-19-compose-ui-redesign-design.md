# Compose UI Redesign - Design

- **Date:** 2026-12-19
- **Status:** Draft for approval
- **Direction:** "Atelier" - the quiet column

## Intent and why

The previous overhaul modernized and hardened BLOOM but deliberately kept its
look. The compose side now gets a real visual rebuild: sleek, minimal,
subtle, modern - the "studio" where the gift is made. The gift experience
she opens keeps its warm scrapbook identity - it is the heirloom, not the
workshop. Same brand, two rooms.

Mockups approved by the user: the quiet column layout (A), the letter step,
and the success screen (see `.superpowers/brainstorm/` in the repo).

## Goals

1. A from-scratch compose UI that looks designed, not generated: no AI-slop
   defaults (no purple gradients, no stock card grids, no shadow soup).
2. Same functionality, better execution: identical steps, fields and rules.
3. Motion that earns its place: step transitions, text reveals and
   micro-interactions - never a demo reel.
4. Accessible and mobile-first as before (AA, 320px, 44px targets).

## Non-goals

- No new features; no changes to gift logic, data or backend.
- No restyling of the gift experience / collage / letter reveal.
- No framework change; React + Vite + Tailwind 4 stay.

## Anti-goals

- Looking like a template or a ReactBits demo reel.
- Losing the romance in the name of minimalism - restraint, not coldness.
- Breaking keyboard or screen-reader flows that already passed audits.

## Constraints

- Keep the brand palette (cream family, crimson `#6E1B24`, sage, tan) and
  fonts (Playfair Display display, Outfit body, script accents).
- ReactBits components are adopted as source (MIT + Commons Clause - fine
  for this personal project, not for resale).
- Existing test suite must stay green; new UI behavior is tested in its own
  right (Vitest + Testing Library + axe).
- Mobile-first: 390px primary, no horizontal scroll at 320px, 44px targets.

## What was decided (by the user)

- Compose gets the sleek/minimal rebuild; the gift side keeps its warmth.
- Direction A "Atelier", layout A "the quiet column".
- The letter step and success screen as mocked: script writing surface,
  "Seal it"; "It's sealed." with share link + QR and the management link
  framed as the save-it warning.
- ReactBits and motion effects wanted - tastefully.

## The design

One narrow column (max ~560-640px) on a warm paper canvas with a faint dot
grid. Ink text, hairlines instead of heavy borders, crimson reserved for the
primary action and the active step. Playfair for the big step title
("Her name."), Outfit for labels and controls, script only where the letter
itself lives. Paper cards are flat with a fine border, no shadow soup.

ReactBits components (judged tasteful for a romantic tool; exact picks
confirmed at implementation against the library):
- **BlurText** for step titles on transition
- **SplitText** for the BLOOM wordmark entrance
- **CountUp** for the step numeral on the editorial moments
- **DotGrid** (or Grainient) as the single ambient background, low opacity
- A micro-interaction component for buttons/inputs

Motion: step change = title resolves (BlurText) + content fades up with a
small stagger; inputs underline-draw on focus; buttons step/press. All of it
honors `prefers-reduced-motion` (the existing `useReducedMotion` hook and the
global CSS rule).

## How it's built

- A new `src/ui/atelier/` primitive set (Field, Stepper, PaperCard, Seal
  button, StepTitle) so the gift surface's existing classes stay untouched.
- `src/features/compose/` steps are rebuilt on those primitives, keeping the
  existing state, validation and data functions.
- ReactBits components are installed as local source under `src/ui/bits/`.
- Tokens extend the Tailwind 4 `@theme` block; nothing existing is renamed.

## Decisions settled during the builder check

- **Stepper**: all six steps as short labels (Names, Bouquet, Letter, Song,
  Photos, Theme); below `md` it collapses to "Step N of 6" plus the hairline
  progress bar; `aria-current="step"` on the active item.
- **Tests**: the redesign may change copy and queries, but every existing
  behavioral assertion is preserved - tests move with the UI, nothing is
  dropped.
- **Letter step**: the counter is `N / 2000` with `maxLength` 2000 on the
  field (a guardrail, not a DB constraint); no "Autosaved" indicator (real
  draft persistence would be a new feature - dropped); "Seal it" is the
  final submit on step 6, the letter step's forward button is Next.

## Risks

- WebGL/background components can be heavy on phones: cap at one ambient
  effect, measure the bundle, drop it if it costs more than it gives.
- ReactBits source may not match our Tailwind version exactly: adapt its
  markup to our tokens rather than pasting raw classes.
- A visual rebuild can quietly regress a11y: the axe tests move with the UI.

## Success criteria

- The compose surface at 390/768/1440 matches the approved mockups' language.
- Full suite green (existing behavior) + new axe checks on every step.
- No horizontal scroll at 320px; 44px targets; keyboard flows intact.
- The gift experience is visually unchanged.
