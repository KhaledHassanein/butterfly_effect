/**
 * Monte Carlo study configuration: types and run-time validation (design §3.5, R9).
 *
 * Why validated at run time: a study configuration comes from the interface, from saved state or
 * from a file, not only from typed code. Every problem is reported with a stable code before a
 * single run starts; nothing is coerced or silently defaulted except the documented defaults.
 */

import type { ValidatedModel } from "./schema.ts";
import type { Aggregate } from "./types.ts";
import type { MetricSpec } from "./metrics.ts";
import type { Result } from "./errors.ts";
import { err, ok } from "./errors.ts";
import { LIMITS } from "./limits.ts";
import { validateSeed } from "./rng.ts";
import { workPerTick } from "./workload.ts";
import { checkSelection } from "./interventions.ts";
import type { Selection } from "./interventions.ts";
import { codeUnitCompare, controlCharacterIndex, directionalControlIndex } from "./text.ts";

/** A question asked of a study: "how often is this metric beyond this value?" (F23). */
export interface BreachThreshold {
  readonly id: string;
  readonly variable: string;
  readonly aggregate: Aggregate;
  readonly op: "gt" | "ge" | "lt" | "le";
  readonly value: number;
}

/** Configuration of a Monte Carlo study. */
export interface MonteCarloConfig {
  /** uint32, else `E_INVALID_SEED`. */
  readonly seed: number;
  /** Integer 100..1000, else `E_INVALID_RUNS` (S1-e). */
  readonly runs: number;
  /** Scenarios to compare with the baseline. The baseline (empty selection) is always included. */
  readonly scenarios?: readonly { readonly id: string; readonly selection: Selection }[];
  /** Metrics to summarise. Absent or empty: every objective's (variable, aggregate). */
  readonly metrics?: readonly MetricSpec[];
  readonly thresholds?: readonly BreachThreshold[];
}

/** Id of the implicit do-nothing scenario; a configured scenario may not reuse it. */
export const BASELINE_SCENARIO_ID = "baseline";

/** A validated study plan: everything the run loop needs, in its final order. */
export interface StudyPlan {
  readonly seed: number;
  readonly runs: number;
  /** Baseline first, then configured scenarios sorted by id; selections canonical. */
  readonly scenarios: readonly { readonly id: string; readonly selection: readonly string[] }[];
  readonly metrics: readonly MetricSpec[];
  readonly thresholds: readonly BreachThreshold[];
}

const AGGREGATES: readonly string[] = ["final", "sum", "max", "mean"];
const OPERATORS: readonly string[] = ["gt", "ge", "lt", "le"];

/** True for a plain data object (not null, not an array). */
function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * Check a scenario or threshold id. These are short display names chosen by the caller, so they
 * get the same safety rules as a model label: bounded length, no control characters and no
 * directional override characters (final review M1).
 */
function checkDisplayId(value: unknown, path: string): Result<string> {
  if (typeof value !== "string" || value === "") return err("E_SCHEMA", { path, reason: "notAString" });
  if (value.length > LIMITS.LABEL_MAX_LENGTH) {
    return err("E_LIMIT_EXCEEDED", { limit: "textLength", value: value.length, max: LIMITS.LABEL_MAX_LENGTH, path });
  }
  if (controlCharacterIndex(value, false) !== -1) return err("E_SCHEMA", { path, reason: "controlCharacter" });
  if (directionalControlIndex(value) !== -1) return err("E_SCHEMA", { path, reason: "directionalControl" });
  return ok(value);
}

/** Check one (variable, aggregate) pair against the model. */
function checkMetric(value: unknown, path: string, variableIds: ReadonlySet<string>): Result<MetricSpec> {
  if (!isRecord(value)) return err("E_SCHEMA", { path, reason: "notAnObject" });
  const { variable, aggregate } = value;
  if (typeof variable !== "string") return err("E_SCHEMA", { path: path + "/variable", reason: "notAString" });
  if (!variableIds.has(variable)) return err("E_UNKNOWN_REF", { ref: variable, path: path + "/variable" });
  if (typeof aggregate !== "string" || !AGGREGATES.includes(aggregate)) {
    return err("E_SCHEMA", { path: path + "/aggregate", reason: "unknownAggregate" });
  }
  return ok({ variable, aggregate: aggregate as Aggregate });
}

/** Validate the optional list under `key` (at most `max` items), mapping each item through `check`. */
function checkList<T>(
  value: unknown,
  key: string,
  max: number,
  check: (item: unknown, path: string) => Result<T>,
): Result<T[]> {
  if (value === undefined) return ok([]);
  if (!Array.isArray(value)) return err("E_SCHEMA", { path: "/" + key, reason: "notAnArray" });
  if (value.length > max) return err("E_LIMIT_EXCEEDED", { limit: key, value: value.length, max });
  const items: T[] = [];
  for (let i = 0; i < value.length; i++) {
    const item = check(value[i], `/${key}/${i}`);
    if (!item.ok) return item;
    items.push(item.value);
  }
  return ok(items);
}

/** Return `E_DUPLICATE_ID` when two items share an id. */
function checkUniqueIds(items: readonly { readonly id: string }[], reserved: readonly string[]): Result<void> {
  const seen = new Set<string>(reserved);
  for (const item of items) {
    if (seen.has(item.id)) return err("E_DUPLICATE_ID", { id: item.id });
    seen.add(item.id);
  }
  return ok(undefined);
}

