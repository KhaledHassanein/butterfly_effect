/**
 * Public API of the computational core (design §4). Exports only; no logic.
 *
 * This is the single entry point for the interface, workers and tools. Low-level primitives
 * (`drawU32`, `quantileType7`, `evaluate`, `topologicalOrder`, the `ok`/`err` helpers and the
 * private `CoreFailure`) are deliberately not exported: tests import them from their modules.
 */

// ── Error registry & result type ─────────────────────────────────────────────
export { ERROR_CODES } from "./errors.ts";
export type { ErrorCode, WarningCode, CoreError, Diagnostic, Result } from "./errors.ts";

// ── Engine limits ─────────────────────────────────────────────────────────────
export { LIMITS } from "./limits.ts";

// ── Model types ───────────────────────────────────────────────────────────────
export type {
  Id,
  Expr,
  Distribution,
  VariableBase,
  ParameterVar,
  StateVar,
  DerivedVar,
  Variable,
  Intervention,
  Aggregate,
  Objective,
  Constraint,
  Model,
} from "./types.ts";

// ── Schema validation ─────────────────────────────────────────────────────────
export { validateModel, parseModel } from "./schema.ts";
export type { ValidatedModel } from "./schema.ts";

// ── Selections ────────────────────────────────────────────────────────────────
export { checkSelection } from "./interventions.ts";
export type { Selection } from "./interventions.ts";
export {
  selectionCost,
  metricAbsoluteDiff,
  metricRelativePct,
  interpretChange,
  compareMetric,
  compareObjective,
} from "./selection.ts";
export type { ChangeInterpretation, MetricComparison } from "./selection.ts";

// ── Simulation and metrics ────────────────────────────────────────────────────
export { simulate, nominalParameterValues } from "./simulate.ts";
export type { ScenarioConfig, SimulationResult, SimulateOptions } from "./simulate.ts";
export { computeMetric } from "./metrics.ts";
export type { MetricSpec } from "./metrics.ts";

// ── Scenario comparison ───────────────────────────────────────────────────────
export { compareScenarios } from "./compare.ts";
export type { ComparisonResult } from "./compare.ts";

// ── Study sessions (chunked execution, progress, cancellation) ───────────────
export type { SessionProgress, StudySession } from "./session.ts";

// ── Monte Carlo study ─────────────────────────────────────────────────────────
export { RNG_VERSION } from "./rng.ts";
export { createMonteCarloStudy, runMonteCarlo } from "./montecarlo.ts";
export type {
  QuantileSummary,
  MetricSummary,
  BreachEstimate,
  ScenarioStudy,
  MonteCarloResult,
} from "./montecarlo.ts";
export type { MonteCarloConfig, BreachThreshold } from "./montecarlo-config.ts";

// ── Budget-constrained exhaustive optimiser ─────────────────────────────────
export { createOptimization, optimize } from "./optimize.ts";
export type { OptimizationConfig, OptimizationResult } from "./optimize.ts";
export type { RejectionReason, CandidateRecord, CapDiagnostics } from "./enumerate.ts";
export type { ParetoPoint } from "./rank.ts";
export type { RunnerUp } from "./optimize-eval.ts";

// ── Dependency graph ──────────────────────────────────────────────────────────
export { deriveGraph } from "./graph.ts";
export type { GraphNode, GraphEdge, DependencyGraph } from "./graph.ts";

// ── Model fingerprint ─────────────────────────────────────────────────────────
export { computeFingerprint } from "./fingerprint.ts";
export { canonicalJson } from "./canonical-json.ts";
