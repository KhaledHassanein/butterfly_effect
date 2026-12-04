/**
 * Engine contract: the TYPES of the computational core's public API.
 *
 * What: a types-only transcription of `.kiro/specs/computational-core/design.md`
 * sections 3 (data models) and 4 (public API). There is no logic in this file.
 *
 * Why: the core (`src/core`, owned by Kiro) is being built in parallel and is
 * not part of this branch yet. The studio is written against these types so
 * that the day the core lands, the UI binds to it without a rewrite.
 *
 * TEMPORARY MIRROR. At integration this file becomes re-exports from
 * `src/core/index.ts`, so the compiler catches any drift between the design
 * document and the real engine (see docs/product/ARCHITECTURE.md).
 */

/** Stable variable or intervention id. Pattern: ^[a-z][a-z0-9_]{0,63}$ */
export type Id = string

/** Safe expression tree node (the model language). `op`-tagged, no strings to parse. */
export type Expr =
  | { readonly op: 'lit'; readonly value: number }
  | { readonly op: 'ref'; readonly id: Id }
  | { readonly op: 'prev'; readonly id: Id }
  | { readonly op: 'time' }
  | { readonly op: 'add' | 'mul' | 'min' | 'max'; readonly args: readonly Expr[] }
  | { readonly op: 'sub' | 'div'; readonly args: readonly [Expr, Expr] }
  | { readonly op: 'clamp'; readonly args: readonly [Expr, Expr, Expr] } // (lo, x, hi)
  | { readonly op: 'lt' | 'le' | 'gt' | 'ge' | 'eq' | 'ne'; readonly args: readonly [Expr, Expr] }
  | { readonly op: 'if'; readonly args: readonly [Expr, Expr, Expr] } // (cond, then, else)

/** How an uncertain parameter is described by the modeller. */
export type Distribution =
  | { readonly kind: 'fixed'; readonly value: number }
  | { readonly kind: 'uniform'; readonly min: number; readonly max: number }
  | { readonly kind: 'triangular'; readonly min: number; readonly mode: number; readonly max: number }

/** Where a number in the model comes from. */
export type SourceKind = 'assumption' | 'data' | 'literature' | 'expert'

/** Fields shared by every variable. */
export interface VariableBase {
  readonly id: Id
  readonly label: string
  readonly unit: string
  readonly description?: string
  readonly source: { readonly kind: SourceKind; readonly note: string }
  readonly bounds?: { readonly min?: number; readonly max?: number }
}

/** Exogenous input; may be uncertain; has no expression. */
export interface ParameterVar extends VariableBase {
  readonly type: 'parameter'
  readonly distribution: Distribution
}

/** A level carried from tick to tick; `expr` gives its end-of-tick value. */
export interface StateVar extends VariableBase {
  readonly type: 'state'
  readonly initial: number
  readonly expr: Expr
}

/** A flow or auxiliary computed within a tick. */
export interface DerivedVar extends VariableBase {
  readonly type: 'derived'
  readonly expr: Expr
}

export type Variable = ParameterVar | StateVar | DerivedVar
export type VariableType = Variable['type']

/** On/off override of one parameter over a tick window. */
export interface Intervention {
  readonly id: Id
  readonly label: string
  readonly target: Id
  readonly value: number
  readonly start?: number
  readonly duration?: number
  readonly costCents: number
}

export type Aggregate = 'final' | 'sum' | 'max' | 'mean'

export interface Objective {
  readonly id: Id
  readonly variable: Id
  readonly aggregate: Aggregate
  readonly direction: 'minimize' | 'maximize'
}

export type Constraint =
  | { readonly kind: 'budget'; readonly maxCents: number }
  | {
      readonly kind: 'metricBound'
      readonly variable: Id
      readonly aggregate: Aggregate
      readonly max?: number
      readonly min?: number
    }

export type TimeUnit = 'second' | 'minute' | 'hour' | 'day' | 'week' | 'month' | 'tick'

/** Top-level model document (normative schema, MS section 11). */
export interface Model {
  readonly schemaVersion: '1.0'
  readonly id: Id
  readonly name: string
  readonly timeStep: { readonly value: number; readonly unit: TimeUnit }
  readonly horizon: number
  readonly variables: readonly Variable[]
  readonly interventions: readonly Intervention[]
  readonly objectives: readonly Objective[]
  readonly constraints: readonly Constraint[]
}

// ---------------------------------------------------------------- errors

