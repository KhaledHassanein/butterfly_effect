/**
 * Metric aggregation over simulation series: "final", "sum", "max", "mean", strictly left to
 * right (MS §7.4, F21), so the same series always gives the same bits.
 *
 * A metric that cannot be computed (no values, or a variable the result does not contain) is
 * reported as NaN, never as 0: a made-up zero would look like a real result (audit D4).
 */

import type { Aggregate } from "./types.ts";
import type { SimulationResult } from "./simulate.ts";

/** A scalar question about one variable's series, e.g. the maximum of `backlog`. */
export interface MetricSpec {
  readonly variable: string;
  readonly aggregate: Aggregate;
}

/**
 * Aggregate an array of values.
 *
 * @param values - Series values, all finite (the simulation loop guarantees this).
 * @param aggregate - "final" (last value), "sum", "max" or "mean".
 * @returns The scalar metric; NaN when `values` is empty.
 */
export function aggregateMetric(values: readonly number[], aggregate: Aggregate): number {
  if (values.length === 0) return Number.NaN;

  switch (aggregate) {
    case "final":
      return values[values.length - 1];

    case "sum": {
      let s = 0;
      for (const v of values) s += v; // left to right
      return s;
    }

    case "max": {
      let m = values[0];
      for (let i = 1; i < values.length; i++) {
        if (values[i] > m) m = values[i];
      }
      return m;
    }

    case "mean": {
      let s = 0;
      for (const v of values) s += v; // left to right
      return s / values.length;
    }
  }
}

/**
 * Compute one metric from a finished simulation.
 *
 * @param result - A simulation result.
 * @param metric - Variable id and aggregate.
 * @returns The metric value; NaN when the result has no series for that variable (never 0).
 */
export function computeMetric(result: SimulationResult, metric: MetricSpec): number {
  if (!Object.hasOwn(result.series, metric.variable)) return Number.NaN;
  return aggregateMetric(result.series[metric.variable], metric.aggregate);
}
