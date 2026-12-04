/**
 * Known-answer and property tests for the seeded streams (benchmarks S1-S6, ST sections 1.5, 1.6).
 *
 * Every expected value is a literal copied from docs/research/STATISTICAL_METHODS.md section 1.5.
 * A mismatch means the generator changed: never edit a literal without an ADR and an RNG_VERSION bump.
 */

import { describe, it, expect } from "vitest";
import fc from "fast-check";
import {
  RNG_VERSION,
  fmix32,
  fnv1a32,
  drawU32,
  toUnit,
  validateSeed,
} from "../../src/core/rng.ts";

/** u values are printed to 10 decimals in ST 1.5, so compare within half a unit of the last digit. */
const HALF_LAST_DIGIT_10 = 5e-11;

const DEMAND = fnv1a32("demand");

describe("rng: version", () => {
  it("records fmix32-chain-v1", () => {
    expect(RNG_VERSION).toBe("fmix32-chain-v1");
  });
});

describe("rng: S1 fmix32 (ST 1.5)", () => {
  const cases: [number, number][] = [
    [0, 0],
    [1, 1364076727],
    [3735928559, 233162409], // 0xDEADBEEF
    [4294967295, 2180083513],
  ];
  for (const [x, expected] of cases) {
    it(`fmix32(${x}) = ${expected}`, () => {
      expect(fmix32(x)).toBe(expected);
    });
  }
});

describe("rng: S2 fnv1a32 (ST 1.5)", () => {
  const cases: [string, number][] = [
    ["demand", 2479221182],
    ["capacity", 1780010889],
    ["a", 3826002220],
  ];
  for (const [text, expected] of cases) {
    it(`fnv1a32("${text}") = ${expected}`, () => {
      expect(fnv1a32(text)).toBe(expected);
    });
  }
});

// ST 1.5 table: [seed, [u32 per run 0..4], [u per run 0..4]]. Benchmarks S3 (seed 0), S4 (42), S5.
const DRAW_TABLE: [number, number[], number[]][] = [
  [
    0,
    [3121054510, 2017174268, 3447239410, 3588127428, 2684730913],
    [0.7266771304, 0.4696599832, 0.8026229707, 0.8354260186, 0.6250876265],
  ],
  [
    42,
    [1947575451, 2080199671, 344190911, 4017179028, 1055688893],
    [0.4534552458, 0.4843342283, 0.0801381913, 0.9353223788, 0.2457967245],
  ],
  [
    123456789,
    [25550166, 508832561, 3107877193, 3888059163, 2901123148],
    [0.0059488616, 0.1184718127, 0.7236090472, 0.9052593175, 0.6754703699],
  ],
];

describe("rng: S3, S4, S5 drawU32 for 'demand', tick 0, runs 0..4 (ST 1.5)", () => {
  for (const [seed, u32s, units] of DRAW_TABLE) {
    for (let run = 0; run < 5; run++) {
      it(`seed ${seed}, run ${run}`, () => {
        const draw = drawU32(seed, run, DEMAND, 0);
        expect(draw).toBe(u32s[run]);
        expect(Math.abs(toUnit(draw) - (units[run] as number))).toBeLessThanOrEqual(
          HALF_LAST_DIGIT_10,
        );
      });
    }
  }
});

describe("rng: S6 per-tick draws (ST 1.5)", () => {
  const expected = [4171292347, 1264100193, 3452470608];
  for (let i = 0; i < 3; i++) {
    it(`seed 42, run 0, 'demand', tick ${i + 1}`, () => {
      expect(drawU32(42, 0, DEMAND, i + 1)).toBe(expected[i]);
    });
  }
});

describe("rng: different stream (ST 1.5)", () => {
  const expected = [3913055953, 2890895221, 2893441784];
  for (let run = 0; run < 3; run++) {
    it(`seed 42, 'capacity', tick 0, run ${run}`, () => {
      expect(drawU32(42, run, fnv1a32("capacity"), 0)).toBe(expected[run]);
    });
  }
});

describe("rng: validateSeed (ST 1.4)", () => {
  it("accepts uint32 integers", () => {
    for (const seed of [0, 42, 4294967295]) {
      expect(validateSeed(seed)).toEqual({ ok: true, value: seed });
    }
  });
  it("rejects floats, negatives, out of range, non-numbers and NaN", () => {
    for (const seed of [1.5, -1, 4294967296, NaN, Infinity, "42", null, undefined]) {
      const r = validateSeed(seed);
      expect(r.ok).toBe(false);
      expect(r.ok ? "" : r.error.code).toBe("E_INVALID_SEED");
    }
  });
});

describe("rng: purity and range (ST 1.6.2, 1.6.3)", () => {
  it("gives the same draw in any call order", () => {
    const keys = [0, 1, 2, 3, 4].map((run) => [42, run, DEMAND, 0] as const);
    const forward = keys.map(([s, r, st, t]) => drawU32(s, r, st, t));
    const backward = [...keys].reverse().map(([s, r, st, t]) => drawU32(s, r, st, t));
    expect(backward.reverse()).toEqual(forward);
  });

  it("property: 0 <= u < 1 for 1e5 keys", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 4294967295 }),
        fc.integer({ min: 0, max: 4294967295 }),
        fc.integer({ min: 0, max: 4294967295 }),
        fc.integer({ min: 0, max: 4294967295 }),
        (seed, run, stream, tick) => {
          const u = toUnit(drawU32(seed, run, stream, tick));
          return u >= 0 && u < 1;
        },
      ),
      { numRuns: 100000, seed: 20261204 },
    );
  });

  it("toUnit never reaches 1 at the top of the range", () => {
    expect(toUnit(4294967295)).toBeLessThan(1);
    expect(toUnit(0)).toBe(0);
  });

  it("property: drawU32 is pure under interleaving", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 4294967295 }), fc.integer({ min: 0, max: 999 }), (s, r) => {
        const a = drawU32(s, r, DEMAND, 0);
        drawU32(s + 1, r + 1, DEMAND, 3); // unrelated call in between
        return drawU32(s, r, DEMAND, 0) === a;
      }),
      { numRuns: 1000, seed: 20261204 },
    );
  });
});

describe("rng: statistical smoke (ST 1.6.6, not a proof)", () => {
  const n = 100000;
  const u: number[] = [];
  for (let run = 0; run < n; run++) u.push(toUnit(drawU32(42, run, DEMAND, 0)));

  it("mean within 0.005 of 0.5", () => {
    let sum = 0;
    for (const x of u) sum += x;
    expect(Math.abs(sum / n - 0.5)).toBeLessThan(0.005);
  });

  it("Kolmogorov-Smirnov D < 1.36 / sqrt(n)", () => {
    const sorted = Float64Array.from(u).sort();
    let d = 0;
    for (let i = 0; i < n; i++) {
      const x = sorted[i] as number;
      d = Math.max(d, (i + 1) / n - x, x - i / n);
    }
    expect(d).toBeLessThan(1.36 / Math.sqrt(n));
  });
});
