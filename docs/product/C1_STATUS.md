# C1 status: studio with the deterministic engine integrated

Branch `claude/c1-parallel-studio`, draft pull request #3. Last updated 4 Dec 2026. This is the
branch's own progress file; `docs/BUILD_STATUS.md` is left alone while Kiro works on `main`.
Nothing is claimed here unless a command was run; anything unchecked is written `not verified`.

**One-line state:** the studio now runs on the real deterministic engine (`main` at `8a2dc24`,
engine tasks 1 to 7). Model validation, the dependency graph and baseline-versus-intervention
comparison show engine results. Monte Carlo and optimisation stay honestly unavailable because
the engine has not published them. Every figure on screen is computed at run time from a
**synthetic** model; nothing is stored or hard-coded.

## 1. Specialists used (AI-simulated roles, not human credentials)

| Role | Model | Deliverable | State |
|---|---|---|---|
| Principal software architect | Opus | `ARCHITECTURE.md` (section 6 is the integration checklist) | Done |
| UX and accessibility specialist | Sonnet | Design system, shell, landing, `UX_WORKFLOW.md` | Done |
| Ecommerce operations specialist | Sonnet | Converted model, `ECOMMERCE_CONVERSION.md` | Done |
| Data visualization specialist | Sonnet | Chart and graph components | Done |
| TypeScript engineers A and B | Sonnet | Stage screens | Done |
| QA engineer (pre-integration) | Sonnet | 13 unit-test files, `QA_C1_REPORT.md` | Done |
| Independent mathematical auditor, model | Opus | `ECOMMERCE_MODEL_AUDIT.md` | Done |
| **Independent mathematical auditor, engine** | Opus | `ENGINE_INTEGRATION_AUDIT.md` | **Done (this phase)** |
| **QA engineer, browser** | Sonnet | Playwright tests in `tests/smoke/`, `QA_BROWSER_REPORT.md` | **Done (this phase)** |
| Lead (Claude Code) | Fable | Merge, engine binding, defect fixes, bundle splitting, browser checks | Active |

The auditor and QA report and do not fix what they review.

## 2. What works on the real engine

| Feature | Engine call | State |
|---|---|---|
| Model validation with fingerprint and warnings | `parseModel` | Working. Pumpkin & Co. is valid; one expected warning (unused `lost_stock`) |
| Dependency graph (canvas plus keyboard text list) | `deriveGraph` | Working: 49 nodes, 64 edges (59 same-tick, 5 last-tick) |
| Baseline versus intervention, objective cards | `compareScenarios` | Working |
| Time-series charts, difference view, table view | `compareScenarios` | Working |
| Intervention conflict | `compareScenarios` error | Working: shows `E_INTERVENTION_CONFLICT` and no numbers |
| Parameter and intervention editing with re-validation | `parseModel` | Working (browser tested): fingerprint and baseline change; a bad edit is refused |
| Import (file, paste), malformed input | `parseModel` | Working (browser tested): every malformed file gives a readable message, no crash, no numbers |
| Local persistence (inputs only) and exports (CSV, JSON) | - | Working (browser tested): reload restores model and selection and recomputes; storage holds no result |
| Uncertainty study (Monte Carlo) | not published | **Unavailable, stated on screen** |
| Budget search (optimisation) | not published | **Unavailable, stated on screen** |
| Selection total cost, percent change | not published | **Left out.** Assigned to the core; the UI does not calculate them |

The engine badge reads "Engine partly ready". A test fails the build if Monte Carlo or
optimisation ever appear available without the core publishing them.

## 3. Integration checkpoints (each can be checked out and tested on its own)

| # | Commit | What | How to test |
|---|---|---|---|
| 0 | `fa36e6a` | Merge of `main` (`8a2dc24`), no conflicts | `npm test` |
| 1 | `8b30a19` | Types re-exported from the core; benchmark tests on the real engine | `npx vitest run tests/domain` |
| 2 | `116ffeb` | Real graph and chart rendering fixes, on-demand chart libraries, engine audit | `npm run build`, open the example |
| 3 | `8e4c33b` | Studio shows an error instead of blanking when the engine throws | `npx vitest run tests/ui/engineGuard.test.ts` |
| 4 | the commit that adds `tests/smoke/` | Playwright browser tests, three defects they found fixed, this status update | `npm run smoke` |

## 4. Scientific validation on the real engine

Source of each number: **engine** = `src/core` at `8a2dc24`; **auditor** = an interpreter written
from the specification, sharing no code with the engine. Model data is synthetic.

| Benchmark (cumulative profit, cents) | Research text | Engine | Auditor |
|---|---|---|---|
| Baseline | 626,964 | 626,964 | 626,964 |
| Doubled advertising for 14 days | 487,954 | 487,953.763 | same |
| Peak advertising alone, change | +3,771 | +3,770.76 | same |
| Temporary pickers alone, change | −42,240 | −42,240 | same |
| Both together, change | +59,626 | +59,625.6 | same |
| Discount alone | 577,267 | 577,266.62 | same |
| Discount, peak backlog (orders) | 98.0 | 97.955 | same |
| Best of 76 subsets within the 300,000-cent budget | 686,589.6 | 686,589.6 | same |

- All 128 intervention subsets were run. 96 are valid: 65,856 series values, 65,856 difference
  values and 192 objective records agree with the auditor **bit for bit** (largest difference 0).
  32 are rejected as conflicts, exactly the 32 predicted.
