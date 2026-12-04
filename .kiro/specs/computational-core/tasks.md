# Implementation Plan: Computational Core (K2)

**Prerequisite:** director approval of `requirements.md` and `design.md` (S1 reconciliation).
**Owner:** Kiro (K2). Claude Code may finish core work only as recorded in `docs/KIRO_USAGE.md`.
**Binding contract:** `docs/research/SCIENTIFIC_FOUNDATION.md` (F1 to F32). Read it, then
`design.md`, before starting any task. Expected values come from
`docs/research/VERIFICATION_BENCHMARKS.md`; a failing benchmark is a code bug, never a reason to
edit the expected value.

> Provenance: Kiro's K1 task list (three phases: deterministic core, stochastic and optimisation,
> hardening) reconciled by Claude Code in S1 under director authorisation. Phase structure and
> Kiro's acceptance criteria are kept where compatible; items that contradicted the foundation were
> removed (Mulberry32, a 10,000-candidate cap with greedy fallback, float costs, thrown error
> classes, non-empty-subset enumeration, load-time conflict rejection).

> Completion note (4 Dec 2026): Kiro reached its usage limit after CP1. Claude Code finished the
> remaining work on branch `claude/core-completion`, as the contingency at the end of this file
> allows. Who wrote what is in `docs/KIRO_USAGE.md`; evidence is in `docs/ENGINE_HANDOVER.md`.
> Task 5.1 was ticked at CP1 although `interventions.ts` and `checkSelection` did not exist; they
> were added in the completion milestone, together with `metrics.test.ts`. Validation is now split
> across `input-scan.ts`, `structure.ts`, `semantic*.ts` and `schema.ts` (file-size rule).

> Phase 2 note (4 Dec 2026): tasks 8 to 11 and CP2 were done by Claude Code, not Kiro (tasks 8, 9
> by a Sonnet subagent, task 11 by an Opus subagent, task 10 and all review by the lead session).
> Task 12 (sensitivity, P1) is deferred until after the P0 release by the director's ruling. Of
> task 13, the property suite in `tests/core/properties/` was added (Claude Code); the rest is open.

Conventions for every task: files open with a header comment; every export has a docstring
(purpose, inputs, outputs, failure codes); files stay under about 300 lines; tests mirror modules
under `tests/core/`; integer benchmarks use exact equality and float identities use
`1e-9 × max(1, Σ|inputs|)` (F32); every task ends with `npm run check` green.

---

## Phase 1: Deterministic engine (accept on its own)

- [x] 1. Error registry, limits, types and schema validation
  - [x] 1.1 Create `src/core/errors.ts`: the single registry of `E_*`/`W_*` codes (design §6),
    `CoreError`, `Diagnostic`, `Result<T>` with `ok`/`err` helpers, and the private `CoreFailure`.
    No prose messages.
  - [x] 1.2 Create `src/core/limits.ts` with named constants (MS §9, candidates 4096 per F29) and
    `src/core/types.ts` transcribing MS §11 exactly (`op`, `expr`, `kind`, `costCents`, `start`,
    `duration`, `clamp(lo, x, hi)`, `time`).
  - [x] 1.3 Create `src/core/schema.ts`: Zod structural schema mapped to `E_SCHEMA` with a JSON
    path; then semantic checks: `E_SCHEMA_VERSION`, `E_DUPLICATE_ID`, `E_INVALID_ID`,
    `E_UNKNOWN_REF`, `E_PREV_NOT_STATE`, `E_INVALID_BOUNDS`, `E_INVALID_DISTRIBUTION` (F17),
    `E_NON_FINITE_INPUT`, `E_PARAM_OUT_OF_BOUNDS`, `E_LIMIT_EXCEEDED`, `E_INTERVENTION_TARGET`
    (parameters only), `E_INTERVENTION_WINDOW`, `E_INTERVENTION_OUT_OF_BOUNDS`, `E_INVALID_COST`
    (non-negative safe integer), `E_STREAM_COLLISION`; `W_UNUSED_VARIABLE`. Overlapping
    interventions on one parameter are **accepted** at load (F13). Export `validateModel` and
    `parseModel` (1 MB check before `JSON.parse`). A model containing a `resample` field is
    rejected with `E_SCHEMA` (not in the P0 schema; per-tick sampling is P1). `ValidatedModel.fingerprint`
    is populated once task 7 lands; tests for tasks 1 to 6 do not assert it. Never mutate the input.
  - [x] 1.4 Tests `tests/core/errors.test.ts`, `tests/core/schema.test.ts`: benchmark A JSON (MS
    §11.1) validates; one rejecting fixture per load code; MS AC5.5 (`costCents` 12.5 and −1);
    duplicate ids; horizon 0 and 1001; 201 variables rejected fast; two same-target overlapping
    interventions accepted; registry completeness.
  - _Requirements: R1, R11, R12_

