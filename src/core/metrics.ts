/**
 * Metric aggregation functions over simulation series.
 *
 * Implements "final", "sum", "max", "mean" strictly left to right (MS §7.4, F-3.3.21).
 * All inputs are assumed finite (simulation loop guarantees this).
 */

import type { Aggregate } from "./types.ts";

/**
 * Aggregate an array of values by the given function.
 *
 * @param values - Series values (length H), all finite.
 * @param aggregate - Aggregation type.
 * @returns Scalar metric value.
 */
export function aggregateMetric(values: readonly number[], aggregate: Aggregate): number {
  if (values.length === 0) return 0;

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
