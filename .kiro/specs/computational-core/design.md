# Design: Computational Core

**Feature:** computational-core (requirements: `requirements.md`, R1 to R13)
**Status:** reconciled design, awaiting director review before K2.

> **Provenance.** Kiro wrote the first specification for this feature in milestone K1
> (`core-computational-engine.md` on `main`, sections 4, 5, 7 and 9 covered schema, outputs, task
> breakdown and non-functional rules). K1 ran before the research pull request was merged, so it
> did not see the audited research. In milestone S1, Claude Code (acting as principal architect,
> an AI-simulated role) reconciled it with the binding scientific contract, under the project
> director's explicit authorisation recorded in `docs/KIRO_USAGE.md`. Where anything here differs
> from a research document, the order of authority is:
> 1. `docs/research/SCIENTIFIC_FOUNDATION.md` (cited below as **F1 to F32**, its section 3 items),
> 2. `docs/research/VERIFICATION_BENCHMARKS.md` (benchmark ids and section 5 properties),
> 3. `docs/research/MATHEMATICAL_SPECIFICATION.md` (cited **MS**), `STATISTICAL_METHODS.md`
>    (**ST**), `OPTIMIZATION_METHODS.md` (**OPT**),
> 4. this design.
>
> This design restates nothing it can cite. If a sentence here contradicts a higher document, the
> higher document wins and this file is the bug.

---

## 1. Overview

The core is a synchronous, pure TypeScript library under `src/core` with no UI, no I/O, no timers
and no global mutable state. It turns a model written in the normative JSON schema (MS §11) into:

- a validated, indexed model with its evaluation order and fingerprint (R1, R3, R5);
- a deterministic simulation and a baseline versus intervention comparison (R3, R4, R5, R7);
- a dependency graph derived from the expressions (R6);
- a seeded Monte Carlo study (R8, R9);
- an exhaustive budget-constrained optimisation (R10);
- optionally, a one-at-a-time sensitivity ranking (R13, P1).

The same exports serve the React UI (through `src/app` or a Web Worker in `src/workers`) and a
future CLI (P1). Long computations are exposed as **sessions** that the caller advances in chunks,
so the caller (worker, UI loop or CLI) owns yielding and cancellation; the core never schedules
anything itself.

What the core is not (F section 1): a predictor, a causal-inference tool, a chaos model, a queueing
calculator or a global optimiser. The core emits no user-facing prose (section 7).

## 2. Architecture and module layout

Every file opens with a header comment (what and why); every export has a docstring (purpose,
inputs, outputs, failure codes). Each file stays under about 300 lines; split before that.

```
src/core/
  errors.ts          error and warning code registry, CoreError, Diagnostic, Result helpers   (R11)
  limits.ts          named limit constants (MS §9 as amended by F29)                          (R1, R12)
  types.ts           normative model types, MS §11, transcribed exactly (no logic)            (R1)
  schema.ts          Zod structural schema + semantic validation -> ValidatedModel            (R1)
  expr.ts            AST walking (refs, node count, depth) and the safe evaluator             (R2)
  order.ts           current-edge extraction, Kahn order with smallest-id tie-break, cycles   (R3)
  interventions.ts   window resolution, selection validation and conflict detection         (R4)
  simulate.ts        the tick loop: parameters -> ordered evaluation -> series, diagnostics   (R3, R5)
  metrics.ts         aggregate a series: final | sum | max | mean (left to right)            (R7, R9, R10)
  compare.ts         baseline versus selection, delta series                                  (R7)
  graph.ts           nodes and typed edges (current | previous) from the AST                  (R6)
  canonical-json.ts  RFC 8785 serialisation                                                   (R5)
  sha256.ts          synchronous pure-TypeScript SHA-256 (FIPS 180-4)                         (R5)
  fingerprint.ts     "sha256:" + hex(SHA-256(UTF-8(JCS(modelForHash))))                       (R5)
  rng.ts             fmix32, fnv1a32, drawU32, toUnit, RNG_VERSION (ST §1.3 verbatim)         (R8)
  distributions.ts   nominal value (F18), inverse-CDF sampling, validation                    (R8)
  stats.ts           mean, two-pass variance, SE, type 7 quantiles, Wilson interval           (R9)
  session.ts         generic chunked session (advance / cancel / result)                      (R9, R10)
  montecarlo.ts      Monte Carlo study on top of simulate + rng + stats                       (R9)
  enumerate.ts       candidate enumeration, cost and conflict pre-pass, caps                  (R10)
  rank.ts            score quantisation, total order (F28), Pareto sweep (OPT §4.2)           (R10)
  optimize.ts        optimisation study: enumerate -> evaluate -> rank -> frontier            (R10)
  sensitivity.ts     one-at-a-time sensitivity (P1, R13), only after the P0 gates pass
  index.ts           public exports only; no logic
```

