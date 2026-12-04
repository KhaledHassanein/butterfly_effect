/**
 * Tests for src/core/rank.ts: score key quantisation, the F28 total order and the Pareto sweep.
 *
 * Expected values are copied from OPTIMIZATION_METHODS.md (OPT) §3 and §8 as literals; the
 * candidate inputs are the benchmark table rows themselves, so ranking and frontier are checked
 * here independently of the simulator.
 */

import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { compareCandidates, paretoFrontier, quantizeObjective, rankCandidates } from "../../src/core/rank.ts";
import type { RankedItem } from "../../src/core/rank.ts";
import { unwrap, unwrapError } from "./helpers.ts";

/** Build a ranked item from a benchmark table row (minimise: key = round(J / 1e-6)). */
function row(index: number, ids: string[], costCents: number, objective: number): RankedItem {
  return { index, interventionIds: ids, costCents, objective, scoreKey: Math.round(objective / 1e-6) };
}

// OPT §8.1 BM-A feasible rows at budget 80,000 (masks 7, 13, 15 are over budget).
const BM_A: RankedItem[] = [
  row(0, [], 0, 24),
  row(1, ["add_replica"], 50000, 6),
  row(2, ["enable_retries"], 5000, 33),
  row(3, ["add_replica", "enable_retries"], 55000, 8.25),
  row(4, ["faster_instance"], 30000, 12),
  row(5, ["add_replica", "faster_instance"], 80000, 0),
  row(6, ["enable_retries", "faster_instance"], 35000, 16.5),
  row(8, ["shed_load"], 20000, 12),
  row(9, ["add_replica", "shed_load"], 70000, 0),
  row(10, ["enable_retries", "shed_load"], 25000, 16.5),
  row(11, ["add_replica", "enable_retries", "shed_load"], 75000, 0),
  row(12, ["faster_instance", "shed_load"], 50000, 0),
  row(14, ["enable_retries", "faster_instance", "shed_load"], 55000, 0),
];

// OPT §8.3 BM-C feasible rows at budget 30,000.
const BM_C: RankedItem[] = [
  row(0, [], 0, 12),
  row(1, ["alpha_extra"], 30000, 6),
  row(2, ["beta_extra"], 30000, 6),
  row(4, ["delta_extra"], 15000, 9),
  row(8, ["gamma_extra"], 15000, 9),
  row(12, ["delta_extra", "gamma_extra"], 30000, 6),
];

describe("quantizeObjective (F28, OPT §3)", () => {
  it("0.1 + 0.2 and 0.3 tie at 300000 (OPT AC-3.4)", () => {
    expect(unwrap(quantizeObjective(0.1 + 0.2, "minimize"))).toBe(300000);
    expect(unwrap(quantizeObjective(0.3, "minimize"))).toBe(300000);
  });

  it("negates for maximise and never returns -0", () => {
    expect(unwrap(quantizeObjective(30, "maximize"))).toBe(-30000000);
    expect(Object.is(unwrap(quantizeObjective(0, "maximize")), 0)).toBe(true);
    expect(Object.is(unwrap(quantizeObjective(-1e-7, "minimize")), 0)).toBe(true);
  });

  it("E_OBJECTIVE_SCALE when |J / 1e-6| exceeds the safe-integer range (OPT §3.2)", () => {
    expect(unwrapError(quantizeObjective(1e10, "minimize")).code).toBe("E_OBJECTIVE_SCALE");
    expect(unwrapError(quantizeObjective(Number.NaN, "minimize")).code).toBe("E_OBJECTIVE_SCALE");
    expect(unwrap(quantizeObjective(9e9, "minimize"))).toBe(9e15);
  });
});

describe("compareCandidates and rankCandidates (F28)", () => {
  it("BM-C ranking exactly {alpha}, {beta}, {delta, gamma}, {delta}, {gamma}, {} (OPT §3.5 AC-3.1)", () => {
    expect(rankCandidates(BM_C)).toEqual([1, 2, 12, 4, 8, 0]);
    expect(rankCandidates([...BM_C].reverse())).toEqual([1, 2, 12, 4, 8, 0]);
  });

  it("BM-A full ranking (OPT §8.1)", () => {
    // {faster, shed} > {retries, faster, shed} > {add, shed} > {add, retries, shed} > {add, faster}
    // > {add} > {add, retries} > {shed} > {faster} > {retries, shed} > {retries, faster} > {} > {retries}
    expect(rankCandidates(BM_A)).toEqual([12, 14, 9, 11, 5, 1, 3, 8, 4, 10, 6, 0, 2]);
  });

  it("a shorter id-list prefix ranks first and ids compare by code unit, not locale", () => {
    const a = { scoreKey: 0, costCents: 0, interventionIds: ["Zeta"] };
    const b = { scoreKey: 0, costCents: 0, interventionIds: ["alpha"] };
    expect(compareCandidates(a, b)).toBeLessThan(0); // "Z" (90) < "a" (97)
    expect(compareCandidates({ ...a, interventionIds: ["a"] }, { ...a, interventionIds: ["a", "b"] })).toBeLessThan(0);
  });

  it("is antisymmetric, transitive and total on generated candidates (OPT P13)", () => {
    const ids = fc.uniqueArray(fc.constantFrom("a", "b", "c", "B", "ab", "a_1"), { maxLength: 3 }).map((x) =>
      [...x].sort((p, q) => (p < q ? -1 : p > q ? 1 : 0)),
    );
    const key = fc.record({
      scoreKey: fc.integer({ min: -3, max: 3 }),
      costCents: fc.integer({ min: 0, max: 3 }),
      interventionIds: ids,
    });
    fc.assert(
      fc.property(key, key, key, (a, b, c) => {
        const ab = compareCandidates(a, b);
        expect(Math.sign(ab)).toBe(-Math.sign(compareCandidates(b, a)) || 0);
        if (ab === 0) expect(a).toEqual(b);
        if (ab < 0 && compareCandidates(b, c) < 0) expect(compareCandidates(a, c)).toBeLessThan(0);
      }),
      { numRuns: 500, seed: 20261204 },
    );
  });
});

describe("paretoFrontier (F30, OPT §4.2)", () => {
  it("BM-A: {} (0, 24) -> {shed_load} (20,000, 12) -> {faster_instance, shed_load} (50,000, 0) (OPT §4.4)", () => {
    expect(paretoFrontier(BM_A)).toEqual([
      { index: 0, costCents: 0, objective: 24, equivalents: [] },
      { index: 8, costCents: 20000, objective: 12, equivalents: [] },
      { index: 12, costCents: 50000, objective: 0, equivalents: [] },
    ]);
  });

  it("BM-C lists equivalents under one representative (OPT §8.3)", () => {
    expect(paretoFrontier(BM_C)).toEqual([
      { index: 0, costCents: 0, objective: 12, equivalents: [] },
      { index: 4, costCents: 15000, objective: 9, equivalents: [8] },
      { index: 1, costCents: 30000, objective: 6, equivalents: [2, 12] },
    ]);
  });

  it("an empty feasible set has an empty frontier", () => {
    expect(paretoFrontier([])).toEqual([]);
  });
});
