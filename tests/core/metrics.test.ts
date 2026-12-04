/**
 * Tests for metric aggregation, `computeMetric`, `checkSelection` and the objective comparison
 * helpers: the synchronous functions the interface calls without running a study.
 */

import { describe, it, expect } from "vitest";
import { aggregateMetric, computeMetric } from "../../src/core/metrics.ts";
import { checkSelection, resolveWindow } from "../../src/core/interventions.ts";
import { compareObjective, selectionCost } from "../../src/core/selection.ts";
import { simulate } from "../../src/core/simulate.ts";
import { validateModel } from "../../src/core/schema.ts";
import * as publicApi from "../../src/core/index.ts";
import { fixture, unwrap, unwrapError, validFixture } from "./helpers.ts";

/** Benchmark A with three extra interventions on `capacity`: two disjoint, one overlapping. */
function modelWithWindows() {
  const model = fixture("benchmark-a");
  const base = { label: "x", target: "capacity", value: 10 };
  model.interventions.push(
    { ...base, id: "tick_one", start: 1, duration: 1, costCents: 100 },
    { ...base, id: "tick_two", start: 2, duration: 1, costCents: 200 },
    { ...base, id: "ticks_two_three", start: 2, costCents: 400 },
    { id: "more_demand", label: "y", target: "demand", value: 12, costCents: 0 },
  );
  return unwrap(validateModel(model));
}

describe("aggregateMetric (x = 5 - t, H = 4: 4, 3, 2, 1)", () => {
  const series = [4, 3, 2, 1];
  it("final 1, sum 10, max 4, mean 2.5", () => {
    expect(aggregateMetric(series, "final")).toBe(1);
    expect(aggregateMetric(series, "sum")).toBe(10);
    expect(aggregateMetric(series, "max")).toBe(4);
    expect(aggregateMetric(series, "mean")).toBe(2.5);
  });
  it("an empty series gives NaN, never a made-up 0", () => {
    for (const aggregate of ["final", "sum", "max", "mean"] as const) {
      expect(aggregateMetric([], aggregate)).toBeNaN();
    }
  });
});

describe("computeMetric", () => {
  const result = unwrap(simulate(validFixture("benchmark-a")));
  it("A5: backlog-time on A1 is 4 + 8 + 12 = 24", () => {
    expect(computeMetric(result, { variable: "backlog", aggregate: "sum" })).toBe(24);
    expect(computeMetric(result, { variable: "backlog", aggregate: "final" })).toBe(12);
  });
  it("a variable the result does not contain gives NaN", () => {
    expect(computeMetric(result, { variable: "ghost", aggregate: "sum" })).toBeNaN();
    expect(computeMetric(result, { variable: "constructor", aggregate: "sum" })).toBeNaN();
  });
});

describe("resolveWindow (H = 5)", () => {
  const iv = { id: "i", label: "", target: "p", value: 1, costCents: 0 };
  it("defaults, truncation and single ticks", () => {
    expect(resolveWindow(iv, 5)).toEqual({ start: 1, end: 5 });
    expect(resolveWindow({ ...iv, start: 2, duration: 2 }, 5)).toEqual({ start: 2, end: 3 });
    expect(resolveWindow({ ...iv, start: 4, duration: 10 }, 5)).toEqual({ start: 4, end: 5 });
    expect(resolveWindow({ ...iv, start: 3 }, 5)).toEqual({ start: 3, end: 5 });
    expect(resolveWindow({ ...iv, duration: 2 }, 5)).toEqual({ start: 1, end: 2 });
  });
});