### 2.1 Dependency direction

Imports flow downward only. No cycles. `index.ts` imports everything and nothing imports it.

```
errors, limits, types                       (leaves: no imports except each other's types)
   |
expr  ->  order  ->  schema  ->  (ValidatedModel)
   |                    |
interventions        graph     canonical-json -> sha256 -> fingerprint (used by schema)
   |
simulate  <-  distributions  <-  rng
   |
metrics -> compare
   |
stats -> session -> montecarlo
                 -> enumerate -> rank -> optimize
                 -> sensitivity (P1)
```

Rules: `simulate.ts` never imports `rng.ts` (it receives parameter base values); `rng.ts` and
`stats.ts` know nothing about models; `graph.ts` never computes layout; nothing under `src/core`
imports React, the DOM, `node:*`, `crypto`, `Math.random`, `Date`, `performance` or any timer.

## 3. Data models

### 3.1 Model input: the normative schema (MS §11)

`types.ts` transcribes MS §11 exactly (F1). Type names: `Id`, `Expr`, `Distribution`,
`VariableBase`, `ParameterVar`, `StateVar`, `DerivedVar`, `Intervention`, `Objective`,
`Constraint`, `Model`; plus two convenience aliases that add no new spelling:
`Variable = ParameterVar | StateVar | DerivedVar` and
`Aggregate = "final" | "sum" | "max" | "mean"`.

Points that are easy to get wrong and are fixed by F1 to F4: operators are `op`-tagged
(`lit ref prev time add sub mul div min max clamp lt le gt ge eq ne if`); expressions live in
`expr`; `clamp` is `(lo, x, hi)`; `prev` is state-only; `time` is P0; distributions use `kind`;
interventions use `costCents`, `start` (default 1) and `duration` (default to the horizon);
`timeStep` is a label `{ value, unit }`. There is no `resample` field in P0 (F16). There are no
aliases and no string expression syntax: the "parser" is the Zod schema over JSON.

### 3.2 Validated model

```ts
/** Opaque, deep-frozen result of validateModel. Every other core call takes this, not raw JSON. */
interface ValidatedModel {
  readonly model: Readonly<Model>;          // defensive deep copy; caller's object never mutated
  readonly fingerprint: string;             // "sha256:<64 hex>"
  readonly order: readonly Id[];            // Kahn order of all variables (F5)
  readonly parameterIds: readonly Id[];     // sorted by id
  readonly stateIds: readonly Id[];
  readonly interventionIds: readonly Id[];  // sorted by id
  readonly streamIds: Readonly<Record<Id, number>>; // fnv1a32(id) for random parameters
  readonly totalAstNodes: number;           // feeds the work caps (F29)
  readonly diagnostics: readonly Diagnostic[]; // load-time warnings, e.g. W_UNUSED_VARIABLE
  readonly __brand: "ValidatedModel";
}
```

### 3.3 Run inputs

```ts
type Selection = readonly Id[];             // intervention ids; order irrelevant; sorted internally

interface MetricSpec { variable: Id; aggregate: Aggregate }

interface BreachThreshold {                  // study configuration, never the model (F23)
  id: Id; variable: Id; aggregate: Aggregate;
  op: "gt" | "ge" | "lt" | "le"; value: number;
}

interface SimulateOptions {
  selection?: Selection;                     // default: none (baseline)
  /** Base value per parameter; absent -> nominal (F18). Used by Monte Carlo and sensitivity. */
  parameterValues?: Readonly<Record<Id, number>>;
}
```

### 3.4 Simulation and comparison results (MS §1.3)

```ts
interface ScenarioConfig {
  selection: readonly Id[];                  // sorted
  parameterValues: Readonly<Record<Id, number>>; // base values actually used
  seed?: number; runIndex?: number;          // present only for Monte Carlo runs
}

interface SimulationResult {
  modelFingerprint: string;
  scenario: ScenarioConfig;
  ticks: readonly number[];                  // [1..H]
  initial: Readonly<Record<Id, number>>;     // states only, t = 0
  series: Readonly<Record<Id, readonly number[]>>; // every variable, length H, index i <-> tick i+1
  diagnostics: readonly Diagnostic[];        // warnings only, sorted by tick, variable id, code
}

interface ComparisonResult {
  modelFingerprint: string;
  baseline: SimulationResult;
  scenario: SimulationResult;
  delta: Readonly<Record<Id, readonly number[]>>;   // scenario - baseline, per tick
  objectives: readonly {
    objectiveId: Id; baseline: number; scenario: number; difference: number;
  }[];
}
```