/**
 * Validate a study configuration against a model and put it in canonical order.
 *
 * @param model - Validated model.
 * @param config - Untrusted configuration.
 * @returns The plan, or the first of: `E_SCHEMA` (wrong shape; `path` and `reason`),
 *   `E_INVALID_SEED`, `E_INVALID_RUNS` (`runs`, `min`, `max`), `E_DUPLICATE_ID` (scenario or
 *   threshold ids, including a scenario called "baseline"), any `checkSelection` failure with the
 *   `scenario` id added, `E_UNKNOWN_REF` (metric or threshold variable), `E_NON_FINITE_INPUT`
 *   (threshold value), `E_LIMIT_EXCEEDED` with `limit: "metrics"` or `"thresholds"` (more than 32
 *   of either) or `"scenarios"`, with `limit: "simulatedRuns"` when (scenarios + baseline) × runs
 *   exceeds 200,000, and with `limit: "monteCarloWork"` when
 *   scenarios × runs × horizon × work per tick (`max(AST nodes, variables)`, see workload.ts)
 *   exceeds the work budget (F29: an unmeasured assumption). The details keep `astNodes` and add
 *   `variables` and `workPerTick`.
 */
export function planStudy(model: ValidatedModel, config: MonteCarloConfig): Result<StudyPlan> {
  const raw: unknown = config;
  if (!isRecord(raw)) return err("E_SCHEMA", { path: "/", reason: "notAnObject" });

  const seed = validateSeed(raw.seed);
  if (!seed.ok) return seed;

  const runs = raw.runs;
  if (
    typeof runs !== "number" ||
    !Number.isInteger(runs) ||
    runs < LIMITS.MONTE_CARLO_RUNS_MIN ||
    runs > LIMITS.MONTE_CARLO_RUNS_MAX
  ) {
    return err("E_INVALID_RUNS", { runs, min: LIMITS.MONTE_CARLO_RUNS_MIN, max: LIMITS.MONTE_CARLO_RUNS_MAX });
  }

  const variableIds = new Set(model.model.variables.map((v) => v.id));

  const scenarios = checkList<StudyPlan["scenarios"][number]>(raw.scenarios, "scenarios", LIMITS.SELECTION_LENGTH, (item, path) => {
    if (!isRecord(item)) return err("E_SCHEMA", { path, reason: "notAnObject" });
    const id = checkDisplayId(item.id, path + "/id");
    if (!id.ok) return id;
    const selection = checkSelection(model, item.selection as Selection);
    if (!selection.ok) {
      return err(selection.error.code, { ...selection.error.details, scenario: id.value });
    }
    return ok({ id: id.value, selection: selection.value });
  });
  if (!scenarios.ok) return scenarios;
  const uniqueScenarios = checkUniqueIds(scenarios.value, [BASELINE_SCENARIO_ID]);
  if (!uniqueScenarios.ok) return uniqueScenarios;

  const metrics = checkList(raw.metrics, "metrics", LIMITS.STUDY_METRICS, (item, path) => checkMetric(item, path, variableIds));
  if (!metrics.ok) return metrics;

  const thresholds = checkList<BreachThreshold>(raw.thresholds, "thresholds", LIMITS.STUDY_THRESHOLDS, (item, path) => {
    const metric = checkMetric(item, path, variableIds);
    if (!metric.ok) return metric;
    const record = item as Record<string, unknown>;
    const id = checkDisplayId(record.id, path + "/id");
    if (!id.ok) return id;
    if (typeof record.op !== "string" || !OPERATORS.includes(record.op)) {
      return err("E_SCHEMA", { path: path + "/op", reason: "unknownOperator" });
    }
    if (typeof record.value !== "number" || !Number.isFinite(record.value)) {
      return err("E_NON_FINITE_INPUT", { path: path + "/value" });
    }
    return ok({ ...metric.value, id: id.value, op: record.op as BreachThreshold["op"], value: record.value });
  });
  if (!thresholds.ok) return thresholds;
  const uniqueThresholds = checkUniqueIds(thresholds.value, []);
  if (!uniqueThresholds.ok) return uniqueThresholds;

  const allScenarios = [
    { id: BASELINE_SCENARIO_ID, selection: [] as readonly string[] },
    ...scenarios.value.slice().sort((a, b) => codeUnitCompare(a.id, b.id)),
  ];

  // The run count is limited on its own: per-run cost and memory are outside the per-tick figure.
  const simulatedRuns = allScenarios.length * runs;
  if (simulatedRuns > LIMITS.SIMULATED_RUNS) {
    return err("E_LIMIT_EXCEEDED", {
      limit: "simulatedRuns",
      value: simulatedRuns,
      max: LIMITS.SIMULATED_RUNS,
      scenarios: allScenarios.length,
      runs,
    });
  }

  const perTick = workPerTick(model);
  const work = allScenarios.length * runs * model.model.horizon * perTick;
  if (work > LIMITS.WORK_BUDGET) {
    return err("E_LIMIT_EXCEEDED", {
      limit: "monteCarloWork",
      value: work,
      max: LIMITS.WORK_BUDGET,
      scenarios: allScenarios.length,
      runs,
      horizon: model.model.horizon,
      astNodes: model.totalAstNodes,
      variables: model.model.variables.length,
      workPerTick: perTick,
    });
  }

  // Default metrics: the model's objectives (design §3.5).
  const chosen =
    metrics.value.length > 0
      ? metrics.value
      : model.model.objectives.map((o) => ({ variable: o.variable, aggregate: o.aggregate }));
  // Defence in depth: a model loaded through parseModel cannot get here with too many objectives,
  // but the plan must not depend on that.
  if (chosen.length > LIMITS.STUDY_METRICS) {
    return err("E_LIMIT_EXCEEDED", { limit: "metrics", value: chosen.length, max: LIMITS.STUDY_METRICS });
  }

  return ok({ seed: seed.value, runs, scenarios: allScenarios, metrics: chosen, thresholds: thresholds.value });
}
