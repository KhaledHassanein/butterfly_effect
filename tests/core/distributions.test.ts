/**
 * Tests for nominal values and inverse-CDF sampling (benchmark S11, ST section 3.4,
 * MS AC1.5, VB 5.5).
 *
 * Expected values are literals from ST 3.4 and MATHEMATICAL_SPECIFICATION.md (triangular(4, 6, 10)).
 */

import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { nominalValue, sampleDistribution } from "../../src/core/distributions.ts";
import { drawU32, fnv1a32, toUnit } from "../../src/core/rng.ts";
import type { Distribution } from "../../src/core/types.ts";

/** Tolerance |a - b| <= 1e-12 * max(1, |b|): ST 3.6.1 asks for 12 digits where not exact. */
function expectNear(actual: number, expected: number): void {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(1e-12 * Math.max(1, Math.abs(expected)));
}

const tri = (min: number, mode: number, max: number): Distribution => ({
  kind: "triangular",
  min,
  mode,
  max,
});
const uni = (min: number, max: number): Distribution => ({ kind: "uniform", min, max });

describe("nominalValue (F18)", () => {
  it("fixed returns its value, uniform the midpoint, triangular the mode", () => {
    expect(nominalValue({ kind: "fixed", value: 7 })).toBe(7);
    expect(nominalValue(uni(4, 8))).toBe(6);
    expect(nominalValue(tri(6, 9, 14))).toBe(9);
  });
});

describe("S11 triangular(6, 10, 14) (ST 3.4)", () => {
  const d = tri(6, 10, 14);
  it("exact grid points", () => {
    expect(sampleDistribution(d, 0)).toBe(6);
    expect(sampleDistribution(d, 0.125)).toBe(8);
    expect(sampleDistribution(d, 0.5)).toBe(10);
    expect(sampleDistribution(d, 0.875)).toBe(12);
  });
  it("u = 0.999999", () => {
    expectNear(sampleDistribution(d, 0.999999), 13.994343145750426);
  });
});

describe("S11 other triangular examples (ST 3.4)", () => {
  it("triangular(2, 3, 10): continuous at u = 0.125, u = 0.5", () => {
    expectNear(sampleDistribution(tri(2, 3, 10), 0.125), 3);
    expectNear(sampleDistribution(tri(2, 3, 10), 0.5), 4.708497377870819);
  });
  it("triangular(0, 0, 10): mode at minimum", () => {
    expect(sampleDistribution(tri(0, 0, 10), 0)).toBe(0);
    expectNear(sampleDistribution(tri(0, 0, 10), 0.5), 2.9289321881345245);
    expectNear(sampleDistribution(tri(0, 0, 10), 0.99), 9);
  });
  it("triangular(0, 10, 10): mode at maximum", () => {
    expect(sampleDistribution(tri(0, 10, 10), 0)).toBe(0);
    expectNear(sampleDistribution(tri(0, 10, 10), 0.5), 7.0710678118654755);
    expectNear(sampleDistribution(tri(0, 10, 10), 0.99), 9.9498743710662);
  });
  it("triangular(5, 5, 5) degenerate returns 5", () => {
    expect(sampleDistribution(tri(5, 5, 5), 0.3)).toBe(5);
  });
});

describe("MS AC1.5 triangular(4, 6, 10)", () => {
  const d = tri(4, 6, 10);
  it("u = 0, 0.2, 0.5", () => {
    expectNear(sampleDistribution(d, 0), 4);
    expectNear(sampleDistribution(d, 0.2), 5.549193338482967);
    expectNear(sampleDistribution(d, 0.5), 6.535898384862246);
  });
});

describe("S11 uniform(4, 8) (ST 3.4)", () => {
  it("u = 0, 0.25, 0.5, 0.999", () => {
    expect(sampleDistribution(uni(4, 8), 0)).toBe(4);
    expect(sampleDistribution(uni(4, 8), 0.25)).toBe(5);
    expect(sampleDistribution(uni(4, 8), 0.5)).toBe(6);
    expectNear(sampleDistribution(uni(4, 8), 0.999), 7.996);
  });
  it("degenerate uniform returns min", () => {
    expect(sampleDistribution(uni(3, 3), 0.7)).toBe(3);
  });
});

describe("fixed", () => {
  it("returns its value for any u", () => {
    for (const u of [0, 0.3, 0.999999]) {
      expect(sampleDistribution({ kind: "fixed", value: 4.5 }, u)).toBe(4.5);
    }
  });
});

describe("sampler properties (ST 3.6.2, 3.6.3, 3.6.5)", () => {
  const dists: Distribution[] = [tri(6, 10, 14), tri(0, 0, 10), tri(0, 10, 10), uni(4, 8)];
  it("monotone and inside support over a dense grid", () => {
    for (const d of dists) {
      const lo = d.kind === "uniform" || d.kind === "triangular" ? d.min : 0;
      const hi = d.kind === "uniform" || d.kind === "triangular" ? d.max : 0;
      let prev = -Infinity;
      for (let i = 0; i < 1000; i++) {
        const x = sampleDistribution(d, i / 1000);
        expect(Number.isFinite(x)).toBe(true);
        expect(x).toBeGreaterThanOrEqual(lo);
        expect(x).toBeLessThanOrEqual(hi);
        expect(x).toBeGreaterThanOrEqual(prev);
        prev = x;
      }
    }
  });

  it("continuity at u = F_c: within 1e-12 of the mode", () => {
    // F_c = (6-4)/(10-4) = 1/3
    expect(Math.abs(sampleDistribution(tri(4, 6, 10), 1 / 3) - 6)).toBeLessThanOrEqual(1e-12);
  });

  it("property VB 5.5: support respected over 1e5 keyed draws", () => {
    const stream = fnv1a32("demand");
    let sum = 0;
    const n = 100000;
    const d = tri(6, 10, 14);
    for (let run = 0; run < n; run++) {
      const x = sampleDistribution(d, toUnit(drawU32(42, run, stream, 0)));
      expect(x >= 6 && x <= 14).toBe(true);
      sum += x;
    }
    // ST 3.6.7: sample mean within 4 standard errors of 10; variance of triangular(6,10,14) = 8/3.
    expect(Math.abs(sum / n - 10)).toBeLessThan(4 * Math.sqrt(8 / 3 / n));
  });

  it("property VB 5.5: fixed has zero spread, any u", () => {
    fc.assert(
      fc.property(
        fc.double({ min: -1e6, max: 1e6, noNaN: true }),
        fc.double({ min: 0, max: 1, maxExcluded: true, noNaN: true }),
        fc.double({ min: 0, max: 1, maxExcluded: true, noNaN: true }),
        (v, u1, u2) => {
          const d: Distribution = { kind: "fixed", value: v };
          return sampleDistribution(d, u1) === sampleDistribution(d, u2);
        },
      ),
      { numRuns: 1000, seed: 20261204 },
    );
  });

  it("property: triangular sample stays in [min, max] for random valid parameters", () => {
    fc.assert(
      fc.property(
        fc.double({ min: -100, max: 100, noNaN: true }),
        fc.double({ min: 0, max: 50, noNaN: true }),
        fc.double({ min: 0, max: 50, noNaN: true }),
        fc.double({ min: 0, max: 1, maxExcluded: true, noNaN: true }),
        (a, w1, w2, u) => {
          const d = tri(a, a + w1, a + w1 + w2);
          const x = sampleDistribution(d, u);
          return Number.isFinite(x) && x >= a && x <= a + w1 + w2;
        },
      ),
      { numRuns: 2000, seed: 20261204 },
    );
  });
});
