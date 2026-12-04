# Devpost submission text (DRAFT)

What this is: draft text for the Devpost project page, using Devpost's usual section names.
Status: DRAFT, 4 Dec 2026, updated about 12:30 UTC, for engine commit `43f819a`. Written by an AI-simulated technical documentation specialist role.
**PROVISIONAL (director's decision, 4 Dec 2026):** the shop model's objective is being corrected
to charge three fees inside profit. Every shop figure, every ranking and every statement below
about which fees sit outside profit comes from the **uncorrected** model and will be recomputed.
Do not record or submit any of it. This file is updated once, when the corrected model and the
integrated app are published.
The official rules (https://kiroween.devpost.com/rules, sections 1 to 6) were read by the lead
later the same day; the requirements are listed in `SUBMISSION_READINESS_CHECKLIST.md`. The rules
say the project "must function as depicted in the video and/or expressed in the text description",
so nothing below may be submitted until it is true of the deployed app. State on 4 Dec 2026, about 12:15 UTC: `main` holds only the
deterministic engine (commit `8a2dc24`). The full engine (deterministic, Monte Carlo, statistics,
optimiser) is implemented and tested at engine level on branch `claude/core-completion` at
`43f819a` (404 tests in 24 files, re-run independently by the release lead on 4 Dec 2026 at 12:12 UTC),
not yet on `main`.
The studio interface is on a separate unmerged branch and is bound to the deterministic engine
only; its browser tests are that branch's own report, not re-run by the release lead. Monte Carlo
and the optimiser are not in the studio. Every capability sentence carries a tag. At submission
no `[PENDING]` tag remains: each tagged bullet is either untagged, because its gate passed on the
deployed app with recorded evidence, or replaced by its library-only version. Library-only version
for the Monte Carlo and optimiser bullets: "In the repository but not yet in the app: a seeded Monte
Carlo library and an exhaustive budget-constrained search, covered by engine tests on synthetic
models." The Frankenstein paragraph and the "interface only calls the core" sentence change with them.

## Tagline

Write a system as equations, run it, and see how one decision spreads through the model.

## Inspiration

Decisions about connected systems (a shop, a service, a clinic) are usually argued over with
spreadsheets and instinct. We wanted a small studio where the assumptions are written down as
equations, so anyone can change one and see what the model does. The name is a metaphor for small
changes spreading through a system; it is not a claim about mathematical chaos.

## What it does

All sentences below describe the intended product, in the order of the demo: a guided experiment,
the actual consequences of an intervention, uncertainty exploration, then a constrained decision
search. Each stays tagged until its gate passes on the deployed app. "Engine level" means
implemented and tested in the engine (branch `claude/core-completion`, `43f819a`, not yet on
`main`). "Studio" means the interface; today only its deterministic path exists, on an unmerged
branch. Results are conditional on the model's stated assumptions; nothing is a real-world
prediction.

- Imports a system model from JSON, checks it, and refuses malformed models and same-step
  circular references (feedback through the previous step is allowed). Engine level: tested,
  including very deep nesting (an earlier crash, finding CR-1, is fixed). **[PENDING VERIFICATION -
  studio branch not merged; browser tests reported by that branch, not re-run by release lead]**
- Guided experiment: loads the fictional example and runs the model's equations step by step over
  time, with explicit links to the previous step. Engine level: tested. **[PENDING VERIFICATION -
  studio branch not merged; browser tests reported by that branch, not re-run by release lead]**
- Draws a dependency graph whose arrows come from references inside the equations, marking
  current-step and previous-step links. It shows what the equations use; it is not proof of
  causation. Engine level: tested. **[PENDING VERIFICATION - studio branch not merged; browser
  tests reported by that branch, not re-run by release lead]**
- Actual consequences of an intervention: compares a baseline with an intervention, including
  results where the intervention makes the chosen outcome worse. Engine level: tested.
  **[PENDING VERIFICATION - studio branch not merged; browser tests reported by that branch, not
  re-run by release lead]**
- Uncertainty exploration: a seeded Monte Carlo (many runs with random draws from a fixed starting
  seed) that reports the simulated 5th to 95th percentile range under the model's assumptions,
  and the share of simulated runs crossing a threshold with a Wilson interval (Monte Carlo
  sampling error only). The same model, seed and run count give the same result at engine level
  (cross-browser identity not verified). Engine level only; the studio shows it as unavailable (delete this sentence if integration passes).
  **[PENDING VERIFICATION - browser evidence]**
- Constrained decision search: tries every subset of up to 12 on/off interventions that fits a
  budget and reports the best among the enumerated candidates, with the rejected ones and the
  reason for each. Under uncertainty it also reports how the winner differs from the runner-up,
  with Monte Carlo sampling error only. Engine level only. **[PENDING VERIFICATION - browser
  evidence]**
- Runs in the browser with no login and no network needed for the calculations.
  **[PENDING VERIFICATION - gate G8; behaviour inside the web worker not verified]**

The main example is a fictional Halloween flash-sale shop with synthetic numbers. Any number shown
from the engine is `[FILL: engine output]` until taken from a real run; it is a synthetic example.

## How we built it

A single TypeScript analytical core (model checking, a safe expression evaluator with no `eval`,
seeded random numbers, simulation, optimiser) that the React interface only calls, so no formula
is written twice. The graph is drawn with Cytoscape and the charts with ECharts. Models are
checked with Zod. Engine level: implemented and tested on `claude/core-completion` (not yet on
`main`). **[PENDING VERIFICATION - studio branch not merged; browser tests reported by that branch,
not re-run by release lead; Monte Carlo and optimiser not in the studio - browser evidence]**
Frankenstein framing (the rules define the category as "Stitch together a chimera of
technologies into one app"): we stitched together techniques that are normally separate tools:
stock-and-flow style equations (as in system-dynamics software), seeded Monte Carlo, exhaustive
search under a budget, and a dependency graph derived from the same equations. They share one
model file and one engine. We have not checked how closely each part matches those tools' methods.

## How Kiro was used

Source: `docs/release/KIRO_CONTRIBUTION_REGISTER.md` (4 Dec 2026) and `docs/ENGINE_HANDOVER.md` on
`claude/core-completion`. Nothing here goes beyond them. The rules ask what was really used;
features we did not use are left out, not dressed up.

**Draft text for the form (about 300 words):**

> We used Kiro for the part of the project where a wrong step would spoil everything after it:
> the first, deterministic half of the calculation engine.
>
> **Spec-driven development.** A Kiro session wrote a specification, a task
> list and three steering files (commit `df40a98`). Kiro ran before our research documents were
> merged, so its specification disagreed with them in places. We reconciled the two jointly with
> Claude Code and kept every difference on record (`docs/research/SPEC_RECONCILIATION.md`), so the
> files in `.kiro/` today are joint work and Kiro's original is in the history.
>
> **Implementation from the spec.** Kiro then worked through tasks 1 to 7 of that specification, the
> deterministic engine: model checking, a safe expression evaluator, evaluation order with cycle
> detection, the simulation loop, the dependency graph and the model fingerprint,
> with its tests (commit `8a2dc24`; 109 core tests, 117 in the whole suite at that commit). The
> reconciled task list names, for most engine tasks, the benchmark to reproduce, which made the
> work checkable. (Parts of task 5 were missing: the intervention module, the shared selection check and the metric
> function, all written later with Claude Code. Claude Code also corrected Kiro's engine after an
> audit, including a crash on very deeply nested input, and replaced 84 test shortcuts that let
> failing cases pass.)
>
> **Steering.** Three steering files held the rules that mattered most: no `eval`, one engine with
> no formula copied into the interface, and honest reporting of failed runs.
>
> **Where Kiro stopped.** Kiro reached its monthly usage limit. It left unfinished changes
> (bound and parameter checks in `simulate.ts`, comparison helpers in `selection.ts` and 23 tests);
> we preserved them unchanged in their own commit (`bf24b08`), and Claude Code then reviewed and
> corrected them. Tasks 8 to 11 (random streams, statistics, Monte Carlo, the optimiser), those
> corrections and the studio interface were written with Claude Code, not Kiro. The property-based
> tests (11 properties) were also written by Claude Code. Claude Code running inside the Kiro IDE
> is not counted as Kiro. We did not use Kiro hooks, MCP, powers or Kiro Crew.

Fill-in slots before submitting:

- Kiro credits: `[FILL from the Kiro interface, or leave out]`. Director's ruling of 4 Dec 2026: the
  figure stays unverified until read from the Kiro interface. Do not publish an estimate.
- Which Kiro surface was used (IDE, CLI or Web): `[FILL, operator]`.
- "How did this compare to vibe coding?" (asked by the rules): `[FILL only if the operator did
  some vibe coding with Kiro; otherwise leave the comparison out]`.
- Property-based testing: none by Kiro. The 11 fast-check property tests are Claude
  Code's.
- **Claude Code run inside the Kiro IDE is Claude Code.** It is not described as Kiro anywhere.

## Challenges we ran into

- Kiro's specification session ran before the research was merged, so it produced a competing
  specification. We reconciled it in a separate milestone (S1).
- A separate AI-simulated audit role raised 5 critical and 13 major findings in our research
  documents. Most were contradictions between documents. One was a wrong expected optimum in the
  clinic example, and one was an acceptance criterion that was false as written. The resolutions
  are recorded in `docs/research/SCIENTIFIC_FOUNDATION.md`; the engine that follows them is implemented and tested at
  engine level on an unmerged branch (`claude/core-completion`, `43f819a`).
- Two coding agents editing one repository: we split paths between them and committed before each handover.
- `[FILL after C1/C2: real engineering challenges from the build]`

## Accomplishments that we're proud of

- Done, checked in documents: an audited scientific contract and a reconciled spec, all in the repository.
- Done, checked by re-running: an engine that reproduces the hand-computed backlog fixture; on
  branch `claude/core-completion` at `43f819a`, 404 tests in 24 files pass (`npm run check`,
  re-run independently by the release lead on 4 Dec 2026 at 12:12 UTC; synthetic fixtures; not yet on `main`).
  `[FILL: replace with the count from the release commit]`
- Done, checked by AI-simulated auditor roles that did not write the code: optimiser benchmarks
  rebuilt with the auditor's own brute force matched; no critical finding.
- `[FILL after gates pass: working demo, engine test count and command, both from a real run]`

## What we learned

- Merging the research before the specification session would have avoided a competing
  specification; we now do that first.
- `[FILL after build: lessons from the real run]`

## What's next

Planned, not built (sensitivity ranking is deferred until after the P0 release): sensitivity ranking, a command-line interface, a second example model, model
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
- The optimiser covers only the enumerated candidates ("best among the enumerated candidates").
- A plan ranked first with every uncertain input fixed at a single best guess (the most likely
  value of each assumed range, or the middle of a flat range) need not rank first, or even beat
  doing nothing on average, once the uncertain inputs are sampled. In the example shop the two
  rankings differ (engine level, three seeds, not yet seen in the app). Why they differ has not
  been examined.
- Intervention costs count against the budget only and are not subtracted from the objective. In
  the example shop the extra advertising and the pickers' wages are charged inside profit, but the
  picker onboarding, faster-restock and larger-restock fees are not, so a profit figure shown for a
  plan is not net of those fees.
- Plans are ranked by the mean over one seed's runs: tails, a fresh-seed recheck and selection on a
  noisy mean are not accounted for, and one failed run rejects a plan. Uncertain inputs are assumed
  independent, with invented ranges. Labels are shown as plain text because some invisible
  characters are still accepted in model files.
- Known engine limits found in the release security review and not yet fixed: the number of
  objectives in a model file is not capped, and a model made only of parameters escapes the work
  limit (one accepted run took 19.7 s in Node), so a hostile model file can freeze the tab (`RELEASE_SECURITY_PRIVACY_CHECKLIST.md` 2b).
- Sensitivity analysis is not built (deferred until after the P0 release). The limit on the size of a study or search is provisional and has not been timed in a browser; one laptop
  measurement in Node on the development laptop gave 6.4 to 10.5 s for a job at the provisional limit, on stretched synthetic fixtures. Cross-browser identical results are
  expected but not tested.
- The runner-up comparison reports an approximate 95% range for Monte Carlo sampling error of the
  paired difference, for that seed and run count. It says nothing about real-world effects.
- Nothing is validated against real data. This is not a predictor.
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
