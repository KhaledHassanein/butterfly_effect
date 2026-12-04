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
import { checkSelection } from "./interventions.ts";
import type { Selection } from "./interventions.ts";
import { codeUnitCompare } from "./text.ts";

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

/** Validate the optional list under `key`, mapping each item through `check`. */
function checkList<T>(
  value: unknown,
  key: string,
  check: (item: unknown, path: string) => Result<T>,
): Result<T[]> {
  if (value === undefined) return ok([]);
  if (!Array.isArray(value)) return err("E_SCHEMA", { path: "/" + key, reason: "notAnArray" });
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
 *   (threshold value), `E_LIMIT_EXCEEDED` with `limit: "monteCarloWork"` when
 *   scenarios × runs × horizon × AST nodes exceeds the work budget (F29: an unmeasured assumption).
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

  const scenarios = checkList<StudyPlan["scenarios"][number]>(raw.scenarios, "scenarios", (item, path) => {
    if (!isRecord(item)) return err("E_SCHEMA", { path, reason: "notAnObject" });
    if (typeof item.id !== "string" || item.id === "") return err("E_SCHEMA", { path: path + "/id", reason: "notAString" });
    const selection = checkSelection(model, item.selection as Selection);
    if (!selection.ok) {
      return err(selection.error.code, { ...selection.error.details, scenario: item.id });
    }
    return ok({ id: item.id, selection: selection.value });
  });
  if (!scenarios.ok) return scenarios;
  const uniqueScenarios = checkUniqueIds(scenarios.value, [BASELINE_SCENARIO_ID]);
  if (!uniqueScenarios.ok) return uniqueScenarios;

  const metrics = checkList(raw.metrics, "metrics", (item, path) => checkMetric(item, path, variableIds));
  if (!metrics.ok) return metrics;

  const thresholds = checkList<BreachThreshold>(raw.thresholds, "thresholds", (item, path) => {
    const metric = checkMetric(item, path, variableIds);
    if (!metric.ok) return metric;
    const record = item as Record<string, unknown>;
    if (typeof record.id !== "string" || record.id === "") return err("E_SCHEMA", { path: path + "/id", reason: "notAString" });
    if (typeof record.op !== "string" || !OPERATORS.includes(record.op)) {
      return err("E_SCHEMA", { path: path + "/op", reason: "unknownOperator" });
    }
    if (typeof record.value !== "number" || !Number.isFinite(record.value)) {
      return err("E_NON_FINITE_INPUT", { path: path + "/value" });
    }
    return ok({ ...metric.value, id: record.id, op: record.op as BreachThreshold["op"], value: record.value });
  });
  if (!thresholds.ok) return thresholds;
  const uniqueThresholds = checkUniqueIds(thresholds.value, []);
  if (!uniqueThresholds.ok) return uniqueThresholds;

  const allScenarios = [
    { id: BASELINE_SCENARIO_ID, selection: [] as readonly string[] },
    ...scenarios.value.slice().sort((a, b) => codeUnitCompare(a.id, b.id)),
  ];

  const work = allScenarios.length * runs * model.model.horizon * model.totalAstNodes;
  if (work > LIMITS.WORK_BUDGET) {
    return err("E_LIMIT_EXCEEDED", {
      limit: "monteCarloWork",
      value: work,
      max: LIMITS.WORK_BUDGET,
      scenarios: allScenarios.length,
      runs,
      horizon: model.model.horizon,
      astNodes: model.totalAstNodes,
    });
  }

  // Default metrics: the model's objectives (design §3.5).
  const chosen =
    metrics.value.length > 0
      ? metrics.value
      : model.model.objectives.map((o) => ({ variable: o.variable, aggregate: o.aggregate }));

  return ok({ seed: seed.value, runs, scenarios: allScenarios, metrics: chosen, thresholds: thresholds.value });
}