- [x] 2. Safe expression evaluator
  - [x] 2.1 Create `src/core/expr.ts`: AST walk (references with kind, node count, depth ≤ 32) and
    the evaluator: lazy `if`, exact comparisons returning 1/0, left-to-right n-ary ops,
    `E_DIV_ZERO` on ±0, `E_CLAMP_RANGE`, `E_NON_FINITE` after every node, `W_LARGE_MAGNITUDE`
    once per variable. No `eval`, no `Function`, no string syntax.
  - [x] 2.2 Tests `tests/core/expr.test.ts`: MS AC5.1 to AC5.3; `clamp(0, 15, 10)` = 10;
    `min(5, 3)` = 3; `0.1 + 0.2` is not `eq` 0.3; `time` returns the tick.
  - _Requirements: R2, R11_

- [x] 3. Evaluation order and cycle detection
  - [x] 3.1 Create `src/core/order.ts`: current edges only; Kahn with a ready set ordered by id
    using code-unit comparison; `E_CYCLE` naming the cycle per MS §2.2 `findCycle`. Wire into
    `schema.ts` so `ValidatedModel.order` is set.
  - [x] 3.2 Tests `tests/core/order.test.ts`: chain a → b → c ordered; **CY** rejected with
    `E_CYCLE` and the named cycle; the same loop through `prev` on a state accepted; property
    MS P3 (topological validity) and P4 (cycle rejection); declaration order does not change
    `order`.
  - _Requirements: R3, R1_ · Benchmarks: CY

- [x] 4. Deterministic simulation
  - [x] 4.1 Create `src/core/simulate.ts` (tick loop, F2, MS §1.1; base values from
    `parameterValues` or nominal per F18; `W_BOUND_VIOLATION` without clamping; diagnostics sorted
    by tick, variable, code; the result type includes `modelFingerprint`, populated once task 7
    lands, and tests for tasks 4 to 6 do not assert it) and `src/core/metrics.ts` (`final`, `sum`, `max`, `mean`, left to
    right).
  - [x] 4.2 Fixtures in `tests/core/fixtures/` for A, B (MS §11.2), C, CB, D (MS §6.2 to §6.4),
    each with the hand arithmetic in comments.
  - [x] 4.3 Tests `tests/core/simulate.test.ts`, `tests/core/metrics.test.ts`:
    **A1** backlog 4, 8, 12 / served 6, 6, 6 / load 10, 14, 18; **A2** 0, 0, 0; **A4**
    conservation 30 = 18 + 12; **A5** backlog-time 24; **A6** drain 8, 4, 0; **B** backlog 4, 8,
    8, 4, 0 and replicas 3, 5, 7 (overshoot); **C** failed 2, 6, 14, 30; **CB** period-2
    alternation; **D** replicas 6, 8, 9, 9.5. MS AC1.1 to AC1.4. `timeStep` change leaves series
    bit-identical. Properties: determinism (VB §5.1, MS P1), order independence (VB §5.2), queue
    conservation (VB §5.3, MS P5), closed form (MS P6), finite or diagnosed (MS P10), bounds
    non-interference (MS P11).
  - _Requirements: R3, R5, R2_ · Benchmarks: A1, A2, A4, A5, A6, B, C, CB, D

