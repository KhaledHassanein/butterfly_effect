# Devpost submission text (DRAFT)

What this is: draft text for the Devpost project page, using Devpost's usual section names.
Status: DRAFT, 4 Dec 2026. Written by an AI-simulated technical documentation specialist role.
The official rules page was not read (not accessible from this session), so required fields are
`[NOT READ - operator to confirm]`. On this branch no engine and no studio UI exist yet, so every
capability sentence carries a tag. Remove a tag only when its gate has passed and been checked.

## Tagline

Turn a written system model into equations, run it, and see how one decision ripples through it.

## Inspiration

Decisions about connected systems (a shop, a service, a clinic) are usually argued over with
spreadsheets and instinct. We wanted a small studio where the assumptions are written down as
equations, so anyone can change one and see what the model does. The name is a metaphor for small
changes spreading through a system; it is not a claim about mathematical chaos.

## What it does

All sentences below describe the intended product. Each is unverified until its gate passes.

- Imports a system model from JSON, checks it, and refuses malformed or circular models.
  **[PENDING VERIFICATION - gate G3]**
- Runs the model's equations step by step over time, with explicit links to the previous step.
  **[PENDING VERIFICATION - gate G2]**
- Draws a dependency graph whose arrows come from references inside the equations, marking
  current-step and previous-step links. It shows what the equations use; it is not proof of
  causation. **[PENDING VERIFICATION - gate G6]**
- Compares a baseline with an intervention, including results where the intervention makes the
  chosen outcome worse. **[PENDING VERIFICATION - gate G7]**
- Runs a seeded Monte Carlo (many runs with random draws from a fixed starting seed) and reports
  the simulated 5th to 95th percentile range under the model's assumptions; the same seed gives
  the same result. **[PENDING VERIFICATION - gate G4]**
- Searches the candidate interventions that fit a budget and reports the best among the
  enumerated candidates, with the rejected ones. **[PENDING VERIFICATION - gate G5]**
- Runs in the browser with no login and no network needed for the calculations.
  **[PENDING VERIFICATION - gate G8]**

The main example is a fictional Halloween flash-sale shop with synthetic numbers.

## How we built it

A single TypeScript analytical core (model checking, a safe expression evaluator with no `eval`,
seeded random numbers, simulation, optimiser) that the React interface only calls, so no formula
is written twice. The graph is drawn with Cytoscape and the charts with ECharts. Models are
checked with Zod. **[PENDING VERIFICATION - gates G2 to G7: core not yet implemented]**
Frankenstein framing: we stitched together techniques that are normally separate tools:
stock-and-flow style equations (as in system-dynamics software), seeded Monte Carlo, exhaustive
search under a budget, and a dependency graph derived from the same equations. They share one
model file and one engine. We have not checked how closely each part matches those tools' methods.

## How Kiro was used

Only what `docs/KIRO_USAGE.md` records on 4 Dec 2026:

- **Spec-driven development:** one K1 session produced a requirements-first specification, a task
  list and three steering files in `.kiro/` (commit `df40a98`; about 4.44 credits, Kiro's own
  estimate, not a confirmed billing figure).
- **Steering:** three steering files (core engine rules, scientific integrity, agent ownership).
- **Honest note:** Kiro ran before our research was merged, so its spec differed from the research
  foundation. Claude Code, with the director's authorisation, reconciled the spec against that
  audited foundation; the result is joint work. Kiro's original is in commit `df40a98`; the
  differences are in `docs/research/SPEC_RECONCILIATION.md`.
- **Implementation (K2):** `[FILL after K2: what Kiro implemented in src/core, exact test command and counts, credits]`
- **Hooks (K3):** `[FILL after K3: only if a hook fired, with evidence. Today: no hook has run]`
- **Vibe coding:** `[FILL: only if used and recorded in KIRO_USAGE.md; today nothing recorded]`
- If Kiro credits ran out and Claude Code finished core work: `[FILL: say so plainly]`

## Challenges we ran into

- Kiro's specification session ran before the research was merged, so it produced a competing
  specification. We reconciled it in a separate milestone (S1).
- An independent audit of the research found 5 critical and 13 major contradictions between
  documents, all about wording or claims rather than benchmark numbers. All are resolved in the
  scientific foundation (`docs/research/SCIENTIFIC_FOUNDATION.md`).
- Two coding agents editing one repository: we split paths between them and committed before each handover.
- `[FILL after C1/C2: real engineering challenges from the build]`

## Accomplishments that we're proud of

- Done, checked in documents: an audited scientific contract and a reconciled spec, all in the repository.
- `[FILL after gates pass: working demo, engine test count and command, both from a real run]`

## What we learned

- Writing the contract before the code avoided arguments later, but only after we merged the research first.
- `[FILL after build: lessons from the real run]`

## What's next

Planned, not built: sensitivity ranking, a command-line interface, a second example model, model
version comparison. Optional later: saved workspaces and a language-model model-drafting step that a
human must approve. None of these exists today.

## Built with

TypeScript, React 19, Vite, Cytoscape, ECharts, Zod, lucide-react, Vitest, fast-check,
Playwright, Kiro. (From `package.json`; Playwright and fast-check are for tests.)

## Honest limitations

- A scenario explorer. Results hold only under the model's stated assumptions. It has not been
  checked against real-world outcomes and does not tell you what will happen.
- All data is synthetic. No real patient data, no real infrastructure probing.
- A dependency graph shows which quantities appear in which equations. It is not causal inference.
- Monte Carlo ranges are simulated under the model's assumptions, not real-world probabilities.
- The optimiser covers only the enumerated candidates.
- The name is a metaphor; no chaos-theory claim is made.
- The specialist roles used while building (mathematician, statistician, auditor and others) are
  AI-simulated, not human experts, and their output is not a professional opinion.

## Links

- Live demo: `[FILL: live URL]`
- Source: https://github.com/KhaledHassanein/butterfly_effect
- Video: `[FILL: YouTube URL]`
- Licence: `[FILL: after LICENSE file is added; package.json declares MIT]`
