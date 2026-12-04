/**
 * Named workload and input limits.
 *
 * Defined in MS §9, with candidates cap 4096 per F29.
 */

export const LIMITS = {
  VARIABLES: 200,
  HORIZON_MIN: 1,
  HORIZON_MAX: 1000,
  AST_NODES_PER_EXPR: 256,
  AST_DEPTH: 32,
  TOTAL_AST_NODES: 10_000,
  INTERVENTIONS: 32,
  OPTIMIZER_CANDIDATES: 4096, // F29: 12 on/off interventions
  MONTE_CARLO_RUNS_MIN: 100,
  MONTE_CARLO_RUNS_MAX: 1000,
  WORK_BUDGET: 50_000_000, // runs × H × totalNodes ≤ 5e7 (unmeasured assumption, to be timed)
  MODEL_JSON_BYTES: 1_000_000,
  ID_MAX_LENGTH: 64,
  LITERAL_MAX_MAGNITUDE: 1e15,
} as const;
