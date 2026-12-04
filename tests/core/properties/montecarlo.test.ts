/**
 * Monte Carlo properties over random valid models (VB §5.2 declaration order, §5.5, §5.6,
 * §5.7 generalised from the single worked cases in tests/core/montecarlo.test.ts).
 *
 * Why: the existing tests check these on one model; here the same rules must hold for any model
 * the generator can build. Few runs per property because each case is a 100-run study.
 * Conditional on the generated assumptions; not a prediction.
 */

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { runMonteCarlo } from "../../../src/core/montecarlo.ts";
import { validateModel } from "../../../src/core/schema.ts";
import { unwrap } from "../helpers.ts";
import { modelArb, shuffle, shuffleKeys } from "./generators.ts";

const SEED = 20261204;
const CASES = 25;

describe("Monte Carlo properties on random models", () => {
  it("VB 5.7 and 5.5: min <= p05 <= p50 <= p95 <= max, mean inside [min, max], run counts add up", () => {
    fc.assert(
      fc.property(modelArb, fc.integer({ min: 0, max: 2 ** 32 - 1 }), (json, seed) => {
        const vm = unwrap(validateModel(json));
        const result = unwrap(runMonteCarlo(vm, { seed, runs: 100 }));
        for (const scenario of result.scenarios) {
          expect(scenario.validRuns + scenario.failedRuns.total).toBe(scenario.requestedRuns);
          for (const m of scenario.metrics) {
            const q = m.quantiles;
            const slack = 1e-9 * Math.max(1, Math.abs(m.min), Math.abs(m.max));
            expect(m.min).toBeLessThanOrEqual(q.p05);
            expect(q.p05).toBeLessThanOrEqual(q.p50);
            expect(q.p50).toBeLessThanOrEqual(q.p95);
            expect(q.p95).toBeLessThanOrEqual(m.max);
            expect(m.mean).toBeGreaterThanOrEqual(m.min - slack);
            expect(m.mean).toBeLessThanOrEqual(m.max + slack);
          }
        }
      }),
      { seed: SEED, numRuns: CASES },
    );
  });

  it("VB 5.2: shuffling the declaration order leaves the whole study unchanged", () => {
    fc.assert(
      fc.property(modelArb, shuffleKeys, shuffleKeys, (json, kv, ki) => {
        const a = unwrap(validateModel(json));
        const b = unwrap(
          validateModel({ ...json, variables: shuffle(json.variables, kv), interventions: shuffle(json.interventions, ki) }),
        );
        const config = { seed: 7, runs: 100 };
        expect(unwrap(runMonteCarlo(b, config))).toEqual(unwrap(runMonteCarlo(a, config)));
      }),
      { seed: SEED, numRuns: CASES },
    );
  });

  it("VB 5.6: adding an unrelated random parameter leaves every other result unchanged", () => {
    fc.assert(
      fc.property(modelArb, fc.integer({ min: 0, max: 2 ** 32 - 1 }), (json, seed) => {
        const extra = {
          id: "zz_unrelated",
          type: "parameter",
          label: "Unrelated",
          unit: "u",
          source: { kind: "assumption", note: "synthetic" },
          distribution: { kind: "uniform", min: 0, max: 1 },
        };
        const plain = unwrap(validateModel(json));
        const bigger = unwrap(validateModel({ ...json, variables: [...json.variables, extra] }));
        const config = { seed, runs: 100 };
        const a = unwrap(runMonteCarlo(plain, config)).scenarios;
        const b = unwrap(runMonteCarlo(bigger, config)).scenarios;
        expect(b.map((s) => s.metrics)).toEqual(a.map((s) => s.metrics));
      }),
      { seed: SEED, numRuns: CASES },
    );
  });
});
