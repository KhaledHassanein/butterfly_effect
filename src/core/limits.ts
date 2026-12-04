/**
 * Named workload and input limits.
 *
 * Defined in MS §9, with the candidate cap of 4096 from F29. The input-safety limits at the end
 * (nesting, value count, text length, selection length) are not in MS §9: they were added in the
 * core-completion milestone so that hostile or malformed input is refused with a coded error
 * instead of overflowing the stack or flooding the screen (release checklist F4 and F6).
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
  OPTIMIZER_INTERVENTIONS: 12, // S1-g: at most 12 enumerated in one call (2^12 = 4096)
  MONTE_CARLO_RUNS_MIN: 100,
  MONTE_CARLO_RUNS_MAX: 1000,
  WORK_BUDGET: 50_000_000, // units × runs × H × work per tick ≤ 5e7 (provisional; see workload.ts)
  // Smallest work-per-tick figure any model is charged. A tick has a fixed cost (tables, the
  // evaluation context) and every run aggregates up to 64 tracked quantities over the horizon,
  // whatever the model's size: a one-parameter model measured about 200 ns per tick alone and
  // about 430 ns with 32 metrics and 32 thresholds, against roughly 100 ns per unit for ordinary
  // models. 8 units covers that with margin.
  WORK_PER_TICK_MIN: 8,
  // Simulated runs in one study or search: (scenarios + baseline) x runs, or simulated candidates
  // x runs. Each run has a cost the per-tick estimate cannot see (sampling its inputs, aggregating
  // up to 64 tracked quantities: about 14 microseconds measured), and a study reserves 8 bytes per
  // run per tracked quantity. Without this limit 1,025 scenarios x 1,000 runs of a two-variable
  // model stayed under the work budget and ran 26 s while reserving about 0.5 GB. 200,000 bounds
  // the unseen cost near 3 s and the memory near 100 MB, and still allows 1,025 scenarios at 100
  // runs or 200 scenarios at 1,000.
  SIMULATED_RUNS: 200_000,
  MODEL_JSON_BYTES: 1_000_000, // UTF-8 bytes, not characters
  ID_MAX_LENGTH: 64,
  LITERAL_MAX_MAGNITUDE: 1e15,
  // A depth-32 expression sits about 70 levels deep in the JSON; 100 leaves headroom while
  // staying far below the depth at which a recursive walk can exhaust the stack.
  INPUT_NESTING: 100,
  INPUT_VALUES: 1_000_000,
  LABEL_MAX_LENGTH: 200, // name, label, unit: single-line text
  NOTE_MAX_LENGTH: 2000, // description, source note: may span lines
  SELECTION_LENGTH: 1024,
  FAILURE_SAMPLE: 100, // first failed runs listed per scenario (design §3.5)
  // Metrics and thresholds are outside the work formula, so their number is capped instead
  // (completion audit A6). 32 is far above what one screen can show.
  STUDY_METRICS: 32,
  STUDY_THRESHOLDS: 32,
  // A study's default metrics are the model's objectives, and every `metricBound` constraint is
  // evaluated for every run of every optimiser candidate; neither is in the work estimate, so
  // their number is capped at model load. 32 equals STUDY_METRICS, so a defaulted metric list can
  // never exceed the explicit limit.
  OBJECTIVES: 32,
  CONSTRAINTS: 32,
} as const;