export type ErrorCode =
  | 'E_SCHEMA'
  | 'E_SCHEMA_VERSION'
  | 'E_DUPLICATE_ID'
  | 'E_INVALID_ID'
  | 'E_UNKNOWN_REF'
  | 'E_PREV_NOT_STATE'
  | 'E_CYCLE'
  | 'E_INVALID_BOUNDS'
  | 'E_INVALID_DISTRIBUTION'
  | 'E_NON_FINITE_INPUT'
  | 'E_PARAM_OUT_OF_BOUNDS'
  | 'E_LIMIT_EXCEEDED'
  | 'E_INTERVENTION_TARGET'
  | 'E_INTERVENTION_WINDOW'
  | 'E_INTERVENTION_OUT_OF_BOUNDS'
  | 'E_INVALID_COST'
  | 'E_STREAM_COLLISION'
  | 'E_INTERVENTION_CONFLICT'
  | 'E_UNKNOWN_INTERVENTION'
  | 'E_DIV_ZERO'
  | 'E_CLAMP_RANGE'
  | 'E_NON_FINITE'
  | 'E_CANCELLED'
  | 'E_INVALID_SEED'
  | 'E_INVALID_RUNS'
  | 'E_NO_VALID_RUNS'
  | 'E_UNKNOWN_OBJECTIVE'
  | 'E_INVALID_BUDGET'
  | 'E_OBJECTIVE_SCALE'

export type WarningCode = 'W_BOUND_VIOLATION' | 'W_LARGE_MAGNITUDE' | 'W_UNUSED_VARIABLE'

/** A failure that aborted an operation. `details` is structured data, never prose. */
export interface CoreError {
  readonly code: ErrorCode
  readonly details: Readonly<Record<string, unknown>>
}

/** A warning that never aborts. */
export interface Diagnostic {
  readonly code: WarningCode
  readonly variable: Id
  readonly tick?: number
  readonly details: Readonly<Record<string, unknown>>
}

/** Every engine call returns this; the public API does not throw. */
export type Result<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: CoreError }

// ------------------------------------------------------- validated model

/** Opaque, deep-frozen result of validation. Every other engine call takes this. */
export interface ValidatedModel {
  readonly model: Readonly<Model>
  readonly fingerprint: string
  readonly order: readonly Id[]
  readonly parameterIds: readonly Id[]
  readonly stateIds: readonly Id[]
  readonly interventionIds: readonly Id[]
  readonly streamIds: Readonly<Record<Id, number>>
  readonly totalAstNodes: number
  readonly diagnostics: readonly Diagnostic[]
  readonly __brand: 'ValidatedModel'
}

// ------------------------------------------------------------ run inputs

/** Intervention ids; order irrelevant. */
export type Selection = readonly Id[]

export interface MetricSpec {
  readonly variable: Id
  readonly aggregate: Aggregate
}

/** A user-defined question for a study ("how often does X exceed Y?"). Never part of the model. */
export interface BreachThreshold {
  readonly id: Id
  readonly variable: Id
  readonly aggregate: Aggregate
  readonly op: 'gt' | 'ge' | 'lt' | 'le'
  readonly value: number
}

export interface SimulateOptions {
  readonly selection?: Selection
  readonly parameterValues?: Readonly<Record<Id, number>>
}

// ------------------------------------------- simulation and comparison

export interface ScenarioConfig {
  readonly selection: readonly Id[]
  readonly parameterValues: Readonly<Record<Id, number>>
  readonly seed?: number
  readonly runIndex?: number
}

export interface SimulationResult {
  readonly modelFingerprint: string
  readonly scenario: ScenarioConfig
  /** [1..H] */
  readonly ticks: readonly number[]
  /** States only, t = 0. */
  readonly initial: Readonly<Record<Id, number>>
  /** Every variable, length H, index i is tick i + 1. */
  readonly series: Readonly<Record<Id, readonly number[]>>
  readonly diagnostics: readonly Diagnostic[]
}

export interface ObjectiveComparison {
  readonly objectiveId: Id
  readonly baseline: number
  readonly scenario: number
  readonly difference: number
}

export interface ComparisonResult {
  readonly modelFingerprint: string
  readonly baseline: SimulationResult
  readonly scenario: SimulationResult
  /** scenario minus baseline, per tick. */
  readonly delta: Readonly<Record<Id, readonly number[]>>
  readonly objectives: readonly ObjectiveComparison[]
}

// ----------------------------------------------------------- Monte Carlo

export interface MonteCarloConfig {
  readonly seed: number
  readonly runs: number
  readonly scenarios: readonly { readonly id: Id; readonly selection: Selection }[]
  readonly metrics: readonly MetricSpec[]
  readonly thresholds?: readonly BreachThreshold[]
}

export interface QuantileSummary {
  readonly p05: number
  readonly p50: number
  readonly p95: number
}

export interface MetricSummary {
  readonly metric: MetricSpec
  readonly validRuns: number
  readonly mean: number
  readonly sd: number | null
  readonly se: number | null
  readonly min: number
  readonly max: number
  readonly quantiles: QuantileSummary
  readonly pairedDifference?: { readonly mean: number; readonly se: number | null; readonly pairedRuns: number }
}

export interface BreachEstimate {
  readonly thresholdId: Id
  readonly breaches: number
  readonly validRuns: number
  readonly probability: number
  readonly wilson95: { readonly lower: number; readonly upper: number }
}

