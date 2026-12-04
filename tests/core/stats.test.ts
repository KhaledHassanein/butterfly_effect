/**
 * Tests for summary statistics (benchmarks S7, S8, S9; ST sections 4.2, 6.3, 7.3; VB 5.7).
 *
 * Expected values are literals from the research documents. Where a document prints a rounded
 * value, the assertion uses half a unit of the last printed digit as tolerance.
 */

import { describe, it, expect } from "vitest";
import fc from "fast-check";
import {
  mean,
  sampleVariance,
  sampleSd,
  standardError,
  quantileType7,
  wilson95,
} from "../../src/core/stats.ts";

/** Float identity tolerance |a - b| <= 1e-9 * max(1, sum|inputs|). */
function expectIdentity(actual: number, expected: number, inputs: readonly number[]): void {
  let scale = 1;
  let sumAbs = 0;
  for (const x of inputs) sumAbs += Math.abs(x);
  scale = Math.max(1, sumAbs);
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(1e-9 * scale);
}

/** Assert to a printed precision: |actual - printed| <= half a unit of the last digit. */
function expectPrinted(actual: number, printed: number, halfUnit: number): void {
  expect(Math.abs(actual - printed)).toBeLessThanOrEqual(halfUnit);
}

/** Unwrap a non-null result so a null cannot slip through as a silent pass. */
function defined<T>(value: T | null): T {
  expect(value).not.toBeNull();
  if (value === null) throw new Error("unexpected null");
  return value;
}

// ST 6.3 sample (unsorted as printed).
const SAMPLE = [3.1, 4.7, 1.2, 9.8, 5.5, 2.6, 7.4, 6.0, 8.3, 0.9];

describe("mean, variance, standard error (ST 4.2)", () => {
  it("mean of [2, 4, 4, 4, 5, 5, 7, 9] is 5 (hand: 40 / 8)", () => {
    expect(mean([2, 4, 4, 4, 5, 5, 7, 9])).toBe(5);
  });
  it("sample variance of the same data is 32/7 (hand: sum of squares 32, n - 1 = 7)", () => {
    const data = [2, 4, 4, 4, 5, 5, 7, 9];
    expectIdentity(defined(sampleVariance(data)), 32 / 7, data);
    expectIdentity(defined(sampleSd(data)), Math.sqrt(32 / 7), data);
    expectIdentity(defined(standardError(data)), Math.sqrt(32 / 7) / Math.sqrt(8), data);
  });
  it("returns null for too few values", () => {
    expect(mean([])).toBeNull();
    expect(sampleVariance([5])).toBeNull();
    expect(sampleSd([5])).toBeNull();
    expect(standardError([5])).toBeNull();
  });
  it("constant data has zero variance", () => {
    expect(sampleVariance([3, 3, 3])).toBe(0);
  });
});

