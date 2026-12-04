/**
 * Distribution sampling by inverse CDF from one uniform number (ST section 3) and the nominal
 * value used by single deterministic runs (foundation F18).
 *
 * Why: one `u` per draw keeps the keyed streams simple and makes baseline and intervention runs
 * share draws. Pure functions; argument validation happens at model load, not here.
 */

import type { Distribution } from "./types.ts";

/**
 * The value a single deterministic run uses (F18).
 * @param dist a distribution.
 * @returns the fixed value, the uniform midpoint, or the triangular mode.
 */
export function nominalValue(dist: Distribution): number {
  switch (dist.kind) {
    case "fixed":
      return dist.value;
    case "uniform":
      return (dist.min + dist.max) / 2;
    case "triangular":
      return dist.mode;
  }
}

/** Keep a sample inside [lo, hi] so rounding can never leave the support. */
function clampTo(x: number, lo: number, hi: number): number {
  return Math.min(Math.max(x, lo), hi);
}

/**
 * Inverse-CDF sample of a distribution.
 * @param dist a distribution with finite parameters and min <= mode <= max (validated at load).
 * @param u a uniform number in [0, 1); ignored by `fixed`.
 * @returns the sample, always within the support. Degenerate support (min == max) returns min.
 */
export function sampleDistribution(dist: Distribution, u: number): number {
  switch (dist.kind) {
    case "fixed":
      return dist.value;
    case "uniform": {
      const { min: a, max: b } = dist;
      return clampTo(a + u * (b - a), a, b);
    }
    case "triangular": {
      const { min: a, mode: c, max: b } = dist;
      // Checked first to avoid 0/0 in the split point below.
      if (a === b) return a;
      const splitPoint = (c - a) / (b - a);
      // Multiplications are evaluated left to right so results are bit-reproducible.
      const x =
        u < splitPoint
          ? a + Math.sqrt(u * (b - a) * (c - a))
          : b - Math.sqrt((1 - u) * (b - a) * (b - c));
      return clampTo(x, a, b);
    }
  }
}
