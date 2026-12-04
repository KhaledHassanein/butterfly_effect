# UX workflow and design system record (milestone C1)

Written by the UX and accessibility specialist (an AI-simulated role, not a human credential).
Status: design and code written; **no browser run yet** (see "Not verified").
Nothing here is a real-world prediction. Results are conditional on the model's stated
assumptions, and a dependency graph is not proof of causation.

## 1. Identity

"Haunted Observatory": a quantitative research tool at night, not a game and not an admin
dashboard. Dark, quiet surfaces; hairline violet borders; system fonts; tabular figures for data.
Colour meaning is strict: violet = model, baseline, neutral accent; amber = interventions and the
user's decision; mint = improvement; rose = failure, risk, errors. Colour is never the only signal:
badges, callouts and stage status always carry text or a screen-reader label.

## 2. The end-to-end journey (ecommerce example)

1. **Landing.** Hero, tagline, one primary action "Open the example scenario", secondary "Import
   your own model", engine status badge, the not-a-predictor line, a four-step strip, a
   "Read this first" honesty block.
2. **One click.** The primary action opens the studio with the example already loaded and validated.
3. **The Oracle.** The example is shown as validated (or its error codes if not); the model name
   appears in the header.
4. **Web of Fate.** Variables, assumptions, dependency graph (an edge means "refers to").
5. **Parallel Realities.** Toggle interventions; baseline versus intervention over time.
6. **Thousand Futures.** Seeded Monte Carlo; the simulated 5th to 95th percentile range.
7. **Fate Weaver.** Budget-constrained exhaustive search; best among combinations tried.
8. **The Ledger.** What it is, what it is not, assumptions A1 to A8, methods.

Every stage header shows the themed name, a plain subtitle and a one-paragraph description,
always visible (`stage.<id>.name | subtitle | description`).

## 3. The five states of an analytical panel

| State | Component | Behaviour |
|---|---|---|
| Empty | `EmptyState` | Says what to do next; optional decorative art with empty alt text |
| Unavailable | `UnavailableState` | Calm violet panel, `role="status"`, states the reason (engine not built yet). No numbers, no chart, never rose |
| Running | `ProgressBar` + `Button` Cancel | `role="progressbar"` with now/min/max plus the text "3 of 10"; Cancel always reachable; cancelled gives `E_CANCELLED` |
| Error | `Callout tone="error"` | `role="alert"`; message from `error.<CODE>` (what happened, what to do) and the code shown separately with its details |
| Ready | panel content + provenance | Shows seed, runs, model fingerprint and the sentence "Results are conditional on the assumptions of this model." |

Warnings (`W_*`) use `Callout tone="warning"`; the result stays visible and is flagged.

## 4. Keyboard model

- First Tab stop: **Skip to main content** (moves focus into `<main id="main">`).
- Stage navigation: `<nav aria-label>`; each stage is a button, current one has `aria-current="page"`.
  A locked stage is focusable (`aria-disabled`) and announces "locked until a model is loaded".
- After a stage change, focus moves to `<main>` (not on first render).
- Tabs: roving tabindex; Left/Right (mirrored in RTL), Home, End; selection follows focus.
- DataTable with `onRowSelect`: one tab stop; Up/Down, Home, End move; Enter or Space selects;
  selected row has `aria-current`.
- Toggle is a native checkbox (Space). NumberInput is a native number input.
- Focus ring: 2px amber, 2px offset, on every `:focus-visible`. Mouse clicks show no ring.
- Sound is off; there is no audio element and no autoplay.

## 5. Responsive behaviour

| Width | Layout |
|---|---|
| 360 px | Header with logo and engine badge; content one column; stage navigation is a bottom bar that scrolls sideways (each item 10.5rem with name and subtitle); tables scroll inside their frame |
| 768 px | Stage navigation becomes a 17rem left rail, sticky below the header; brand name shown |
| 1280 px | Wider gutters; content capped at 76rem and centred |

Breakpoints are documented constants in `tokens.css` (`--bp-md` 48rem, `--bp-lg` 80rem) and used as
literals in `@media` rules (CSS cannot read variables there). Coarse pointers: every control is at
least 44px tall (`--target-min`). Layout uses logical properties only (inline/block, start/end).

## 6. Reduced motion

- Tokens set `--motion-fast`, `--motion-slow` and `--motion-drift` to 0ms.
- `base.css` also sets `animation: none` and `transition-duration: 0ms` on everything, and turns
  off smooth scrolling.
- The only keyframe animation is the landing glow (`be-drift`, 48s, slow, no flashing); it is
  removed under `prefers-reduced-motion: reduce`.

## 7. Computed contrast (WCAG 2.x, sRGB; computed by script, 68 pairs, all pass)

Text needs 4.5:1, non-text UI (borders, focus ring, chart lines) needs 3:1. Tints are the accent
mixed over the panel exactly as `color-mix` does.