- [x] 5. Interventions and baseline versus intervention comparison
  - [x] 5.1 Create `src/core/interventions.ts` (window `start ≤ t ≤ min(H, start + duration − 1)`,
    defaults start 1 and duration to horizon; `checkSelection` with `E_UNKNOWN_INTERVENTION` and
    `E_INTERVENTION_CONFLICT` for overlapping windows on one parameter in the selection, F13) and
    `src/core/compare.ts` (`compareScenarios`: baseline, scenario, delta, objective aggregates).
    Cost never enters any variable (F12).
  - [x] 5.2 Tests `tests/core/interventions.test.ts`, `tests/core/compare.test.ts`: **A3**
    (capacity 10 at tick 2 only → 4, 4, 8) and the full MS §8.2 table; disjoint windows on one
    parameter accepted, overlapping selection rejected; duration beyond the horizon truncated;
    properties: identity intervention (VB §5.4, MS P8), window locality (MS P9).
  - _Requirements: R4, R7_ · Benchmarks: A3

- [x] 6. Dependency graph derivation
  - [x] 6.1 Create `src/core/graph.ts`: nodes and `current`/`previous` edges straight from the AST,
    deduplicated and sorted; no layout, no hard-coded edges.
  - [x] 6.2 Tests `tests/core/graph.test.ts`: hand-annotated edge set for A and B (zero false
    positives or negatives); property MS P12 (graph fidelity).
  - _Requirements: R6_ · Benchmarks: A1 (model), B (model)

- [x] 7. Fingerprint
  - [x] 7.1 Create `src/core/canonical-json.ts` (RFC 8785), `src/core/sha256.ts` (synchronous,
    pure TypeScript) and `src/core/fingerprint.ts` (`"sha256:" + hex`, variables and interventions
    sorted by id, labels included, F10). Wire into `validateModel`.
  - [x] 7.2 Tests `tests/core/canonical-json.test.ts`, `tests/core/sha256.test.ts`,
    `tests/core/fingerprint.test.ts`: FIPS 180-4 examples; property `sha256.ts` equals `node:crypto`
    on random bytes; key order and array order do not change the fingerprint; a label edit and a
    literal edit do (MS AC7.2, AC7.3, P13); an explicit `start: 1` and an omitted `start` give different
    fingerprints (hashed as authored, design §8); **publish the benchmark A fingerprint vector**,
    computed with `node:crypto`, as a literal (MS AC7.4; F §7.3).
  - _Requirements: R5_

- [x] CP1. Checkpoint: deterministic engine
  - Export the Phase 1 API from `src/core/index.ts`; add `tests/core/hygiene.test.ts` (no `eval`,
    `Function`, `Math.random`, `Date`, `performance`, `crypto`, `node:` or domain vocabulary
    under `src/core`).
  - Run `npm run check`; record the real test count. **Stop for review.** Phase 2 starts only
    after the director accepts Phase 1.
  - _Requirements: R12, R11_

## Phase 2: Uncertainty and optimisation (separate checkpoint)

- [x] 8. Random streams
  - [x] 8.1 Create `src/core/rng.ts`: `fmix32`, `fnv1a32`, `drawU32`, `toUnit` exactly as ST §1.3;
    `RNG_VERSION = "fmix32-chain-v1"`; seed validation (`E_INVALID_SEED`); no module state.
  - [x] 8.2 Tests `tests/core/rng.test.ts`: **S1** `fmix32`, **S2** `fnv1a32`, **S3**, **S4**,
    **S5** (seeds 0, 42, 123456789, runs 0..4), **S6** (ticks 1..3), and all 34
    known-answer vectors of ST §1.5, including the `u` values and the "capacity" stream draws, as literals; purity in any call order; 0 ≤ u < 1 over 1e5 keys;
    statistical smoke per ST §1.6.6.
  - _Requirements: R8_ · Benchmarks: S1, S2, S3, S4, S5, S6

