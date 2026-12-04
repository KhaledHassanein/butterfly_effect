# Devpost submission text (DRAFT)

What this is: draft text for the Devpost project page, using Devpost's usual section names.
Status: DRAFT, 4 Dec 2026. Written by an AI-simulated technical documentation specialist role.
The official rules (https://kiroween.devpost.com/rules, sections 1 to 6) were read by the lead
later the same day; the requirements are listed in `SUBMISSION_READINESS_CHECKLIST.md`. The rules
say the project "must function as depicted in the video and/or expressed in the text description",
so nothing below may be submitted until it is true of the deployed app. State on 4 Dec 2026, about 11:30 UTC: the
deterministic engine is on `main` (commit `8a2dc24`, independently re-run, see
`CORE_CHECKPOINT_REVIEW_CP1.md`); Monte Carlo, the optimiser and the studio are not on `main`
yet. Every capability sentence still carries a tag. Remove a tag only when its gate has passed on
the deployed app and been checked.

## Tagline

Write a system as equations, run it, and see how one decision spreads through the model.

## Inspiration

Decisions about connected systems (a shop, a service, a clinic) are usually argued over with
spreadsheets and instinct. We wanted a small studio where the assumptions are written down as
equations, so anyone can change one and see what the model does. The name is a metaphor for small
changes spreading through a system; it is not a claim about mathematical chaos.

## What it does

All sentences below describe the intended product. Each stays tagged until its gate passes on the
deployed app. "Engine level met" means the engine does it in tests at commit `8a2dc24`; the
studio screen for it is still unverified.

- Imports a system model from JSON, checks it, and refuses malformed models and same-step
  circular references (feedback through the previous step is allowed).
  **[PENDING VERIFICATION - gate G3; engine level met, except that a very deeply nested file
  crashes the checker instead of being refused (review finding CR-1)]**
- Runs the model's equations step by step over time, with explicit links to the previous step.
  **[PENDING VERIFICATION - gate G2; engine level met]**
- Draws a dependency graph whose arrows come from references inside the equations, marking
  current-step and previous-step links. It shows what the equations use; it is not proof of
  causation. **[PENDING VERIFICATION - gate G6; engine level met]**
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
checked with Zod. **[PENDING VERIFICATION - gates G2 to G7: deterministic core published; random numbers,
Monte Carlo, optimiser and studio not yet on `main`]**
Frankenstein framing (the rules define the category as "Stitch together a chimera of
technologies into one app"): we stitched together techniques that are normally separate tools:
stock-and-flow style equations (as in system-dynamics software), seeded Monte Carlo, exhaustive
search under a budget, and a dependency graph derived from the same equations. They share one
model file and one engine. We have not checked how closely each part matches those tools' methods.

## How Kiro was used

Source: `docs/release/KIRO_CONTRIBUTION_REGISTER.md` (4 Dec 2026). Nothing here goes beyond it.
The rules ask what was really used; features we did not use are left out, not dressed up.

**Draft text for the form (about 260 words):**

> We used Kiro for the part of the project where a wrong step would spoil everything after it:
> the calculation engine.
>
> **Spec-driven development.** A Kiro session wrote a requirements-first specification, a task
> list and three steering files (commit `df40a98`). Kiro ran before our research documents were
> merged, so its specification disagreed with them in places. We reconciled the two with Claude
> Code and kept every difference on record (`docs/research/SPEC_RECONCILIATION.md`), so the files
> in `.kiro/` today are joint work and Kiro's original is in the history.
>
> **Implementation from the spec.** Kiro then implemented tasks 1 to 7 of that specification, the
> deterministic engine: model checking, a safe expression evaluator, evaluation order with cycle
> detection, the simulation loop, interventions, the dependency graph and the model fingerprint,
> with 109 tests and five benchmark fixtures (commit `8a2dc24`). Each task named the benchmark it
> had to reproduce, which made the work checkable: a separate review re-ran the tests and rebuilt
> the benchmarks from scratch.
>
> **Steering.** Three steering files held the rules that mattered most: no `eval`, one engine with
> no formula copied into the interface, and honest reporting of failed runs.
>
> **Where Kiro stopped.** Kiro reached its usage limit after the deterministic engine. The random
> number streams, Monte Carlo, optimiser and the studio interface were written with Claude Code.
> `[FILL only if the recovered work reaches main: "Kiro also left unfinished changes to the
> engine; we preserved them unchanged in their own commit (bf24b08), then reviewed and completed
> them with Claude Code."]`
> We did not use hooks, MCP, powers or Kiro Crew.

Fill-in slots before submitting:

- Kiro credits for the engine session: `[FILL from the Kiro interface]` (K1: about 4.44, Kiro's
  own estimate).
- Which Kiro surface was used (IDE, CLI or Web): `[FILL, operator]`.
- "How did this compare to vibe coding?" (asked by the rules): `[FILL only if the operator did
  some vibe coding with Kiro; otherwise leave the comparison out]`.
- Property-based testing: none by Kiro at this checkpoint. If Claude Code adds property tests, say
  they are Claude Code's.
- **Claude Code run inside the Kiro IDE is Claude Code.** It is not described as Kiro anywhere.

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
- Done, checked by re-running: a deterministic engine that reproduces the hand-computed backlog
  fixture; 109 engine tests pass at commit `8a2dc24` (`npm run check`). `[FILL: replace with the
  count from the release commit]`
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