| Foreground on background | Ratio |
|---|---|
| Text #EDE9FE on abyss / panel / raised / sunken | 16.72 / 15.13 / 13.83 / 15.91 |
| Muted #B8B0D6 on abyss / panel / raised / sunken | 9.66 / 8.74 / 7.99 / 9.19 |
| Subtle #A299C6 on abyss / panel / raised / sunken | 7.48 / 6.76 / 6.18 / 7.11 |
| Violet on abyss / panel / raised | 7.30 / 6.60 / 6.03 |
| Amber on abyss / panel / raised | 11.05 / 10.00 / 9.14 |
| Mint on abyss / panel / raised | 14.62 / 13.23 / 12.09 |
| Rose on abyss / panel / raised | 7.38 / 6.67 / 6.10 |
| Badges: violet 5.11, amber 7.58, mint 10.10, rose 5.43, neutral 7.21 | on own tint |
| Text on callout tints: amber 11.47, rose 12.31, mint 11.55, violet 11.72 | |
| Subtle on violet tint (unavailable detail, nav hover subtitle) | 5.24 |
| Abyss on violet (primary) / on its hover / on amber / on rose | 7.30 / 8.58 / 11.05 / 7.38 |
| Danger button rose on rose tint | 5.43 |
| Hero text / muted / violet tagline / amber eyebrow on worst-case overlay | 10.89 / 6.29 / 4.75 / 7.20 |
| Focus ring amber on abyss / panel / raised (3:1) | 11.05 / 10.00 / 9.14 |
| Control border (violet 65%) on sunken / vs panel / vs raised (3:1) | 3.59 / 3.41 / 3.12 |
| Chart violet / amber / mint / rose / axis on abyss (3:1) | 7.30 / 11.05 / 14.62 / 7.38 / 9.66 |

"Worst-case overlay" assumes the brightest art pixel (a star, #C4B5FD) under the 78% abyss
overlay; the glow sits beneath the overlay, so it cannot reduce these ratios. The first draft failed
(control borders 2.3:1, glow above the overlay 2.99:1); both were corrected and re-computed.

## 8. Component inventory (props are a contract)

`components/ui` (import from `ui/index.ts`):
- `Panel({ title?, subtitle?, actions?, tone?, as?, labelledBy?, children, className? })`
- `Button({ variant?, size?, icon?, ...native })` (size also accepts `'lg'`, used on the landing page)
- `IconButton({ label, icon, ...native })`; `Badge({ tone, children })`
- `Tabs({ tabs, activeId, onChange, ariaLabel })`, `TabPanel({ id, activeId, children })`
- `Callout({ tone, title?, children, role? })`
- `UnavailableState({ title, reason, detail?, icon? })`, `EmptyState({ title, body, action?, decorativeAsset? })`
- `ProgressBar({ value, max, label })`
- `Field({ label, hint?, error?, htmlFor, children })`, `NumberInput({ id, value, onChange, min?, max?, step?, unit?, disabled?, describedBy?, invalid? })`,
  `Toggle({ id, checked, onChange, label, description?, disabled? })`;
  `fieldDescribedBy(htmlFor, hasHint, hasError)` builds `aria-describedby`
- `StatTile({ label, value, unit?, tone?, caption? })` (value arrives formatted; never calculates)
- `DataTable<T>({ caption, columns, rows, rowKey, onRowSelect?, selectedKey?, emptyText })`
- `StageHeader({ stage, actions? })`, `VisuallyHidden`, `SkipLink({ targetId? })`

`components/layout`: `AppShell({ activeStage, onStageChange, stageStatus?, headerSlot?, engineBadge?, onHome, children })`,
`StageNav({ active, onChange, status? })`, plus `StageId`, `STAGE_ORDER`, `StageStatus`.
`components/landing`: `Landing({ onOpenExample, onImport, engineBadge? })`.

Styles: `src/styles/index.css` imports tokens, base, layout, components, components-data,
components-forms, landing. Classes use the `be-` prefix. Chart tokens: `--chart-baseline`,
`--chart-scenario`, `--chart-improve`, `--chart-risk`, `--chart-band`, `--chart-band-baseline`,
`--chart-grid`, `--chart-axis`.

## 9. Copy rules in force

No "predict", "forecast", "confidence interval", "proves" or "causes" for outputs (the negations
"not a predictor" and "does not show that one thing causes another" are intentional). Use "in this
model", "under the model's assumptions" and "simulated 5th to 95th percentile range under the
model's assumptions". Every error and warning code has an `error.<CODE>` message with no
placeholders; details are shown separately.

## 10. Not verified

- No page was rendered in a browser: layout at 360 / 768 / 1280, visual quality and the hero
  overlay in practice are `not verified`.
- No screen reader (NVDA, VoiceOver) pass and no real keyboard run: the keyboard model above is
  implemented in code but `not verified` in a browser.
- Contrast was computed from token values, not measured on rendered pixels.
- RTL layout is written with logical properties but `not verified` visually.
