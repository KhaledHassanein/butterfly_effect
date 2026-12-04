/**
 * Summary statistics for Monte Carlo output (ST sections 4.2, 6 and 7.3).
 *
 * Why: the numbers users see (mean, spread, percentiles, breach frequency) must be reproducible to
 * the bit, so sums run strictly left to right in plain doubles and quantiles use integer
 * arithmetic for the interpolation index. Knows nothing about models. Percentile ranges are
 * simulated frequencies under the model's assumptions, not confidence intervals.
 */

/** Two-sided 95% normal quantile (97.5th percentile). */
const Z_95 = 1.959963984540054;

/**
 * Arithmetic mean, summed left to right.
 * @param values finite numbers.
 * @returns the mean, or null for an empty array.
 */
export function mean(values: readonly number[]): number | null {
  const n = values.length;
  if (n === 0) return null;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += values[i] as number;
  return sum / n;
}

/**
 * Sample variance (n - 1 denominator), two-pass.
 * @param values finite numbers.
 * @returns the variance, or null when fewer than 2 values.
 */
export function sampleVariance(values: readonly number[]): number | null {
  const n = values.length;
  if (n < 2) return null;
  const m = mean(values) as number;
  let sumSq = 0;
  for (let i = 0; i < n; i++) {
    const d = (values[i] as number) - m;
    sumSq += d * d;
  }
  return sumSq / (n - 1);
}

/**
 * Sample standard deviation.
 * @param values finite numbers.
 * @returns sqrt of the sample variance, or null when fewer than 2 values.
 */
export function sampleSd(values: readonly number[]): number | null {
  const v = sampleVariance(values);
  return v === null ? null : Math.sqrt(v);
}

/**
 * Monte Carlo standard error of the mean (sampling error only, not model error).
 * @param values finite numbers.
 * @returns sd / sqrt(n), or null when fewer than 2 values.
 */
export function standardError(values: readonly number[]): number | null {
  const sd = sampleSd(values);
  return sd === null ? null : sd / Math.sqrt(values.length);
}

/**
 * Hyndman and Fan type 7 quantile with an integer percent (foundation F21).
 * Integer arithmetic for the position avoids float error on exact grid points.
 * @param values finite numbers; not mutated (a sorted copy is used).
 * @param percent an integer from 0 to 100.
 * @returns the quantile, or null for an empty array or a percent that is not an integer in 0..100.
 */
export function quantileType7(values: readonly number[], percent: number): number | null {
  const n = values.length;
  if (n === 0) return null;
  if (!Number.isInteger(percent) || percent < 0 || percent > 100) return null;
  const sorted = Float64Array.from(values).sort();
  const num = (n - 1) * percent;
  const j = Math.floor(num / 100);
  const g = (num % 100) / 100;
  const lo = sorted[j] as number;
  if (j + 1 >= n) return sorted[n - 1] as number;
  return lo + g * ((sorted[j + 1] as number) - lo);
}

/**
 * Wilson score 95% interval for a breach frequency k / n. It measures Monte Carlo sampling error
 * only, never whether the model is right.
 * @param k number of runs that breached, integer 0..n.
 * @param n number of valid runs, integer >= 1.
 * @returns lower and upper bounds within [0, 1] (lower exactly 0 at k = 0, upper exactly 1 at
 *   k = n), or null when n < 1 or k is not an integer in 0..n.
 */
export function wilson95(k: number, n: number): { lower: number; upper: number } | null {
  if (!Number.isInteger(n) || !Number.isInteger(k) || n < 1 || k < 0 || k > n) return null;
  const p = k / n;
  const z2 = Z_95 * Z_95;
  const d = 1 + z2 / n;
  const centre = (p + z2 / (2 * n)) / d;
  const half = (Z_95 * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / d;
  // Explicit edge cases: rounding would otherwise leave about 1e-17 instead of exactly 0 or 1.
  const lower = k === 0 ? 0 : Math.max(0, centre - half);
  const upper = k === n ? 1 : Math.min(1, centre + half);
  return { lower, upper };
}