- [x] 9. Distributions and statistics
  - [x] 9.1 Create `src/core/distributions.ts` (nominal values per F18; inverse-CDF uniform and
    triangular from one `u`, ST §3) and `src/core/stats.ts` (left-to-right mean, two-pass variance,
    SE, type 7 quantiles with integer percents, Wilson 95% with explicit k = 0 and k = n cases).
  - [x] 9.2 Tests `tests/core/distributions.test.ts`, `tests/core/stats.test.ts`: **S11** worked
    inverse-CDF examples incl. degenerate modes and MS AC1.5 (`triangular(4, 6, 10)`); **S7**
    p05 1.035, p50 5.1, p95 9.125; **S8** [0.0700, 0.1981]; **S9** lower exactly 0 at k = 0,
    upper exactly 1 at k = n. Properties: sampler support and zero spread for `fixed` (VB §5.5,
    MS P14), quantile order (VB §5.7, MS P15). S10 is verified in task 12 (sensitivity is P1).
  - _Requirements: R8, R9_ · Benchmarks: S7, S8, S9, S11

- [x] 10. Monte Carlo study
  - [x] 10.1 Create `src/core/session.ts` (generic chunked `StudySession`) and
    `src/core/montecarlo.ts`: one draw per random parameter per run with key tick 0 (F16), always
    drawn even when overridden (F19), same keys across scenarios (F20); runs 100..1000
    (`E_INVALID_RUNS`); work cap scenarios × runs × horizon × AST nodes ≤ 5e7
    (`E_LIMIT_EXCEEDED {limit: "monteCarloWork"}`, unmeasured assumption); failed runs excluded and counted by code (F22), bound-only runs
    kept and flagged; breach probability k / N_valid with Wilson (F23); paired difference vs
    baseline; `rngVersion` and `seed` recorded; aggregation after the loop in run order.
  - [x] 10.2 Tests `tests/core/montecarlo.test.ts`: deterministic model, seed 42, 100 runs →
    identical metric values, sd 0 (Kiro G4 test, kept); 99 runs → `E_INVALID_RUNS`; ST 4.4 / 5.2
    N = 10 examples are tested by calling `stats.ts` directly (S1-e); uniform(8, 12) demand, seed 100,
    1000 runs → p05 ≤ p50 ≤ p95 and mean within 4 SE of 10 (R8.9); a model that always divides by zero →
    `E_NO_VALID_RUNS` with `byCode.E_DIV_ZERO = runs` and no statistics (Kiro scientific
    requirement 1, kept); a partly failing model reports `failedRuns` and statistics over valid runs
    only; `cancel()` → `E_CANCELLED` with `completedRuns`. Properties: chunk-size independence and
    same-seed determinism (VB §5.1), unrelated parameter does not change other draws (VB §5.6),
    common random numbers (MS AC8.5).
  - _Requirements: R9, R8, R11_ · Benchmarks: S3 to S6 (via streams), S7, S8, S9

- [x] 11. Budget-constrained optimiser
  - [x] 11.1 Create `src/core/enumerate.ts` (interventions sorted by id, bitmask order, empty set =
    candidate 0, integer cost and conflict pre-pass, both caps checked before any simulation,
    refusal as `E_LIMIT_EXCEEDED` with `CapDiagnostics`; never sample, never greedy),
    `src/core/rank.ts` (`round(J / 1e-6)` key, `E_OBJECTIVE_SCALE`, total order F28, Pareto sweep
    OPT §4.2) and `src/core/optimize.ts` (one objective id, `E_UNKNOWN_OBJECTIVE`,
    `E_INVALID_BUDGET`; an optional `candidateIds` subset of intervention ids to search, default all,
    max 12 enumerated per call, unknown id → `E_UNKNOWN_INTERVENTION` (S1-g); under uncertainty
    `runs` 100..1000, else `E_INVALID_RUNS` (S1-e); deterministic calls use nominal values and one run; rejection order and single reason per OPT §5.1 as amended by F26;
    uncertainty mode scores the mean with CRN, one failed run rejects, runner-up paired
    difference and SE, F27, F30).
  - [x] 11.2 Fixtures and tests `tests/core/enumerate.test.ts`, `tests/core/rank.test.ts`,
    `tests/core/optimize.test.ts`: **BM-A** {faster_instance, shed_load}, objective 0, cost
    50,000, frontier of three points, `enable_retries` alone worse than doing nothing; **BM-B**
    {downstream, upstream}, 30 completions, cost 80,000, and the budget 40,000 case where the empty
    set wins; **BM-C** {alpha_extra}, same with declaration order reversed; **BM-D** empty set
    rejected for the bound, single-point frontier; candidate counts actually simulated 13, 7, 6,
    10. Kiro's budget test kept in cents: costs 5, 10, 15 with budget 12 → 8 candidates, only
    {}, {5}, {10} simulated. 13 interventions → refusal; a `candidateIds` subset of 12 is searched and an unknown id →
    `E_UNKNOWN_INTERVENTION` (S1-g); under uncertainty 99 runs → `E_INVALID_RUNS` and 100 accepted;
    a work-cap breach → refusal; a
    `W_UNUSED_VARIABLE` model never rejects a candidate (F26). Properties: result equals naive
    brute force on random small instances (VB §5.8), budget monotonicity (VB §5.9), frontier
    non-dominated (VB §5.10), chunk-size and declaration-order independence.
  - _Requirements: R10, R11_ · Benchmarks: BM-A, BM-B, BM-C, BM-D

