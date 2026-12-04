/**
 * Selection cost and metric comparison helpers for the interface.
 *
 * These functions work on validated models and finished results without running a simulation,
 * so the interface can call them synchronously on every click.
 *
 * Key distinction: the budget cost of a selection (the `costCents` of each chosen intervention,
 * counted once, F12) is separate from running costs, which a model represents through its own
 * variables. This module only accounts for the former.
 *
 * Authorship: first written by Kiro (recovered uncommitted work, snapshot bf24b08); selection
 * validation, the unreachable "undefined" interpretation and `compareObjective` were completed
 * by Claude Code.
 */

import type { ValidatedModel } from "./schema.ts";
import type { SimulationResult } from "./simulate.ts";
import type { Result } from "./errors.ts";
import { err, ok } from "./errors.ts";
import type { Aggregate } from "./types.ts";
import { aggregateMetric, computeMetric } from "./metrics.ts";
import { checkSelection } from "./interventions.ts";

// ── Cost of a selection ───────────────────────────────────────────────────────

/**
 * Total budget cost of an intervention selection, in integer cents.
 *
 * Each selected intervention is counted once, whatever its duration; duplicate ids count once.
 * Cost is defined for any set of known interventions, so a selection whose windows clash still
 * has a cost (the clash is reported by `checkSelection` and by `simulate`).
 *
 * @param model - Validated model.
 * @param selection - Intervention ids to include. May be empty.
 * @returns Total cost in integer cents. Failures: `E_SCHEMA` (not an array of strings),
 *   `E_UNKNOWN_INTERVENTION`, `E_LIMIT_EXCEEDED` (`selectionLength`, or `selectionCostOverflow`
 *   when the sum is no longer an exact integer).
 */
export function selectionCost(model: ValidatedModel, selection: readonly string[]): Result<number> {
  const checked = checkSelection(model, selection);
  // A window clash does not make the cost undefined; every other failure does.
  if (!checked.ok && checked.error.code !== "E_INTERVENTION_CONFLICT") return checked;

  const costById = new Map(model.model.interventions.map((i) => [i.id, i.costCents]));
  let total = 0;
  for (const id of new Set(selection)) {
    total += costById.get(id)!;
    // Each cost is a safe integer (checked at load), but a sum of many may not be.
    if (!Number.isSafeInteger(total)) return err("E_LIMIT_EXCEEDED", { limit: "selectionCostOverflow" });
  }
  return ok(total);
}

// ── Metric comparison utilities ───────────────────────────────────────────────

/**
 * Absolute metric change: scenario minus baseline.
 *
 * @param baseline - Baseline series values (length H).
 * @param scenario - Scenario series values (same length).
 * @param aggregate - Aggregation method.
 * @returns The difference of the two aggregates; positive means the scenario is higher.
 */
export function metricAbsoluteDiff(
  baseline: readonly number[],
  scenario: readonly number[],
  aggregate: Aggregate,
): number {
  return aggregateMetric(scenario, aggregate) - aggregateMetric(baseline, aggregate);
}

/**
 * Signed relative change in percent: 100 × (scenario − baseline) / |baseline|.
 *
 * @param baseline - Baseline series values.
 * @param scenario - Scenario series values.
 * @param aggregate - Aggregation method.
 * @returns The percentage change, or `null` when the baseline aggregate is exactly zero (a
 *   percentage of nothing is undefined; it is never reported as Infinity, NaN or 0).
 */
export function metricRelativePct(
  baseline: readonly number[],
  scenario: readonly number[],
  aggregate: Aggregate,
): number | null {
  return relativePct(aggregateMetric(baseline, aggregate), aggregateMetric(scenario, aggregate));
}

/** Percentage change between two scalars; `null` for a zero baseline. */
function relativePct(baselineValue: number, scenarioValue: number): number | null {
  if (baselineValue === 0) return null;
  return (100 * (scenarioValue - baselineValue)) / Math.abs(baselineValue);
}

// ── Objective-aware improvement/deterioration ─────────────────────────────────

/**
 * Reading of a metric change against an objective's direction:
 *   "improvement"    the metric moved in the desired direction;
 *   "deterioration"  it moved against it;
 *   "no change"      the absolute difference is exactly zero.
 */
export type ChangeInterpretation = "improvement" | "deterioration" | "no change";

/** Classify a signed difference for a direction. Works for a zero baseline too. */
function interpretDiff(diff: number, direction: "minimize" | "maximize"): ChangeInterpretation {
  if (diff === 0) return "no change";
  return (direction === "minimize" ? diff < 0 : diff > 0) ? "improvement" : "deterioration";
}

/**
 * Interpret a metric change relative to an objective's direction.
 *
 * Uses the absolute difference, not the percentage, so it is defined when the baseline is zero.
 *
 * @param baseline - Baseline series values.
 * @param scenario - Scenario series values.
 * @param aggregate - Aggregation method.
 * @param direction - Objective direction.
 * @returns "improvement", "deterioration" or "no change".
 */
export function interpretChange(
  baseline: readonly number[],
  scenario: readonly number[],
  aggregate: Aggregate,
  direction: "minimize" | "maximize",
): ChangeInterpretation {
  return interpretDiff(metricAbsoluteDiff(baseline, scenario, aggregate), direction);
}

/** Full comparison of one metric between a baseline and a scenario. */
export interface MetricComparison {
  readonly baselineValue: number;
  readonly scenarioValue: number;
  /** Absolute change: scenario − baseline. */
  readonly absoluteDiff: number;
  /** 100 × (scenario − baseline) / |baseline|, or null when the baseline is zero. */
  readonly relativePct: number | null;
  /** Reading of the change given the objective direction. */
  readonly interpretation: ChangeInterpretation;
}

/** Build the comparison record from two already-aggregated values. */
function compareValues(
  baselineValue: number,
  scenarioValue: number,
  direction: "minimize" | "maximize",
): MetricComparison {
  const absoluteDiff = scenarioValue - baselineValue;
  return {
    baselineValue,
    scenarioValue,
    absoluteDiff,
    relativePct: relativePct(baselineValue, scenarioValue),
    interpretation: interpretDiff(absoluteDiff, direction),
  };
}

/**
 * Compare one metric between two series.
 *
 * @param baseline - Baseline series values.
 * @param scenario - Scenario series values.
 * @param aggregate - Aggregation method.
 * @param direction - Objective direction.
 * @returns Baseline and scenario values, absolute and relative change, and the interpretation.
 */
export function compareMetric(
  baseline: readonly number[],
  scenario: readonly number[],
  aggregate: Aggregate,
  direction: "minimize" | "maximize",
): MetricComparison {
  return compareValues(aggregateMetric(baseline, aggregate), aggregateMetric(scenario, aggregate), direction);
}

/**
 * Compare one of the model's objectives between two finished simulations.
 *
 * @param model - Validated model that declares the objective.
 * @param baseline - Baseline simulation result.
 * @param scenario - Scenario simulation result.
 * @param objectiveId - Id of the objective to compare.
 * @returns The comparison, or `E_UNKNOWN_OBJECTIVE` when the model has no such objective.
 */
export function compareObjective(
  model: ValidatedModel,
  baseline: SimulationResult,
  scenario: SimulationResult,
  objectiveId: string,
): Result<MetricComparison> {
  const objective = model.model.objectives.find((o) => o.id === objectiveId);
  if (objective === undefined) return err("E_UNKNOWN_OBJECTIVE", { objective: objectiveId });
  return ok(compareValues(computeMetric(baseline, objective), computeMetric(scenario, objective), objective.direction));
}
