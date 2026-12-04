/**
 * Property tests of the deterministic engine over random valid models (VB §5 items 1, 2, 3, 4,
 * plus window causality and fingerprint invariance).
 *
 * Why: fixtures prove a few models; these properties prove the rules for every model the
 * generator can build. Fixed fast-check seed, small run counts, so the suite stays fast and
 * reproducible. Results are conditional on the generated assumptions; nothing is a prediction.
 */

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { checkSelection } from "../../../src/core/interventions.ts";
import { computeFingerprint } from "../../../src/core/fingerprint.ts";
import { validateModel } from "../../../src/core/schema.ts";
import { nominalParameterValues, simulate } from "../../../src/core/simulate.ts";
import type { Model } from "../../../src/core/types.ts";
import { fixture, nearlyEqual, unwrap } from "../helpers.ts";
import { modelArb, shuffle, shuffleKeys } from "./generators.ts";
import type { ModelJson } from "./generators.ts";

const SEED = 20261204;
const RUNS = 150;

/** Recursively rebuild every object with its keys in reverse (or shuffled) order. */
function reorderKeys(value: unknown, keys: readonly number[], salt = 0): unknown {
  if (Array.isArray(value)) return value.map((v, i) => reorderKeys(v, keys, salt + i + 1));
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    return Object.fromEntries(
      shuffle(entries, keys.map((k) => k + salt)).map(([k, v]) => [k, reorderKeys(v, keys, salt + 7)]),
    );
  }
  return value;
}

describe("deterministic engine properties (VB §5.1, §5.2, §5.4)", () => {
  it("VB 5.1: the same model and selection give a byte-identical result", () => {
    fc.assert(
      fc.property(modelArb, (json) => {
        const vm = unwrap(validateModel(json));
        const all = vm.model.interventions.map((i) => i.id);
        const first = checkSelection(vm, all).ok ? all : [];
        const a = JSON.stringify(unwrap(simulate(vm, { selection: first })));
        expect(JSON.stringify(unwrap(simulate(vm, { selection: first })))).toBe(a);
        // A re-validated copy of the same document behaves identically too.
        const again = unwrap(validateModel(JSON.parse(JSON.stringify(json))));
        expect(JSON.stringify(unwrap(simulate(again, { selection: first })))).toBe(a);
      }),
      { seed: SEED, numRuns: RUNS },
    );
  });

  it("VB 5.2: declaration order of variables and interventions does not change the result", () => {
    fc.assert(
      fc.property(modelArb, shuffleKeys, shuffleKeys, (json, kv, ki) => {
        const reordered: ModelJson = {
          ...json,
          variables: shuffle(json.variables, kv),
          interventions: shuffle(json.interventions, ki),
        };
        const a = unwrap(validateModel(json));
        const b = unwrap(validateModel(reordered));
        const selection = a.model.interventions.map((i) => i.id);
        const useAll = checkSelection(a, selection).ok;
        const options = { selection: useAll ? selection : [] };
        expect(unwrap(simulate(b, options))).toEqual(unwrap(simulate(a, options)));
        expect(unwrap(simulate(b))).toEqual(unwrap(simulate(a)));
      }),
      { seed: SEED, numRuns: RUNS },
    );
  });

  it("VB 5.2: the order of ids inside a selection does not change the result or the error", () => {
    fc.assert(
      fc.property(modelArb, (json) => {
        const vm = unwrap(validateModel(json));
        const ids = vm.model.interventions.map((i) => i.id);
        const forward = simulate(vm, { selection: ids });
        const backward = simulate(vm, { selection: [...ids].reverse() });
        expect(forward.ok).toBe(backward.ok);
        if (forward.ok && backward.ok) expect(backward.value).toEqual(forward.value);
        else if (!forward.ok && !backward.ok) expect(backward.error.code).toBe(forward.error.code);
      }),
      { seed: SEED, numRuns: RUNS },
    );
  });

  it("an intervention only acts inside its window: earlier ticks and the target's later ticks equal the baseline", () => {
    fc.assert(
      fc.property(modelArb, (json) => {
        const vm = unwrap(validateModel(json));
        const base = unwrap(simulate(vm));
        for (const iv of vm.model.interventions) {
          const run = unwrap(simulate(vm, { selection: [iv.id] }));
          const start = iv.start ?? 1;
          const end = iv.duration === undefined ? vm.model.horizon : start + iv.duration - 1;
          for (const [id, series] of Object.entries(run.series)) {
            // Causality: nothing can change before the window opens (ticks are 1-based).
            expect(series.slice(0, start - 1)).toEqual(base.series[id].slice(0, start - 1));
          }
          const target = run.series[iv.target];
          const baseTarget = base.series[iv.target];
          for (let t = 1; t <= vm.model.horizon; t++) {
            const inside = t >= start && t <= end;
            expect(target[t - 1]).toBe(inside ? iv.value : baseTarget[t - 1]);
          }
        }
      }),
      { seed: SEED, numRuns: RUNS },
    );
  });

  it("VB 5.4: an intervention that sets a parameter to its base value changes nothing", () => {
    fc.assert(
      fc.property(modelArb, fc.nat(), (json, pick) => {
        const vm = unwrap(validateModel(json));
        const nominal = nominalParameterValues(vm);
        const params = Object.keys(nominal).sort();
        const target = params[pick % params.length];
        const model: ModelJson = {
          ...json,
          interventions: [
            { id: "same_value", label: "No-op", target, value: nominal[target], costCents: 0 },
          ],
        };
        const noop = unwrap(validateModel(model));
        const baseline = unwrap(simulate(noop));
        const scenario = unwrap(simulate(noop, { selection: ["same_value"] }));
        expect(scenario.series).toEqual(baseline.series);
        expect(scenario.initial).toEqual(baseline.initial);
        expect(scenario.diagnostics).toEqual(baseline.diagnostics);
        expect(scenario.boundsViolated).toBe(baseline.boundsViolated);
      }),
      { seed: SEED, numRuns: RUNS },
    );
  });
});