- [x] CP2. Checkpoint: uncertainty and optimisation
  - Export the Phase 2 API from `src/core/index.ts`; run `npm run check`; record the real test
    count. **Stop for review.**
  - _Requirements: R8, R9, R10_

## Phase 3: Optional and hardening

- [ ] 12. Sensitivity analysis (P1, only after every P0 gate passes)
  - [ ] 12.1 Create `src/core/sensitivity.ts`: one-at-a-time ±delta on parameter base values,
    swing and normalised elasticity, `null` with a reason when undefined (ST §9). Local, not
    global (assumption A8).
  - [ ] 12.2 Tests `tests/core/sensitivity.test.ts`: **S10** demand swing 6.0, elasticity +2.5;
    capacity swing 3.6, elasticity −1.5.
  - _Requirements: R13_ · Benchmarks: S10

- [ ] 13. Hardening
  - [ ] 13.1 Property suite to at least the full VB §5 minimum set in `tests/core/properties/`,
    adding further cases from MS §10, ST §10 and OPT §9 where cheap.
  - [ ] 13.2 Limits fail fast (oversized input rejected within 1 s, a target); deep or large ASTs
    rejected without stack overflow.
  - [ ] 13.3 Hand the timing harness to Claude Code for the C2 work-cap measurement (F29); do not
    change the cap without a measured figure in `docs/DECISIONS.md`.
  - _Requirements: R12, R11_

## Benchmark coverage check

| Ids | Task |
|---|---|
| CY | 3 |
| A1, A2, A4, A5, A6, B, C, CB, D | 4 (A1 and B models reused in 6) |
| A3 | 5 |
| S1 to S6 and remaining ST §1.5 vectors | 8 |
| S7, S8, S9, S11 | 9 (S7 to S9 reused in 10) |
| S10 | 12 |
| BM-A, BM-B, BM-C, BM-D | 11 |
| VB §5 properties 1 to 10 | 4, 5, 9, 10, 11 (completed in 13) |

## Success criteria for K2

- [ ] Phase 1 accepted at checkpoint CP1; Phase 2 accepted at checkpoint CP2.
- [ ] `npm run check` passes (typecheck, lint, test, build) with the real counts recorded.
- [ ] Every benchmark id above has a passing test; no expected value was edited to match code.
- [ ] Remaining work, if any, written in `docs/BUILD_STATUS.md`.
- [ ] Kiro credit figures entered in `docs/KIRO_USAGE.md` from the Kiro interface only.

## Credit budget (Kiro's K1 estimate, kept)

These are **estimates written before any work, not measurements**; `docs/KIRO_USAGE.md` records
only actual figures read from Kiro.

- Phase 1: about 15 to 20 credits (critical path; deterministic only).
- Phase 2: about 10 to 15 credits (uncertainty and optimisation).
- Phase 3: about 3 to 5 credits (hardening).
- Total: about 28 to 40 credits.

Contingency (kept): if credits run low, finish Phase 1 first. Claude Code can finish Phase 2 if
needed, recorded honestly in `docs/KIRO_USAGE.md` and the commit message.