describe("S7 type 7 quantiles (ST 6.3)", () => {
  it("p05 = 1.035, p50 = 5.1, p95 = 9.125", () => {
    expectIdentity(defined(quantileType7(SAMPLE, 5)), 1.035, SAMPLE);
    expectIdentity(defined(quantileType7(SAMPLE, 50)), 5.1, SAMPLE);
    expectIdentity(defined(quantileType7(SAMPLE, 95)), 9.125, SAMPLE);
  });
  it("does not mutate its input", () => {
    const copy = [...SAMPLE];
    quantileType7(SAMPLE, 50);
    expect(SAMPLE).toEqual(copy);
  });
  it("sorts numerically, not as text", () => {
    expect(quantileType7([10, 9, 100, 1], 0)).toBe(1);
    expect(quantileType7([10, 9, 100, 1], 100)).toBe(100);
  });
  it("edge cases: empty, single value, constant array, invalid percent", () => {
    expect(quantileType7([], 50)).toBeNull();
    expect(quantileType7([4.2], 5)).toBe(4.2);
    expect(quantileType7([4.2], 95)).toBe(4.2);
    expect(quantileType7([2, 2, 2, 2], 95)).toBe(2);
    expect(quantileType7(SAMPLE, 5.5)).toBeNull();
    expect(quantileType7(SAMPLE, -1)).toBeNull();
    expect(quantileType7(SAMPLE, 101)).toBeNull();
  });
  it("percent 0 and 100 give min and max", () => {
    expect(quantileType7(SAMPLE, 0)).toBe(0.9);
    expect(quantileType7(SAMPLE, 100)).toBe(9.8);
  });
  it("property VB 5.7: p05 <= p50 <= p95 and permutation invariance (ST 6.5.2, 6.5.3)", () => {
    fc.assert(
      fc.property(
        fc.array(fc.double({ min: -1e6, max: 1e6, noNaN: true }), { minLength: 1, maxLength: 60 }),
        (xs) => {
          const p05 = defined(quantileType7(xs, 5));
          const p50 = defined(quantileType7(xs, 50));
          const p95 = defined(quantileType7(xs, 95));
          const reversed = defined(quantileType7([...xs].reverse(), 50));
          return (
            p05 <= p50 &&
            p50 <= p95 &&
            Math.min(...xs) <= p05 &&
            p95 <= Math.max(...xs) &&
            reversed === p50
          );
        },
      ),
      { numRuns: 1000, seed: 20261204 },
    );
  });
});

describe("S8 Wilson interval (ST 7.3)", () => {
  it("12 of 100 gives [0.06999406437, 0.19812099427] within 1e-9 (ST 7.4.1)", () => {
    const w = defined(wilson95(12, 100));
    expectIdentity(w.lower, 0.06999406437, [0.06999406437]);
    expectIdentity(w.upper, 0.19812099427, [0.19812099427]);
    expect(w.lower).toBeLessThanOrEqual(0.12);
    expect(w.upper).toBeGreaterThanOrEqual(0.12);
  });
  it("12 of 100 matches the printed [0.0700, 0.1981] to half a unit of the 4th decimal", () => {
    const w = defined(wilson95(12, 100));
    expectPrinted(w.lower, 0.07, 5e-5);
    expectPrinted(w.upper, 0.1981, 5e-5);
  });
  it("other printed examples, to the printed 4 decimals (half unit 5e-5)", () => {
    const a = defined(wilson95(0, 50));
    expectPrinted(a.upper, 0.0713, 5e-5);
    const b = defined(wilson95(50, 100));
    expectPrinted(b.lower, 0.4038, 5e-5);
    expectPrinted(b.upper, 0.5962, 5e-5);
    const c = defined(wilson95(3, 10));
    expectPrinted(c.lower, 0.1078, 5e-5);
    expectPrinted(c.upper, 0.6032, 5e-5);
  });
});

describe("S9 Wilson edge cases (foundation F23)", () => {
  it("k = 0 gives lower exactly 0", () => {
    for (const n of [1, 10, 100, 1000]) {
      expect(defined(wilson95(0, n)).lower).toBe(0);
    }
  });
  it("k = n gives upper exactly 1", () => {
    for (const n of [1, 10, 100, 1000]) {
      expect(defined(wilson95(n, n)).upper).toBe(1);
    }
  });
  it("bounds stay within [0, 1] and bracket k / n", () => {
    for (const [k, n] of [[0, 1], [1, 1], [1, 2], [999, 1000], [1, 1000]] as const) {
      const w = defined(wilson95(k, n));
      expect(w.lower).toBeGreaterThanOrEqual(0);
      expect(w.upper).toBeLessThanOrEqual(1);
      expect(w.lower).toBeLessThanOrEqual(k / n);
      expect(w.upper).toBeGreaterThanOrEqual(k / n);
    }
  });
  it("invalid inputs give null (n = 0 means no valid runs)", () => {
    expect(wilson95(0, 0)).toBeNull();
    expect(wilson95(-1, 10)).toBeNull();
    expect(wilson95(11, 10)).toBeNull();
    expect(wilson95(1.5, 10)).toBeNull();
  });
});
