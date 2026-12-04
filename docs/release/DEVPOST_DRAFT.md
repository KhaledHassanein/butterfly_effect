# Devpost submission text (DRAFT)

What this is: draft text for the Devpost project page, using Devpost's usual section names.
Status: DRAFT, 4 Dec 2026. Written by an AI-simulated technical documentation specialist role.
The official rules (https://kiroween.devpost.com/rules, sections 1 to 6) were read by the lead
later the same day; the requirements are listed in `SUBMISSION_READINESS_CHECKLIST.md`. The rules
say the project "must function as depicted in the video and/or expressed in the text description",
so nothing below may be submitted until it is true of the deployed app. On this branch no engine and no studio UI exist yet, so every
capability sentence carries a tag. Remove a tag only when its gate has passed and been checked.

## Tagline

Write a system as equations, run it, and see how one decision spreads through the model.

## Inspiration

Decisions about connected systems (a shop, a service, a clinic) are usually argued over with
spreadsheets and instinct. We wanted a small studio where the assumptions are written down as
equations, so anyone can change one and see what the model does. The name is a metaphor for small
changes spreading through a system; it is not a claim about mathematical chaos.

## What it does

All sentences below describe the intended product. Each is unverified until its gate passes.

- Imports a system model from JSON, checks it, and refuses malformed models and same-step
  circular references (feedback through the previous step is allowed).
  **[PENDING VERIFICATION - gate G3]**
- Runs the model's equations step by step over time, with explicit links to the previous step.
  **[PENDING VERIFICATION - gate G2]**
- Draws a dependency graph whose arrows come from references inside the equations, marking
  current-step and previous-step links. It shows what the equations use; it is not proof of
  causation. **[PENDING VERIFICATION - gate G6]**
- Compares a baseline with an intervention, including results where the intervention makes the
  chosen outcome worse. **[PENDING VERIFICATION - gate G7]**
- Runs a seeded Monte Carlo (many runs with random draws from a fixed starting seed) and reports
  the simulated 5th to 95th percentile range under the model's assumptions; the same model, seed
  and run count give the same result (cross-browser identity not verified). **[PENDING VERIFICATION - gate G4]**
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
Frankenstein framing (the rules define the category as "Stitch together a chimera of
technologies into one app"): we stitched together techniques that are normally separate tools:
stock-and-flow style equations (as in system-dynamics software), seeded Monte Carlo, exhaustive
search under a budget, and a dependency graph derived from the same equations. They share one
model file and one engine. We have not checked how closely each part matches those tools' methods.

## How Kiro was used

Only what `docs/KIRO_USAGE.md` records on 4 Dec 2026:

- **Spec-driven development:** one K1 session produced a first specification, a task
  list and three steering files in `.kiro/` (commit `df40a98`; about 4.44 credits, Kiro's own
  estimate, not a confirmed billing figure).
- **Steering:** three steering files (core engine rules, scientific integrity, agent ownership),
  drafted by Kiro and edited by Claude Code in S1 (see `docs/KIRO_USAGE.md`).
- **Honest note:** Kiro ran before our research was merged, so its spec differed from the research
  foundation. Claude Code, with the director's authorisation, reconciled the spec against that
  audited foundation; the result is joint work. Kiro's original is in commit `df40a98`; the
  differences are in `docs/research/SPEC_RECONCILIATION.md`.
- **Implementation (K2):** `[FILL after K2: what Kiro implemented in src/core, exact test command and counts, credits]`
- **Hooks (K3):** `[FILL after K3: only if a hook fired, with evidence. Today: no hook has run]`
- **Vibe coding, and how it compared with the spec-driven approach:** `[FILL: only if used and recorded in KIRO_USAGE.md; today nothing recorded]`
- **Property-based testing:** `[FILL after K2/K3: which properties Kiro wrote with fast-check, and any fault they caught, from the real test run. Today: none exist]`
- **Which Kiro surface (IDE, CLI, Web, Crew), custom agents, MCP, powers:** `[FILL: only what was really used; leave out the rest. The rules list these as examples, not as requirements]`
- If Kiro credits ran out and Claude Code finished core work: `[FILL: say so plainly]`

## Challenges we ran into

- Kiro's specification session ran before the research was merged, so it produced a competing
  specification. We reconciled it in a separate milestone (S1).
- A separate AI-simulated audit role raised 5 critical and 13 major findings in our research
  documents. Most were contradictions between documents. One was a wrong expected optimum in the
  clinic example, and one was an acceptance criterion that was false as written. The resolutions
  are recorded in `docs/research/SCIENTIFIC_FOUNDATION.md`; the engine that must follow them is
  `[FILL after K2: built and tested, or not]`.
- Two coding agents editing one repository: we split paths between them and committed before each handover.
- `[FILL after C1/C2: real engineering challenges from the build]`

## Accomplishments that we're proud of

- Done, checked in documents: an audited scientific contract and a reconciled spec, all in the repository.
- `[FILL after gates pass: working demo, engine test count and command, both from a real run]`

## What we learned

- Merging the research before the specification session would have avoided a competing
  specification; we now do that first.
- `[FILL after build: lessons from the real run]`

## What's next

Planned, not built: sensitivity ranking, a command-line interface, a second example model, model
version comparison. Optional later: saved workspaces and a language-model model-drafting step that a
human must approve. None of these exists today.

## Built with

TypeScript, React 19, Vite, Cytoscape, ECharts, Zod, lucide-react, Vitest, fast-check,
Playwright, Kiro. (Declared in `package.json`; Playwright and fast-check are for tests. Final list after C1/C2:
  remove anything the shipped app does not use.)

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

## Disclosure of pre-existing work

The rules require disclosure of anything beyond standard frameworks, libraries and starter
templates. `[FILL, operator: the project started from a written build brief (BUILD_HANDOFF.md) and
an original starter asset kit (SVG and WAV files); state when and how they were made.]`

## Links

- Live demo: `[FILL: live URL]`
- Source: https://github.com/KhaledHassanein/butterfly_effect
- Video: `[FILL: YouTube URL]`
- Licence: `[FILL: after LICENSE file is added; package.json declares MIT]`