No timing fields (Kiro's `evaluationTimeMs`) and no free-text scenario label: results must be
bit-identical across runs (F5, MS §7).

### 3.5 Monte Carlo (ST §4, F15 to F24)

```ts
interface MonteCarloConfig {
  seed: number;                              // uint32, else E_INVALID_SEED
  runs: number;                              // integer 100..1000, else E_INVALID_RUNS (S1-e)
  scenarios: readonly { id: Id; selection: Selection }[]; // "baseline" (empty selection) is implicit
  metrics: readonly MetricSpec[];            // default: every objective's (variable, aggregate)
  thresholds?: readonly BreachThreshold[];
}

interface QuantileSummary { p05: number; p50: number; p95: number }   // type 7, integer percents

interface MetricSummary {
  metric: MetricSpec;
  validRuns: number;
  mean: number; sd: number | null; se: number | null;  // null when validRuns < 2
  min: number; max: number;
  quantiles: QuantileSummary;               // p05 <= p50 <= p95
  pairedDifference?: { mean: number; se: number | null; pairedRuns: number }; // vs baseline, CRN
}

interface BreachEstimate {
  thresholdId: Id; breaches: number; validRuns: number;
  probability: number;                       // k / N_valid
  wilson95: { lower: number; upper: number }; // lower = 0 exactly at k = 0, upper = 1 exactly at k = n
}

interface ScenarioStudy {
  scenarioId: Id; selection: readonly Id[];
  requestedRuns: number;
  validRuns: number;
  failedRuns: { total: number; byCode: Readonly<Partial<Record<ErrorCode, number>>>;
                firstFailures: readonly { run: number; code: ErrorCode }[] }; // at most the first 100 failed runs, in run order
  flaggedRuns: { total: number; runs: readonly number[] }; // only W_BOUND_VIOLATION, kept (F22)
  metrics: readonly MetricSummary[];
  breaches: readonly BreachEstimate[];
}

interface MonteCarloResult {
  modelFingerprint: string;
  rngVersion: "fmix32-chain-v1";
  seed: number;
  runs: number;
  scenarios: readonly ScenarioStudy[];       // baseline first, then by scenario id
}
```

A scenario with **zero valid runs** makes the whole call return `E_NO_VALID_RUNS` with the
per-code failure counts of every scenario; no statistics are produced (Kiro K1 requirement,
retained). Chunk size never appears in the result.

### 3.6 Optimisation (OPT §2 to §6, F25 to F30)

```ts
interface OptimizationConfig {
  objectiveId: Id;                           // exactly one (F25)
  budgetCents?: number;                      // overrides the model's budget constraint
  candidateIds?: readonly Id[];              // subset of interventions to search; default all
  uncertainty?: { seed: number; runs: number }; // runs 100..1000, else E_INVALID_RUNS (S1-e); absent -> one nominal deterministic run each
}

type RejectionReason =                       // status reasons, not error codes (audit M9)
  | "over_budget" | "conflicting_override" | "simulation_error"
  | "non_finite_metric" | "bound_violated";

interface CandidateRecord {
  index: number;                             // bitmask over interventions sorted by id; 0 = do nothing
  interventionIds: readonly Id[];            // sorted
  costCents: number;                         // safe integer
  status: "feasible" | "rejected" | "not_evaluated";
  reason?: RejectionReason;                  // exactly one when rejected
  reasonDetail?: Readonly<Record<string, string | number>>; // e.g. { code, variable, tick, run }
  objective?: number;                        // J, or mean of J over valid runs (F27)
  scoreKey?: number;                         // round(J / 1e-6), sign-normalised (F28)
  spread?: QuantileSummary;                  // under uncertainty only
  boundValues?: Readonly<Record<string, number>>;
}

interface ParetoPoint { index: number; costCents: number; objective: number; equivalents: readonly number[] }

interface CapDiagnostics {
  interventionCount: number;
  candidateCount: number;  candidateCap: 4096;
  evaluatedCount: number;                    // candidates that passed budget and conflict checks
  workUnits: number;       workCap: 50_000_000; // evaluated x runs x horizon x AST nodes
  workCapMeasured: false;                    // F29: unmeasured assumption until timed in C2
}

interface OptimizationResult {
  modelFingerprint: string;
  objectiveId: Id; direction: "minimize" | "maximize";
  budgetCents: number;
  mode: "deterministic" | "monteCarlo";
  seed?: number; runs?: number; rngVersion?: "fmix32-chain-v1";
  candidates: readonly CandidateRecord[];    // all of them, index order; candidates[0] is "do nothing"
  ranking: readonly number[];                // feasible indices in total order
  selected: CandidateRecord | null;          // ranking[0], or null with all candidates reported
  rejectedCounts: Readonly<Partial<Record<RejectionReason, number>>>;
  frontier: readonly ParetoPoint[];          // cost strictly up, objective strictly better
  runnerUp?: { index: number; meanDifference: number; sdDifference: number | null; standardError: number | null;
               interval95: { lower: number; upper: number } | null; distinguishable: boolean }; // MC only; UI supplies the wording (R10.12)
  caps: CapDiagnostics;
}
```

Above a cap the call returns `E_LIMIT_EXCEEDED` with `limit: "optimizerCandidates"` or
`"optimizerWork"` and the full `CapDiagnostics`; it never samples (F29).

### 3.7 Graph (R6)

```ts
interface GraphNode { id: Id; type: "parameter" | "state" | "derived"; label: string; unit: string }
interface GraphEdge { from: Id; to: Id; kind: "current" | "previous" }
interface DependencyGraph { nodes: readonly GraphNode[]; edges: readonly GraphEdge[] } // both sorted
```

Edges are exactly the `ref` and `prev` occurrences in the AST, deduplicated (MS §10 P12). Which
nodes the UI shows by default (F section 4: hide parameters on large models) is a UI choice.

## 4. Public API (`src/core/index.ts`)

Types only; no bodies. Every function is synchronous and pure.

```ts
// errors.ts
export type ErrorCode = /* union of E_* codes, section 6 */;
export type WarningCode = "W_BOUND_VIOLATION" | "W_LARGE_MAGNITUDE" | "W_UNUSED_VARIABLE";
export interface CoreError { code: ErrorCode; details: Readonly<Record<string, unknown>> }
export interface Diagnostic { code: WarningCode; variable: Id; tick?: number; details: Readonly<Record<string, unknown>> }
export type Result<T> = { ok: true; value: T } | { ok: false; error: CoreError };
export declare const ERROR_CODES: Readonly<Record<ErrorCode | WarningCode, { phase: "load" | "scenario" | "run" | "study"; severity: "error" | "warning" }>>;

// limits.ts
export declare const LIMITS: Readonly<{ /* MS §9 constants with F29 overrides */ }>;

// types.ts
export type { Id, Expr, Distribution, VariableBase, ParameterVar, StateVar, DerivedVar,
  Variable, Intervention, Objective, Constraint, Model, Aggregate };

// schema.ts
export declare function parseModel(jsonText: string): Result<ValidatedModel>;   // size limit, JSON.parse, validate
export declare function validateModel(input: unknown): Result<ValidatedModel>;

// interventions.ts
export declare function checkSelection(model: ValidatedModel, selection: Selection): Result<readonly Id[]>;

// simulate.ts, metrics.ts, compare.ts
export declare function simulate(model: ValidatedModel, options?: SimulateOptions): Result<SimulationResult>;
export declare function computeMetric(result: SimulationResult, metric: MetricSpec): number;
export declare function compareScenarios(model: ValidatedModel, selection: Selection): Result<ComparisonResult>;
export declare function nominalParameterValues(model: ValidatedModel): Readonly<Record<Id, number>>;

// graph.ts
export declare function deriveGraph(model: ValidatedModel): DependencyGraph;

// canonical-json.ts, fingerprint.ts
export declare function canonicalJson(value: unknown): string;   // RFC 8785; throws only on non-JSON input
export declare function computeFingerprint(model: Model): string; // "sha256:" + 64 hex

// rng.ts
export declare const RNG_VERSION: "fmix32-chain-v1";

// session.ts
export interface SessionProgress { completed: number; total: number; done: boolean }
export interface StudySession<T> {
  readonly total: number;
  advance(maxUnits: number): SessionProgress;  // units = runs (MC) or candidates (optimiser)
  cancel(): void;
  result(): Result<T>;                          // E_CANCELLED after cancel(); valid only when done
}

// montecarlo.ts
export declare function createMonteCarloStudy(model: ValidatedModel, config: MonteCarloConfig): Result<StudySession<MonteCarloResult>>;
export declare function runMonteCarlo(model: ValidatedModel, config: MonteCarloConfig): Result<MonteCarloResult>;

// optimize.ts
export declare function createOptimization(model: ValidatedModel, config: OptimizationConfig): Result<StudySession<OptimizationResult>>;
export declare function optimize(model: ValidatedModel, config: OptimizationConfig): Result<OptimizationResult>;

// sensitivity.ts (P1, R13; exported only once implemented)
export declare function runSensitivity(model: ValidatedModel, config: SensitivityConfig): Result<SensitivityResult>;

export type { ValidatedModel, Selection, MetricSpec, BreachThreshold, SimulateOptions, ScenarioConfig,
  SimulationResult, ComparisonResult, GraphNode, GraphEdge, DependencyGraph, MonteCarloConfig,
  QuantileSummary, MetricSummary, BreachEstimate, ScenarioStudy, MonteCarloResult,
  OptimizationConfig, RejectionReason, CandidateRecord, ParetoPoint, CapDiagnostics,
  OptimizationResult };
```

`runMonteCarlo` and `optimize` are `create…` followed by `advance(Infinity)`; both paths must give
deep-equal results (property 1). Low-level primitives (`drawU32`, `quantileType7`, `wilson95`,
`evaluate`) are imported by tests from their modules and are not part of the public surface.

## 5. Algorithms (by reference)

| Concern | Rule | Source |
|---|---|---|
| Tick loop | t = 1..H; parameters first (override if in window, else base value); then every state and derived variable in Kahn order; `ref` reads the current tick (end-of-tick for states); `prev` reads t − 1, `initial` at t = 1 | F2, MS §1.1 |
| Evaluation order | Kahn over current edges only; ready set keyed by id with code-unit comparison (never `localeCompare`); cycle reported by MS §2.2 `findCycle`, smallest id first | F5, MS §2.2 |
| Evaluator | Recursive over a depth-checked AST (≤ 32); `if` lazy; comparisons exact, return 1/0; n-ary `add`/`mul`/`min`/`max` left to right; `div` by ±0 → `E_DIV_ZERO`; `clamp` with lo > hi → `E_CLAMP_RANGE`; finiteness checked after every node → `E_NON_FINITE`; `W_LARGE_MAGNITUDE` once per variable above 1e15 | F6, F7, MS §5.1 |
| Bounds | Parameter base, sampled and override values outside bounds are rejected; computed values outside bounds give `W_BOUND_VIOLATION` (first tick plus count) and the run continues | F7 |
| Interventions | Window `start ≤ t ≤ min(H, start + duration − 1)`; validity at load; overlap on one parameter is checked **per selection** (`E_INTERVENTION_CONFLICT`), not at load; cost never enters the dynamics | F11 to F13 |
| Random streams | `drawU32(seed, run, fnv1a32(id), 0)` per random parameter per run, ST §1.3 verbatim; always drawn, even when overridden (F19); same keys for baseline, scenarios and candidates (F20) | F15, F16, F19, F20 |
| Distributions | Nominal = fixed value, uniform midpoint, triangular mode (F18); inverse CDF from one `u` (ST §3); `min ≥ max` rejected, triangular needs `min ≤ mode ≤ max` | F17, F18 |
| Statistics | Sums left to right in run order; two-pass variance; type 7 quantiles with integer percents (ST §6.2); Wilson with explicit k = 0 and k = n cases | F21, F23 |
| Chunked execution | A session processes units in index order; per-unit values depend only on (seed, run) or candidate index; aggregation happens once, after all units, in index order; so results are independent of chunk size and of cancel/restart | ST §4.1, OPT §2.4 |
| Enumeration | Interventions sorted by id; bitmask order, least significant bit = first id; index 0 = empty set, always evaluated and reported; cost and conflict pre-pass before any simulation; caps checked before any simulation | F25, F26, F29 |
| Scoring and rejection | Fixed check order (OPT §5.1): over budget, conflict, simulation error (any `E_*` or `W_BOUND_VIOLATION` in any run), non-finite metric, metric bound; first failure is the one reason; other warnings never reject; one failed run rejects the candidate; bounds judged on the mean | F26, F27 |
| Tie-break | `round(J / 1e-6)` (negated for maximise), then lower cost, then fewer interventions, then the sorted id list by code units, shorter prefix first; `E_OBJECTIVE_SCALE` if the key is not a safe integer | F28, OPT §3 |
| Pareto | Sort by (cost, total order), sweep keeping strictly better scores; equivalents listed | F30, OPT §4.2 |
| Runner-up | Under uncertainty, paired per-run difference winner − runner-up, mean and SE | F30, OPT §6.4 |

Performance note: the reference evaluator is a recursive interpreter. A later optimisation may
pre-compile the AST into nested closures (still no `eval` or `Function`), only if the benchmark and
property suites pass unchanged.

## 6. Error-code registry (R11)

One module, `errors.ts`, owns every code (F9). Convention: `E_UPPER_SNAKE` aborts the operation;
`W_UPPER_SNAKE` never aborts. Codes are stable identifiers; payloads are structured data; there is
no prose in the core (messages come from the UI or CLI catalogue keyed `error.<CODE>`).

| Group | Codes | Source |
|---|---|---|
| Load | `E_SCHEMA`, `E_SCHEMA_VERSION`, `E_DUPLICATE_ID`, `E_INVALID_ID`, `E_UNKNOWN_REF`, `E_PREV_NOT_STATE`, `E_CYCLE`, `E_INVALID_BOUNDS`, `E_INVALID_DISTRIBUTION`, `E_NON_FINITE_INPUT`, `E_PARAM_OUT_OF_BOUNDS`, `E_LIMIT_EXCEEDED`, `E_INTERVENTION_TARGET`, `E_INTERVENTION_WINDOW`, `E_INTERVENTION_OUT_OF_BOUNDS`, `E_INVALID_COST`, `E_STREAM_COLLISION` | MS §5.2, ST §1.4 |
| Scenario (selection) | `E_INTERVENTION_CONFLICT` (moved from load to selection by F13), `E_UNKNOWN_INTERVENTION` | MS §5.2, F13; new |
| Run | `E_DIV_ZERO`, `E_CLAMP_RANGE`, `E_NON_FINITE`, `E_CANCELLED` | MS §5.2 |
| Study (statistics) | `E_INVALID_SEED`, `E_INVALID_RUNS`, `E_NO_VALID_RUNS` | audit M9; new |
| Study (optimiser) | `E_UNKNOWN_OBJECTIVE`, `E_INVALID_BUDGET`, `E_OBJECTIVE_SCALE`; caps reuse `E_LIMIT_EXCEEDED` with `limit: "optimizerCandidates" \| "optimizerWork"` | audit M9; new |
| Warnings | `W_BOUND_VIOLATION`, `W_LARGE_MAGNITUDE`, `W_UNUSED_VARIABLE` | MS §5.2 |

Payloads follow MS §5.2. Additions: `E_CANCELLED` carries `completedRuns` (Monte Carlo) or
`completedCandidates` (optimiser); `E_NO_VALID_RUNS` carries per-scenario `byCode` counts. A
registry test asserts that every code the core can emit is in `ERROR_CODES` and vice versa.

## 7. Error-handling strategy

**Decision: the public API returns a typed `Result<T>`; it does not throw for any model, input or
run failure.** Reasons: Monte Carlo and the optimiser must collect per-run failures without
`try/catch` in hot loops; the UI and CLI map `error.code` to a message and an exit code the same
way; Result values cross a Web Worker boundary as plain data, while class instances do not.

Inside the core, the evaluator may throw a private `CoreFailure` (carrying a `CoreError`) to unwind
deep recursion; `simulate.ts` catches it at its boundary and returns `{ ok: false }`. Nothing else
may throw except a genuine programming error (an `assertNever`), which is a bug, not a result.

## 8. Fingerprint

`fingerprint = "sha256:" + hex(SHA-256(UTF-8(JCS(modelForHash))))` with `variables` and
`interventions` sorted by id and labels included (F10, MS §7.3). The model is hashed as authored:
defaults are not filled in, so an explicit `start: 1` and an omitted `start` give different
fingerprints. Lone surrogate code points are rejected at load (`E_SCHEMA`), since RFC 8785 requires
valid Unicode.

**Recommendation: a synchronous, pure-TypeScript SHA-256 in `sha256.ts`, not WebCrypto.**

| | Pure TS (recommended) | WebCrypto `crypto.subtle.digest` |
|---|---|---|
| API shape | synchronous; `validateModel` stays synchronous | async; would force every call that returns a fingerprint to be async |
| Node tests | runs as is | needs `globalThis.crypto` (present in Node 22+, but a second code path from `node:crypto`) |
| Core rules | no `crypto` import under `src/core` (ST §1.6 source scan) | violates that scan |
| Risk | must be proven correct | proven |

The risk is handled by tests: the FIPS 180-4 examples ("abc", the empty string, the 448-bit
message), a fast-check property comparing `sha256.ts` with `node:crypto` on random byte strings,
and the benchmark A fingerprint vector computed independently with `node:crypto` and committed as
a literal (closes F section 7 question 3 and MS AC7.4). This departs from MS §7.3's suggestion to
use `crypto.subtle`; F10 does not mandate an implementation.

## 9. Testing strategy

Tests live in `tests/core/`, one file per module, mirroring `src/core/`:

```
tests/core/
  fixtures/            benchmark models in the normative schema, transcribed from the cited
                       sections; expected values copied from VERIFICATION_BENCHMARKS.md with the
                       hand arithmetic in comments; never generated by running the engine
  errors.test.ts  schema.test.ts  expr.test.ts  order.test.ts  interventions.test.ts
  simulate.test.ts  metrics.test.ts  compare.test.ts  graph.test.ts  canonical-json.test.ts
  sha256.test.ts  fingerprint.test.ts  rng.test.ts  distributions.test.ts  stats.test.ts
  montecarlo.test.ts  enumerate.test.ts  rank.test.ts  optimize.test.ts  sensitivity.test.ts (P1)
  properties/          fast-check suites: determinism, order independence, conservation,
                       identity intervention, sampler support, stream independence, quantile
                       order, optimiser vs brute force, budget monotonicity, frontier
  hygiene.test.ts      source scan of src/core: no eval, Function, Math.random, Date, performance,
                       crypto, node:, DOM, React, and no domain vocabulary (section 10)
```

- **Example-based tests** for every benchmark id: A1 to A6, B, C, CB, D, CY (deterministic);
  S1 to S11 plus every remaining ST §1.5 vector (random streams and statistics); BM-A to BM-D
  (optimiser). `tasks.md` maps each id to a task.
- **Property tests** (fast-check, fixed seed for reproducible CI): at least the 10 properties of
  VERIFICATION_BENCHMARKS §5, drawing further cases from MS §10, ST §10 and OPT §9.
- **Tolerances (F32):** integer benchmarks use `toBe` (exact); floating-point identities use
  `|a − b| ≤ 1e-9 × max(1, Σ|inputs|)` through one shared helper. `toBeCloseTo` is not used.
- Domain models (ecommerce, clinic) are not core tests: their JSON lives in `src/examples/` (Claude
  Code, milestone C1) and is tested there once converted to the normative schema.

## 10. Domain-agnostic core (R12)

No domain mathematics, constants, variable names or strings are hard-coded in `src/core`. The core
knows variables, expressions, interventions, objectives and constraints; it does not know
"backlog", "demand", "patient", "stock", "advertising" or any other domain word. Queue-shaped ids
appear only in test fixtures. The hygiene test scans `src/core` code (not comments) for a curated
list of domain terms taken from the two domain models.

## 11. Performance and workload limits

| Limit | Value | Status |
|---|---|---|
| Variables / horizon / AST nodes per expression / depth / total nodes / interventions | 200 / 1000 / 256 / 32 / 10,000 / 32 | MS §9 |
| Optimiser candidates | 4096 (12 on/off interventions) | F29 (supersedes MS §9's 1024) |
| Optimiser work | evaluated candidates × runs × horizon × total AST nodes ≤ 5×10^7 | F29; **unmeasured assumption**, to be timed on the real engine in C2 |
| Monte Carlo work (limit name `monteCarloWork`, refusal `E_LIMIT_EXCEEDED`) | scenarios × runs × horizon × total AST nodes ≤ 5×10^7 | MS §9 (stricter: MS counts one batch); **unmeasured assumption** |
| Monte Carlo runs | 100..1000 (study and optimiser uncertainty mode); N = 10 worked examples are tested through stats functions directly | S1-e |
| Model JSON | 1 MB, checked by `parseModel` before `JSON.parse` | MS §9 |
| Literal magnitude | ≤ 1e15 | MS §9 |

Kiro's K1 timing budgets are kept as **targets, not measured facts**: validation under 100 ms and
a 100-tick, 50-variable simulation under 500 ms, a 100-run study under 5 s, 1000 candidates under
10 s, oversized input rejected within 1 s. None has been measured; C2 records real timings in
`docs/DECISIONS.md`.

## 12. Open items carried from the foundation

Work cap calibration (F §7.1); cross-browser bit identity (F §7.2, expected, not verified); the
fingerprint vector (published by task 7); the failed-run share that marks a study unreliable
(F §7.4; P0 reports counts only and adds no warning code); sensitivity on random parameters
(F §7.5, P1).

## 13. As built: differences from this design (4 Dec 2026, completion milestone)

Recorded by Claude Code after finishing the core. Where this section differs from an earlier
section, this section describes the code.

| Topic | As built | Why |
|---|---|---|
| Validation modules | `input-scan.ts`, `structure.ts`, `semantic.ts`, `semantic-expr.ts`, `semantic-interventions.ts`, `schema.ts` instead of one `schema.ts` | File-size rule; one responsibility each |
| Extra modules | `text.ts` (safe tables, UTF-8 length, code-unit compare), `sampling.ts` (per-run parameter draws shared by study and optimiser), `montecarlo-config.ts`, `optimize-eval.ts` | Same; one sampler means common random numbers cannot drift between features |
| `SimulationResult` | adds `boundsViolated` and `totalBoundViolations`; `W_BOUND_VIOLATION` appears once per variable with `details {value, bound, count}` | MS section 5.2 asks for first occurrence plus a count |
| `series` key order | declaration order, not sorted by id | The interface uses the first key as its default variable |
| Error details | `E_SCHEMA` carries `{path, reason}`; paths use ids, e.g. `/variables/<id>/expr/args/0` | Stable, structured, no prose |
| Unknown properties | rejected (`E_SCHEMA`, `reason: "unrecognized_keys"`) | A misspelt field must not be silently ignored |
| Public exports | adds `compareObjective`, `nominalParameterValues`, `canonicalJson`, `computeFingerprint`, `RunnerUp`; `ok`, `err`, `CoreFailure`, `topologicalOrder`, `extractEdges` are internal | Smallest surface the interface needs |
| `MonteCarloConfig` | `scenarios` and `metrics` optional (baseline only; the model's objectives) | Sensible defaults; the baseline is always scenario 0 with id `baseline` |
| Metric overflow | a run whose metric is not finite counts as a failed run (`E_NON_FINITE`) | Never report NaN statistics |
| Optimiser budget | `budgetCents` wins; else the smallest `budget` constraint; with none the budget is unlimited and reported as `Number.MAX_SAFE_INTEGER` | Director's ruling, 4 Dec 2026 |
| Optimiser runner-up | winner and runner-up are re-simulated at the end (two extra candidates of work, counted in `workUnits` and the cap); interval uses 1.96 as OPT section 6.4 writes it | Avoids holding every candidate's runs in memory |
| Rejected `bound_violated` rows | keep `objective` and `boundValues`; only feasible rows have `scoreKey` | BM-D shows J for those rows |
| Cancelled optimisation | `E_CANCELLED` details carry `candidates` (rows so far, `not_evaluated` marked), no winner | R10.15; section 4 said only `E_CANCELLED` |
| Study limits | at most 32 metrics and 32 thresholds | They are outside the work formula |
| Model limits | at most 32 objectives and 32 constraints, refused at load | Default metrics are the objectives; metric bounds run for every candidate run (release review N9) |
| Work formula | units x runs x horizon x **work per tick**, where work per tick = max(expression nodes, variables, 8); sections 3.6 and 11 and R10 say "AST nodes" | A parameter-only model scored zero and escaped the cap (release review N10); measurements in `docs/ENGINE_HANDOVER.md` |
| Simulated runs | at most 200,000 per study or search ((scenarios + baseline) x runs; simulated candidates x runs), `E_LIMIT_EXCEEDED` with `limit: "simulatedRuns"` | Per-run cost and memory are outside the per-tick formula; a full 12-intervention search under uncertainty (4,096 x 100 runs) is therefore refused |
| Paired difference | `pairedDifferenceUnavailable: "noJointlyValidRuns"` when nothing can be paired; `flaggedRuns.share` added | Explicit, never silently absent; R9.9 |
| Unsafe text | directional embedding, override and isolate controls and C1 controls refused in model text | Display-order spoofing; ordinary right-to-left text unaffected |
| Session before completion | `result()` returns `E_CANCELLED` with `reason: "notFinished"` | One code for "no result yet" |

**Timing (section 11), measured once, not a benchmark suite:** development laptop (i7-10750H,
Node 26), synthetic fixtures stretched to horizon 1000, 1000 runs, baseline only: 6.4 to 10.5 s
per 5x10^7 work units. The targets in section 11 assumed 1 to 3 s. The cap is kept provisionally (director's ruling, 4 Dec 2026), subject to browser
responsiveness and cancellation tests.