describe("checkSelection", () => {
  const vm = modelWithWindows();
  it("returns the ids sorted and deduplicated", () => {
    expect(unwrap(checkSelection(vm, ["tick_two", "more_demand", "tick_one", "tick_two"]))).toEqual([
      "more_demand",
      "tick_one",
      "tick_two",
    ]);
    expect(unwrap(checkSelection(vm, []))).toEqual([]);
  });
  it("disjoint windows on one parameter are accepted", () => {
    expect(checkSelection(vm, ["tick_one", "tick_two"]).ok).toBe(true);
  });
  it("overlapping windows on one parameter -> E_INTERVENTION_CONFLICT naming target and ids", () => {
    expect(unwrapError(checkSelection(vm, ["ticks_two_three", "tick_two", "more_demand"]))).toEqual({
      code: "E_INTERVENTION_CONFLICT",
      details: { target: "capacity", interventions: ["tick_two", "ticks_two_three"] },
    });
  });
  it("unknown id -> E_UNKNOWN_INTERVENTION", () => {
    expect(unwrapError(checkSelection(vm, ["tick_one", "nope"]))).toEqual({
      code: "E_UNKNOWN_INTERVENTION",
      details: { intervention: "nope" },
    });
  });
  it("agrees with simulate on every subset of the five interventions", () => {
    const ids = vm.interventionIds;
    for (let mask = 0; mask < 1 << ids.length; mask++) {
      const selection = ids.filter((_, bit) => (mask >> bit) & 1);
      const checked = checkSelection(vm, selection);
      const simulated = simulate(vm, { selection });
      expect(simulated.ok).toBe(checked.ok);
      if (!checked.ok && !simulated.ok) expect(simulated.error).toEqual(checked.error);
    }
  });
});

describe("selectionCost", () => {
  const vm = modelWithWindows();
  it("sums integer cents, each intervention once", () => {
    expect(unwrap(selectionCost(vm, ["tick_one", "tick_two", "tick_one", "scale_to_10"]))).toBe(5300);
  });
  it("a clashing selection still has a cost", () => {
    expect(unwrap(selectionCost(vm, ["tick_two", "ticks_two_three"]))).toBe(600);
  });
  it("malformed and unknown selections are errors", () => {
    expect(unwrapError(selectionCost(vm, "tick_one" as unknown as string[])).code).toBe("E_SCHEMA");
    expect(unwrapError(selectionCost(vm, ["nope"])).code).toBe("E_UNKNOWN_INTERVENTION");
  });
  it("a sum beyond exact integers is refused, not rounded", () => {
    const model = fixture("benchmark-a");
    model.interventions[0].costCents = Number.MAX_SAFE_INTEGER;
    model.interventions.push({ id: "other", label: "", target: "demand", value: 1, costCents: 1 });
    const big = unwrap(validateModel(model));
    expect(unwrapError(selectionCost(big, ["scale_to_10", "other"])).details.limit).toBe("selectionCostOverflow");
  });
});

describe("compareObjective", () => {
  const vm = validFixture("benchmark-a");
  const baseline = unwrap(simulate(vm));
  const scenario = unwrap(simulate(vm, { selection: ["scale_to_10"] }));
  it("A1 vs A2 on final backlog: 12 -> 0 is a 100% reduction and an improvement", () => {
    expect(unwrap(compareObjective(vm, baseline, scenario, "min_final_backlog"))).toEqual({
      baselineValue: 12,
      scenarioValue: 0,
      absoluteDiff: -12,
      relativePct: -100,
      interpretation: "improvement",
    });
  });
  it("a zero baseline gives relativePct null and still a direction", () => {
    const reversed = unwrap(compareObjective(vm, scenario, baseline, "min_final_backlog"));
    expect(reversed.relativePct).toBeNull();
    expect(reversed.absoluteDiff).toBe(12);
    expect(reversed.interpretation).toBe("deterioration");
  });
  it("unknown objective -> E_UNKNOWN_OBJECTIVE", () => {
    expect(unwrapError(compareObjective(vm, baseline, scenario, "nope")).code).toBe("E_UNKNOWN_OBJECTIVE");
  });
});

describe("public API surface (design section 4)", () => {
  it("exports what the interface binds to, and no internals", () => {
    const names = Object.keys(publicApi);
    for (const name of ["parseModel", "validateModel", "checkSelection", "simulate", "computeMetric", "compareScenarios", "nominalParameterValues", "deriveGraph", "selectionCost"]) {
      expect(names).toContain(name);
    }
    for (const internal of ["CoreFailure", "ok", "err", "topologicalOrder", "extractEdges", "evaluate"]) {
      expect(names).not.toContain(internal);
    }
  });
});