describe("model fingerprint invariance", () => {
  it("is unchanged by object key order and by variable and intervention order", () => {
    fc.assert(
      fc.property(modelArb, shuffleKeys, shuffleKeys, shuffleKeys, (json, kv, ki, kk) => {
        const reordered = reorderKeys(
          { ...json, variables: shuffle(json.variables, kv), interventions: shuffle(json.interventions, ki) },
          kk,
        ) as Model;
        expect(computeFingerprint(reordered)).toBe(computeFingerprint(json as Model));
        expect(computeFingerprint(json as Model)).toMatch(/^sha256:[0-9a-f]{64}$/);
      }),
      { seed: SEED, numRuns: RUNS },
    );
  });

  it("changes when a label changes (a label change is a version change)", () => {
    fc.assert(
      fc.property(modelArb, (json) => {
        const edited: ModelJson = {
          ...json,
          variables: json.variables.map((v: ModelJson, i: number) => (i === 0 ? { ...v, label: v.label + "!" } : v)),
        };
        expect(computeFingerprint(edited as Model)).not.toBe(computeFingerprint(json as Model));
      }),
      { seed: SEED, numRuns: 50 },
    );
  });
});

describe("queue conservation (VB §5.3)", () => {
  it("arrivals + initial backlog = served + final backlog, for random queue parameters", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 40 }),
        fc.integer({ min: 1, max: 8 }).map((n) => n / 2),
        fc.integer({ min: 0, max: 30 }),
        fc.integer({ min: 0, max: 6 }),
        fc.integer({ min: 1, max: 30 }),
        (demand, perReplica, backlog0, replicas0, horizon) => {
          const json = fixture("benchmark-b");
          json.horizon = horizon;
          const byId = (id: string) => json.variables.find((v: ModelJson) => v.id === id);
          byId("demand").distribution = { kind: "fixed", value: demand };
          byId("per_replica").distribution = { kind: "fixed", value: perReplica };
          byId("backlog").initial = backlog0;
          byId("replicas").initial = replicas0;
          const result = unwrap(simulate(unwrap(validateModel(json))));
          const arrivals = result.series.demand.reduce((a, b) => a + b, 0);
          const served = result.series.served.reduce((a, b) => a + b, 0);
          const finalBacklog = result.series.backlog[horizon - 1];
          const scale = arrivals + backlog0 + served + finalBacklog;
          expect(nearlyEqual(arrivals + backlog0, served + finalBacklog, scale)).toBe(true);
          for (const b of result.series.backlog) expect(b).toBeGreaterThanOrEqual(-1e-9);
        },
      ),
      { seed: SEED, numRuns: RUNS },
    );
  });
});