- The only gaps from the research text are its own rounding. No expected value was changed.
- The best-subset row is the auditor's arithmetic over engine comparisons, not a product feature.
- Semantics probes (tick loop, lazy `if`, clamp order, division by zero, cycles, bounds,
  intervention windows, nominal values, the mandatory queue benchmarks, fingerprint stability):
  all pass. Details: `ENGINE_INTEGRATION_AUDIT.md`.
- `not verified`: Monte Carlo, the optimiser, bit identity across browsers, speed against the
  work cap.

## 5. Tests and checks run

| Check | Command | Result |
|---|---|---|
| All gates | `npm run check` | Pass |
| Typecheck, lint | `npx tsc -b`, `npx oxlint` | 0 errors, 0 warnings |
| Unit, property, engine-integration tests | `npx vitest run` | 26 files, 486 tests, all pass (engine's own tests included) |
| Production build | `npm run build` | Pass. First-load script 551 kB (157 kB gzip), was 1,590 kB; charts (591 kB) and graph (448 kB) load on demand |
| Browser, manual, production build, 1366 px | lead | Example loads Valid; comparison chart and graph draw engine output; conflict error shown; Monte Carlo and optimisation unavailable; no console errors |
| Playwright browser tests (Chromium, production build) | `npm run smoke` | 115 pass: 113 plain passes and 2 expected failures kept for engine defects D-01 and D-02 below |
| Keyboard-only journey, visible focus on every stop, one heading per screen, named controls | `npm run smoke` | Pass. The graph canvas is not keyboard-operable; its text list is the substitute |
| Responsive at 390, 768 and 1366 px | `npm run smoke` | Pass: no sideways overflow on any stage; chart and graph fit |
| Screen reader, right-to-left, other browsers, real devices | - | `not verified` |

Defects found on first contact with real engine output and fixed by the lead:
- The dependency graph was drawn as a thin unreadable strip (13 layers); layout tightened.
- The graph's text list said a variable "reads no other variable" when it read hidden inputs.
- Two Cytoscape console warnings (wheel sensitivity, font name quoting).
- A deeply nested file made the engine throw, which would have blanked the screen; the studio
  now shows an error notice (`X_ENGINE_FAILURE`) and no result.

Defects the browser tests found (`QA_BROWSER_REPORT.md`) and the lead then fixed; the report
itself is left as QA wrote it:
- D-03: interventions chosen after loading were lost on reload. The session's inputs are now
  saved on every change.
- D-04: the graph was cropped on a phone-width screen. It now fits.
- D-05: the Ledger said "Simulation: not available" while comparisons ran. The capability no
  longer requires `computeMetric`, which the studio never calls. "Selection checking" still
  reads not available, which is true: the engine has not published `checkSelection`.

## 6. Engine findings reported to Kiro (the studio did not edit `src/core`)

Full evidence and suggested actions: `ENGINE_INTEGRATION_AUDIT.md` section 6. None changes a
Pumpkin & Co. figure.

| Id | Severity | Finding |
|---|---|---|
| D1 | major | `parseModel` throws (stack overflow) on a file nested about 1,000 levels deep instead of returning an error |
| D2 | major | Certain invalid characters (lone surrogates) make loading throw; one form is silently accepted |
| D3 | major | `simulate` does not check `parameterValues`: out-of-bounds values run and NaN can reach results. Monte Carlo will depend on this |
| D4 | major | An objective naming an unknown variable loads and reports 0 / 0 / 0, a number not computed from the model |
| D5 | major | Unknown keys are silently dropped, so a misspelt field (for example `duraton`) changes results with no warning |
| D6 | minor | The bound-violation warning always reports a count of 1 |
| D7 | minor | Several specific error codes come out as the generic `E_SCHEMA` |
| D8 | minor | Error details carry English prose (the design says the core holds no prose) |
| D9 | minor | The 1 MB limit counts characters, not bytes |
| D10 | minor | `checkSelection` and `computeMetric` are not exported; `SimulationResult.boundsViolated` is not in the design |
| D11 | minor | A non-array selection makes `simulate` throw |
| D12, D13 | note | Output key order follows declaration order; error paths use two formats |
| QA D-01 | medium | `E_CYCLE` names the wrong variables: a loop between `season_factor` and `paid_visits` was reported as `["accepted","accepted"]` (suspected `src/core/order.ts`) |
| QA D-02 | low | A 5,000-level expression makes the engine throw (same root as D1); the user sees the studio's error notice |

What the studio needs from the core next: `checkSelection` (conflict check without a run),
`computeMetric`, the selection's total cost and a percent-change figure, then
`createMonteCarloStudy` and `createOptimization`. Each is bound automatically when exported.

## 7. Assets

- In use: `observatory-moonlight.webp` (landing) and `packing-workshop.webp` (scenario card).
- The seven rejected images (six showing invented charts or figures, one style board) stay out
  of production, as the director confirmed. Their source PNGs are not committed.
- Wanted: real screenshots can now be taken from the running studio for the submission.

## 8. Open items and decisions for the director

1. Merge of pull request #3: waiting for the director. Not merged, not deployed.
2. `playwright.config.ts` is a new shared configuration file added for the browser tests the
   director asked for; no existing configuration was changed.
3. At merge, still to update outside this branch's paths: `docs/BUILD_STATUS.md`,
   `docs/DECISIONS.md` (no new dependency was added), `README.md`.
4. Known and not fixed: objective cards round a large value to six digits (686,590) while the
   difference shows one decimal (+59,625.6); intervention cost is shown in currency units
   (200.00) while objectives are in cents.