export interface ScenarioStudy {
  readonly scenarioId: Id
  readonly selection: readonly Id[]
  readonly requestedRuns: number
  readonly validRuns: number
  readonly failedRuns: {
    readonly total: number
    readonly byCode: Readonly<Partial<Record<ErrorCode, number>>>
    readonly firstFailures: readonly { readonly run: number; readonly code: ErrorCode }[]
  }
  readonly flaggedRuns: { readonly total: number; readonly runs: readonly number[] }
  readonly metrics: readonly MetricSummary[]
  readonly breaches: readonly BreachEstimate[]
}

export type RngVersion = 'fmix32-chain-v1'

export interface MonteCarloResult {
  readonly modelFingerprint: string
  readonly rngVersion: RngVersion
  readonly seed: number
  readonly runs: number
  /** Baseline first, then by scenario id. */
  readonly scenarios: readonly ScenarioStudy[]
}

// ---------------------------------------------------------- optimisation

export interface OptimizationConfig {
  readonly objectiveId: Id
  readonly budgetCents?: number
  readonly candidateIds?: readonly Id[]
  readonly uncertainty?: { readonly seed: number; readonly runs: number }
}

export type RejectionReason =
  | 'over_budget'
  | 'conflicting_override'
  | 'simulation_error'
  | 'non_finite_metric'
  | 'bound_violated'

export interface CandidateRecord {
  readonly index: number
  readonly interventionIds: readonly Id[]
  readonly costCents: number
  readonly status: 'feasible' | 'rejected' | 'not_evaluated'
  readonly reason?: RejectionReason
  readonly reasonDetail?: Readonly<Record<string, string | number>>
  readonly objective?: number
  readonly scoreKey?: number
  readonly spread?: QuantileSummary
  readonly boundValues?: Readonly<Record<string, number>>
}

export interface ParetoPoint {
  readonly index: number
  readonly costCents: number
  readonly objective: number
  readonly equivalents: readonly number[]
}

export interface CapDiagnostics {
  readonly interventionCount: number
  readonly candidateCount: number
  readonly candidateCap: number
  readonly evaluatedCount: number
  readonly workUnits: number
  readonly workCap: number
  readonly workCapMeasured: boolean
}

export interface RunnerUp {
  readonly index: number
  readonly meanDifference: number
  readonly sdDifference: number | null
  readonly standardError: number | null
  readonly interval95: { readonly lower: number; readonly upper: number } | null
  readonly distinguishable: boolean
}

export interface OptimizationResult {
  readonly modelFingerprint: string
  readonly objectiveId: Id
  readonly direction: 'minimize' | 'maximize'
  readonly budgetCents: number
  readonly mode: 'deterministic' | 'monteCarlo'
  readonly seed?: number
  readonly runs?: number
  readonly rngVersion?: RngVersion
  /** All candidates in index order; candidates[0] is "do nothing". */
  readonly candidates: readonly CandidateRecord[]
  /** Feasible candidate indices, best first. */
  readonly ranking: readonly number[]
  readonly selected: CandidateRecord | null
  readonly rejectedCounts: Readonly<Partial<Record<RejectionReason, number>>>
  readonly frontier: readonly ParetoPoint[]
  readonly runnerUp?: RunnerUp
  readonly caps: CapDiagnostics
}

// ----------------------------------------------------------------- graph

export interface GraphNode {
  readonly id: Id
  readonly type: VariableType
  readonly label: string
  readonly unit: string
}

/** `current`: same-tick reference. `previous`: reads last tick's value (feedback through time). */
export interface GraphEdge {
  readonly from: Id
  readonly to: Id
  readonly kind: 'current' | 'previous'
}

export interface DependencyGraph {
  readonly nodes: readonly GraphNode[]
  readonly edges: readonly GraphEdge[]
}

// -------------------------------------------------------------- sessions

export interface SessionProgress {
  readonly completed: number
  readonly total: number
  readonly done: boolean
}

/** A long computation the caller advances in chunks; the caller owns yielding and cancellation. */
export interface StudySession<T> {
  readonly total: number
  advance(maxUnits: number): SessionProgress
  cancel(): void
  result(): Result<T>
}

// ------------------------------------------------------------ public API

/**
 * Every function the design document exports from `src/core/index.ts`
 * (section 4). All synchronous and pure. Sensitivity (P1) is left out until
 * the core defines its types.
 */
export interface EngineApi {
  parseModel(jsonText: string): Result<ValidatedModel>
  validateModel(input: unknown): Result<ValidatedModel>
  checkSelection(model: ValidatedModel, selection: Selection): Result<readonly Id[]>
  simulate(model: ValidatedModel, options?: SimulateOptions): Result<SimulationResult>
  computeMetric(result: SimulationResult, metric: MetricSpec): number
  compareScenarios(model: ValidatedModel, selection: Selection): Result<ComparisonResult>
  nominalParameterValues(model: ValidatedModel): Readonly<Record<Id, number>>
  deriveGraph(model: ValidatedModel): DependencyGraph
  createMonteCarloStudy(model: ValidatedModel, config: MonteCarloConfig): Result<StudySession<MonteCarloResult>>
  createOptimization(model: ValidatedModel, config: OptimizationConfig): Result<StudySession<OptimizationResult>>
}
