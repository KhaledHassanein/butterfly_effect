/**
 * Selection utilities for the frontend team.
 *
 * These functions operate on validated models and intervention selections without
 * running a simulation. They are intentionally separate from simulate.ts so the
 * UI can call them synchronously on user input.
 *
 * Key distinction: intervention budget cost (the `costCents` field, a property of the
 * selection itself) is separate from running costs that are already represented by
 * model variables. This module only accounts for the former.
 */

import type { ValidatedModel } from "./schema.ts";
import type { Result } from "./errors.ts";
import { err, ok } from "./errors.ts";
import type { Aggregate } from "./types.ts";
import { aggregateMetric } from "./metrics.ts";

// ── Cost of a selection ───────────────────────────────────────────────────────

/**
 * Total budget cost of a valid intervention selection, in integer cents.
 *
 * Each selected intervention is counted once regardless of its duration or the
 * number of ticks it is active. Duplicate ids in the input are deduplicated
 * (each intervention is counted once). Unknown ids return an error.
 *
 * @param model - Validated model.
 * @param selection - Intervention ids to include. May be empty.
 * @returns Total cost in integer cents, or error if any id is unknown.
 */
export function selectionCost(
  model: ValidatedModel,
  selection: readonly string[],
): Result<number> {
  const ivMap = new Map<string, number>();
  for (const iv of model.model.interventions) {
    ivMap.set(iv.id, iv.costCents);
  }

  const seen = new Set<string>();
  let total = 0;

  for (const id of selection) {
    if (seen.has(id)) continue; // deduplicate
    seen.add(id);

    const cost = ivMap.get(id);
    if (cost === undefined) {
      return err("E_UNKNOWN_INTERVENTION", { intervention: id });
    }
    total += cost;
    // isSafeInteger check: each costCents is validated at schema time, but cumulative
    // addition could overflow. Guard explicitly.
    if (!Number.isSafeInteger(total)) {
      return err("E_LIMIT_EXCEEDED", {
        limit: "selectionCostOverflow",
        reason: "cumulative cost exceeds MAX_SAFE_INTEGER",
      });
    }
  }

  return ok(total);
}

// ── Metric comparison utilities ───────────────────────────────────────────────

/**
 * Absolute metric change: scenario minus baseline.
 *
 * Returns the difference in aggregated metric value. Positive means the scenario
 * produced a higher value; negative means lower.
 *
 * @param baseline - Baseline series values (length H).
 * @param scenario - Scenario series values (same length).
 * @param aggregate - Aggregation method.
 */
export function metricAbsoluteDiff(
  baseline: readonly number[],
  scenario: readonly number[],
  aggregate: Aggregate,
): number {
  return aggregateMetric(scenario, aggregate) - aggregateMetric(baseline, aggregate);
}

/**
 * Signed relative percentage change: 100 × (scenario − baseline) / |baseline|.
 *
 * Returns `null` when the baseline aggregate is exactly zero (division undefined).
 * Never conflates "zero baseline" with a numeric result.
 *
 * @param baseline - Baseline series values.
 * @param scenario - Scenario series values.
 * @param aggregate - Aggregation method.
 * @returns Percentage change, or `null` if baseline is zero.
 */
export function metricRelativePct(
  baseline: readonly number[],
  scenario: readonly number[],
  aggregate: Aggregate,
): number | null {
  const b = aggregateMetric(baseline, aggregate);
  if (b === 0) return null;
  const s = aggregateMetric(scenario, aggregate);
  return (100 * (s - b)) / Math.abs(b);
}

// ── Objective-aware improvement/deterioration ─────────────────────────────────

/**
 * Interpretation of a metric change relative to an objective's direction.
 *
 * Returns:
 *   "improvement"    — the change moves the metric in the desired direction (better)
 *   "deterioration"  — the change moves against the desired direction (worse)
 *   "no change"      — the absolute difference is exactly zero
 *   "undefined"      — baseline is zero; relative change is undefined
 */
export type ChangeInterpretation = "improvement" | "deterioration" | "no change" | "undefined";

/**
 * Interpret a metric change relative to an objective's direction.
 *
 * Uses the absolute difference (not percentage) to determine direction, so it
 * works even when the baseline is zero.
 *
 * @param baseline - Baseline series values.
 * @param scenario - Scenario series values.
 * @param aggregate - Aggregation method.
 * @param direction - Objective direction ("minimize" or "maximize").
 * @param baselineIsZero - Set true when the baseline is exactly 0 and percentage is meaningless.
 */
export function interpretChange(
  baseline: readonly number[],
  scenario: readonly number[],
  aggregate: Aggregate,
  direction: "minimize" | "maximize",
): ChangeInterpretation {
  const diff = metricAbsoluteDiff(baseline, scenario, aggregate);
  if (diff === 0) return "no change";

  const improvesFor = direction === "minimize" ? diff < 0 : diff > 0;
  return improvesFor ? "improvement" : "deterioration";
}

/**
 * Full metric comparison summary for one objective.
 *
 * Bundles absolute diff, relative pct (or null), and interpretation in a single call.
 */
export interface MetricComparison {
  readonly baselineValue: number;
  readonly scenarioValue: number;
  /** Absolute change: scenario − baseline. */
  readonly absoluteDiff: number;
  /** 100 × (scenario − baseline) / |baseline|, or null when baseline is zero. */
  readonly relativePct: number | null;
  /** Human-readable interpretation given the objective direction. */
  readonly interpretation: ChangeInterpretation;
}

/**
 * Compute a full metric comparison for one objective.
 *
 * @param baseline - Baseline series values.
 * @param scenario - Scenario series values.
 * @param aggregate - Aggregation method.
 * @param direction - Objective direction.
 */
export function compareMetric(
  baseline: readonly number[],
  scenario: readonly number[],
  aggregate: Aggregate,
  direction: "minimize" | "maximize",
): MetricComparison {
  const baselineValue = aggregateMetric(baseline, aggregate);
  const scenarioValue = aggregateMetric(scenario, aggregate);
  const absoluteDiff = scenarioValue - baselineValue;
  const relativePct = baselineValue === 0 ? null : (100 * absoluteDiff) / Math.abs(baselineValue);
  const interpretation = interpretChange(baseline, scenario, aggregate, direction);

  return { baselineValue, scenarioValue, absoluteDiff, relativePct, interpretation };
}
