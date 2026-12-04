/**
 * Engine contract: the types the studio shares with the computational core.
 *
 * What: everything the core already publishes (`src/core/index.ts`) is
 * RE-EXPORTED from it here, so the compiler catches any drift between the
 * studio and the real engine. The parts of the design contract the core has
 * not published yet (Monte Carlo, optimisation, sessions; design.md sections
 * 3.5, 3.6 and 4) remain a types-only transcription, clearly marked below, and
 * become re-exports as each lands.
 *
 * Why: views and state import engine types from this one file, so the day a
 * core module is published only this file changes. There is no logic here.
 */
import type {
  ComparisonResult,
  ErrorCode,
  Model,
  Result,
  SimulationResult,
  ValidatedModel,
  Variable,
  VariableBase,
} from '../../core/index.ts'
import type { compareScenarios, deriveGraph, nominalParameterValues, parseModel, simulate, validateModel } from '../../core/index.ts'

// ------------------------------------------ published by the core (re-exports)

export type {
  Aggregate,
  ComparisonResult,
  Constraint,
  CoreError,
  DependencyGraph,
  DerivedVar,
  Diagnostic,
  Distribution,
  ErrorCode,
  Expr,
  GraphEdge,
  GraphNode,
  Id,
  Intervention,
  Model,
  Objective,
  ParameterVar,
  Result,
  ScenarioConfig,
  SimulateOptions,
  SimulationResult,
  StateVar,
  ValidatedModel,
  Variable,
  VariableBase,
  WarningCode,
} from '../../core/index.ts'

/** Names derived from the core's types, for readability in the views. */
export type VariableType = Variable['type']
export type SourceKind = VariableBase['source']['kind']
export type TimeUnit = Model['timeStep']['unit']
export type ObjectiveComparison = ComparisonResult['objectives'][number]

type Id = string
type Aggregate = 'final' | 'sum' | 'max' | 'mean'

// ------------------ NOT YET PUBLISHED by the core: transcribed from design.md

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
 * The engine functions the studio can call. Published ones take their exact
 * type from the core; the rest follow design.md section 4 until the core
 * publishes them.
 */
export interface EngineApi {
  parseModel: typeof parseModel
  validateModel: typeof validateModel
  simulate: typeof simulate
  compareScenarios: typeof compareScenarios
  nominalParameterValues: typeof nominalParameterValues
  deriveGraph: typeof deriveGraph
  // Not yet published by the core:
  checkSelection(model: ValidatedModel, selection: Selection): Result<readonly Id[]>
  computeMetric(result: SimulationResult, metric: MetricSpec): number
  createMonteCarloStudy(model: ValidatedModel, config: MonteCarloConfig): Result<StudySession<MonteCarloResult>>
  createOptimization(model: ValidatedModel, config: OptimizationConfig): Result<StudySession<OptimizationResult>>
}
