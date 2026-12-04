# C1 status: parallel studio build

Branch `claude/c1-parallel-studio`. Last updated 4 Dec 2026. This is the branch's own progress
file; `docs/BUILD_STATUS.md` is left alone while Kiro works on `main`. Nothing is claimed here
unless a command was run; anything unchecked is written `not verified`.

**One-line state:** the whole studio is built and runs in a browser, but the calculation engine is
not in this branch, so every analysis screen shows an honest "not available yet" state. No number
on screen is a result. The studio binds to the engine by itself the day `src/core/index.ts` exists.

## 1. Specialists used (AI-simulated roles, not human credentials)

| Role | Model | Deliverable | State |
|---|---|---|---|
| Principal software architect | Opus | Review filed as `ARCHITECTURE.md` | Done |
| UX and accessibility specialist | Sonnet | Design system, app shell, landing, shared copy, `UX_WORKFLOW.md` | Done |
| Ecommerce operations specialist | Sonnet | Converted model, study file, `ECOMMERCE_CONVERSION.md`; then the audit fixes | Done |
| Data visualization specialist | Sonnet | Chart and dependency-graph components | Done |
| TypeScript engineer A | Sonnet | Shell, routing, Oracle, Web of Fate, Ledger | Done |
| TypeScript engineer B | Sonnet | Parallel Realities, Thousand Futures, Fate Weaver, shared notices | Done |
| QA engineer | Sonnet | 13 test files, `QA_C1_REPORT.md` | Done |
| Independent mathematical auditor | Opus | `ECOMMERCE_MODEL_AUDIT.md` | Done |
| Lead (Claude Code) | Fable | Engine boundary, state layer, integration, defect fixes, browser checks | Done for this checkpoint |

None is active now. Each owned separate files; the auditor and QA reported and did not fix.

## 2. Built

| Feature | Where | Works today (no engine) | Needs the engine |
|---|---|---|---|
| Cinematic landing, one click to the studio | `components/landing` | Yes | - |
| Scenario selection (Pumpkin & Co.) | `components/oracle` | Yes | - |
| Model import: file, drag and drop, paste; 1 MB guard | `components/oracle` | Yes; malformed files never crash | Validation verdict |
| Validation report | `components/oracle` | Shows "as written, not validated" counts | Valid or invalid with error code, fingerprint, warnings |
| Model explorer, search and type filter | `components/explorer` | Yes, as an unvalidated outline | - |
| Variable and assumption inspector, parameter editing | `components/explorer` | Yes (edits rewrite the document) | Re-validation of an edit; "reads / is read by" |
| Dependency graph (canvas plus keyboard list) | `components/graph` | Unavailable state | `deriveGraph` |
| Intervention selection and configuration | `components/realities` | Yes | Conflict check |
| Baseline versus intervention, time-series charts | `components/realities`, `charts` | Unavailable state | `compareScenarios` |
| Uncertainty workspace (seed, runs, breach questions) | `components/futures` | Settings work | `createMonteCarloStudy` |
| Optimisation workspace (objective, budget, candidates) | `components/weaver` | Settings work | `createOptimization` |
| Methodology and assumptions (A1 to A8) | `components/method` | Yes | - |
| Local persistence (saved models, last session) | `app/state/persistence.ts` | Yes; inputs only, never results | - |
| Export: model JSON; results as JSON and CSV with provenance | `app/state/exporters.ts` | Model export works | Result exports |
| Responsive layout | `styles/` | Checked at 1366 and 390 px wide | - |

## 3. Pending engine integration

Ordered checklist: `ARCHITECTURE.md` section 6. In short: merge `main` after the director approves
the handover, add the type guard file, turn the type mirror into re-exports, run every example
through `parseModel`, test the runner against the real sessions, regenerate every ecommerce figure
with the engine, time a 1000-run study in a browser.

Charts and the graph have never drawn real data in a browser. They are covered only by pure-helper
tests and by server-rendered tests with hand-written values.

## 4. Scientific validation

All numbers below come from **throwaway interpreters written by the specialist and, separately, by
the auditor. They are not engine results.** The real engine has not run this model. No Monte Carlo
figure exists; the old table from a private generator is not used anywhere.

