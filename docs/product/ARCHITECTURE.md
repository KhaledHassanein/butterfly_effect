# C1 frontend architecture

Branch `claude/c1-parallel-studio`, 4 Dec 2026. Written by the lead from the principal software
architect's review (an AI-simulated role, Opus). The engine contract is
`.kiro/specs/computational-core/design.md`; where this file differs, that file wins.

## 1. The situation

The calculation engine (`src/core`, owned by Kiro) is being built in another workspace and is not
in this branch. The studio is built against the engine's published contract. Until the engine
lands, every analysis shows an honest "unavailable" state. There is no stand-in engine, fixture or
sample result anywhere under `src/`.

## 2. Layers

| Layer | Path | Rule |
|---|---|---|
| Engine contract (types only) | `src/app/engine/contract.ts` | Temporary transcription of design.md sections 3 and 4. Becomes re-exports from the core at integration. |
| Engine port | `src/app/engine/port.ts` | `EnginePort` = engine functions that exist + a capability map (`validate`, `selection`, `simulate`, `compare`, `graph`, `monteCarlo`, `optimize`). A capability is on only when every function it needs is present. |
| Engine binding | `src/app/engine/binding.ts` | Finds `src/core/index.ts` at build time with `import.meta.glob`. File absent: every capability off. File present: capabilities light up one by one. |
| Study runner | `src/app/engine/runner.ts` | Advances an engine session in time-boxed slices on the main thread, yields between slices, reports progress, cancels. It decides when to pause, never what is computed. |
| State | `src/app/state/` | One pure reducer (`studioState.ts`), one provider that makes every engine call (`StudioProvider.tsx`), local persistence of inputs only, exporters with provenance. |
| Display transforms | `src/app/view/` | Formatting and expression printing. No model quantity is derived here. |
| Views | `src/components/` | Read state, call actions. Never call the engine, never compute a result. |
| Examples | `src/examples/` | Model documents as JSON text, loaded through the same path as a user's file. |

## 3. Decisions

1. **Capability discovery, no fallback.** The binding guards every export with a function check
   and never indexes the glob by a literal key. Trap noted by the architect: restart the dev server
   when the core first appears (hot reload of a newly matching file is `not verified`).
2. **Main-thread chunking for this checkpoint.** Acceptable because the session API is cooperative.
   Known risk: one optimiser unit under uncertainty is a whole candidate (up to 1000 runs), so one
   slice may block for a noticeable time. Unmeasured; milestone C2 times it and moves to a Web
   Worker if needed (send document text and config, re-validate inside the worker, keep the runner
   interface).
3. **Yielding.** `scheduler.yield()` where it exists, else a `MessageChannel` task. Not
   `setTimeout(0)` (4 ms clamp), not animation frames (paused in background tabs).
4. **No stale result on screen.** Each analysis slot stores an inputs key: analysis kind, the
   engine's model fingerprint, and the full normalised configuration (sorted selection, seed, runs,
   scenarios, metrics, thresholds, objective, budget, candidates). The same configuration object is
   passed to the engine and keyed. A view shows a result as current only when its key equals the
   key of the inputs on screen; otherwise it shows a stale notice. A changed model clears every
   result. A study that finishes after its inputs changed is dropped (generation token). A
   cancelled study shows no partial statistics.
5. **Studies start from event handlers**, not effects (React StrictMode runs effects twice).
6. **Persistence stores inputs only**: model text, selection, study settings. Results are always
   recomputed.

## 4. Display transform or duplicated formula

Allowed in the UI (creates no new model quantity): number, money and percentage formatting; axis
scaling and pixel mapping; tick labels; choosing which series or nodes to show; graph layout
positions; sorting rows by an engine field (labelled "sorted by", not "rank"); colour by status;
rounding for display; converting typed currency units to integer cents for an input.

Forbidden in the UI (use the engine's field, or show "unavailable"):

| Quantity | Use instead |
|---|---|
| Difference series | `ComparisonResult.delta` |
| Objective totals and aggregates | `ComparisonResult.objectives`, `computeMetric` |
| Percent change | Not in the contract; omitted (its zero-baseline meaning is model semantics) |
| Cumulative sums | A model variable |
| Histograms or densities | Not possible: the Monte Carlo result has no per-run values. Show p05, p50, p95 |
| Ranking and Pareto dominance | `ranking`, `frontier` |
| Total cost of a selection | Not in the contract; each intervention's own cost is listed, no sum |
| Nominal parameter values | `nominalParameterValues` |
| Intervals from mean and standard error | `interval95` where the engine gives it |
| Dependency edges | `deriveGraph` only; the UI never infers an edge from an expression |

Without the engine a loaded document is shown as an **outline as written, not validated** (ids,
labels, units, sources, authored distributions, printed expressions). The graph, evaluation order,
fingerprint and every number that needs a run are unavailable.

## 5. Tests without a browser DOM

Vitest runs in Node and the shared configuration is not changed in this milestone. Logic is tested
as pure units. Components are rendered with `react-dom/server`. A test-only fake port lives under
`tests/ui/fixtures/` and is never imported from `src/` (a hygiene test checks this). Interactions
need the browser smoke test (C2).

## 6. Integration checklist (the day the core is on `main`, after the director approves)

1. `main` passes `npm run check`; `src/core/index.ts` exists and exports the functions of
   design.md section 4. Otherwise stop.
2. `git merge origin/main` into this branch (no rebase).
3. Add `src/app/engine/contract.guard.ts`:
   ```ts
   import type * as Core from '../../core/index.ts'
   import type { EngineApi } from './contract.ts'
   type Exact<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false
   export const engineApiMatchesCore: Exact<Pick<typeof Core, keyof EngineApi>, EngineApi> = true
   ```
   Run `npm run typecheck`. Fix mismatches on the UI side; report differences from design.md to
   the director and Kiro; never patch `src/core`. (The snippet is `not verified`: it cannot compile
   until the core exists.)
4. Turn `contract.ts` into re-exports from the core. Capability test: all seven capabilities true.
5. `tests/domain`: every `src/examples/*.model.json` passes `parseModel`; record each fingerprint
   and the load-time warnings.
6. Runner test with the real core: chunk sizes 1, 13 and unlimited give results deep-equal to
   `runMonteCarlo` and `optimize`.
7. One benchmark value (queue fixture A1) appears formatted in rendered output.
8. Regenerate every displayed ecommerce figure with the engine; compare with the audited values in
   `docs/product/ECOMMERCE_MODEL_AUDIT.md`.
9. Browser timing of a 1000-run study and the largest search; record the longest slice.
10. `npm run check`, browser smoke, status update, pull request.

## 7. Risks

| Risk | Mitigation |
|---|---|
| The type mirror drifts from the real core | Guard file, then re-exports (step 3 and 4) |
| A heavy single unit freezes the page | Time-boxed slices, cancel always reachable, C2 timing, worker path |
| Formulas creep into components | Section 4 table, hygiene test, independent QA review |
| Stale or out-of-order results | Inputs key, generation token, results cleared on model change |
| The test fake gives false confidence | Fake typed against the contract, kept in `tests/`, steps 6 and 7 against the real core |

## 8. Open questions for the director

1. Should the engine expose a selection's total cost and a percent-change figure, or does the UI
   leave both out (current choice)?
2. Does the core's `index.ts` land before C1 closes?
