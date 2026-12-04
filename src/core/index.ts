/**
 * Phase 1 public API (Tasks 1–7, CP1).
 *
 * This is the single entry point for consumers of the deterministic engine.
 * Monte Carlo (Task 8, Phase 2) will add RNG_VERSION and sampling exports here.
 */

// ── Error registry & result type ─────────────────────────────────────────────
export {
  ERROR_CODES,
  CoreFailure,
  ok,
  err,
} from "./errors.ts";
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

// ── Simulation ────────────────────────────────────────────────────────────────
export { simulate, nominalParameterValues } from "./simulate.ts";
export type { ScenarioConfig, SimulationResult, SimulateOptions } from "./simulate.ts";

// ── Scenario comparison ───────────────────────────────────────────────────────
export { compareScenarios } from "./compare.ts";
export type { ComparisonResult } from "./compare.ts";

// ── Dependency graph ──────────────────────────────────────────────────────────
export { deriveGraph } from "./graph.ts";
export type { GraphNode, GraphEdge, DependencyGraph } from "./graph.ts";

// ── Model fingerprint ─────────────────────────────────────────────────────────
export { computeFingerprint } from "./fingerprint.ts";
export { canonicalJson } from "./canonical-json.ts";

// ── Topological order (exposed for tooling / debugging) ───────────────────────
export { topologicalOrder, extractEdges } from "./order.ts";
export type { EdgeKind, DependencyEdge } from "./order.ts";