| Check | Expected (audited research) | Converter's script | Auditor's own interpreter |
|---|---|---|---|
| Baseline cumulative profit, cents | 626,964 | 626,964 | 626,964 exactly |
| Doubled advertising for 14 days | 487,954 | 487,953.76 | 487,953.76 |
| Peak advertising alone, difference | +3,771 | +3,771 | +3,770.76 |
| Temporary pickers alone, difference | −42,240 | −42,240 | −42,240 |
| Both together, difference | +59,626 | +59,626 | +59,625.6 |
| Feasible subsets under the 300,000-cent budget | 76 | not run | 76 (52 over budget) |
| Best subset | peak ads + pickers, 686,589.6 | not run | same; runner-up 560 cents behind |
| Restock arrives exactly once for sampled lead times | required (audit M2) | pass | pass on 400,001 lead values, one floating-point note |
| Conservation identities | hold | not run | largest residual 1.1e-13 |

Model: 49 variables (24 parameters, 4 states, 21 derived), 7 interventions, 2 objectives, one
budget constraint. Normative schema, with the restocking-delay correction.

Audit verdict: **pass with required fixes**, both applied and re-checked by the converter's script:
- F-1: `clamp` argument order corrected to (lo, x, hi).
- F-2: the budget search under uncertainty gets its own run count (300), because 500 runs would
  exceed the engine's work cap for this model. The cap itself is an unmeasured assumption.

Open scientific items (documented, not changed): the nominal run's restock day differs from most
sampled days; overriding the restock lead for part of the run gives 0 or 2 deliveries; orders are
priced on the day they ship, not the day they are accepted; the unused variable `lost_stock` will
raise a load-time warning.

## 5. Tests and checks run

| Check | Command | Result |
|---|---|---|
| All gates | `npm run check` | Pass |
| Typecheck | `npx tsc -b` | 0 errors |
| Lint | `npx oxlint` | 0 warnings |
| Unit, property and server-render tests | `npx vitest run` | 15 files, 350 tests, all pass |
| Production build | `npm run build` | Pass; one 1.48 MB script (466 kB gzip), over Vite's 500 kB advisory |
| Browser, desktop 1366 px | manual, dev server | Landing, one-click example, all six stages render; no console errors on a fresh load |
| Browser, mobile 390 px | manual | No sideways overflow on any stage (one overflow found and fixed) |
| Playwright smoke | - | `not verified` (not written yet; browsers not installed) |
| Contrast | script over token values | 68 pairs pass AA; not measured on rendered pixels |
| Keyboard path, screen reader, right-to-left, reduced motion | - | `not verified` |

Defects QA found and the lead fixed (each now has a passing test): placeholder text substitution
could mangle or double-expand a value; saved-document ids could collide; a damaged saved session
was accepted; the expression printer crashed on malformed trees, rounded long numbers, and printed
the time leaf like a variable named `tick`; two workspaces crashed on an imported file with
missing fields (the outline reader now refuses such files, and a boundary catches any other
screen failure).

Known and not fixed: saved list refreshes only on re-entering the Oracle; locked stages are
reachable by link but not by click until a model is loaded; CSV exports begin with `#` comment
lines; a session snapshot may keep the previous model's search settings (`not verified`).

## 6. Assets

- In use: `observatory-moonlight.webp` (landing, 146 kB) and `packing-workshop.webp` (scenario
  card, 233 kB), converted from the 2 MB PNGs; flat in `assets/visuals/`, mirrored to
  `public/assets/visuals/`, registered in `assetManifest.ts`, covered by `tests/assets.test.ts`
  (format, 400 kB budget, flat lowercase names).
- Not accepted: six images that show charts, figures, percentages or "causal model" labels (they
  would read as results the engine never produced) and one style board. The source PNGs were left
  where the director put them and are not committed.
- Wanted next: a wide scene with no text or figures for the empty states; a social cover as PNG;
  real screenshots only after the engine is integrated.

## 7. Blockers and decisions for the director

1. **Engine handover.** Nothing analytical can be shown or regenerated until `src/core/index.ts`
   is on `main` and the handover is approved.
2. Should the engine expose a selection's total cost and a percent-change figure? The UI leaves
   both out rather than compute them itself.
3. Confirm the seven rejected images stay out, or supply versions without figures.
4. Shared files not touched in this branch and still to update at merge: `docs/BUILD_STATUS.md`,
   `docs/DECISIONS.md` (no new dependency was added), `README.md`.

## 8. GitHub checkpoints

| Checkpoint | Commit | Note |
|---|---|---|
| C1 studio, engine-ready | see the branch history | First pushed checkpoint; draft pull request opened against `main` |
