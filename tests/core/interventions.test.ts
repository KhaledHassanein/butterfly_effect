/**
 * Intervention and comparison tests.
 * Coverage: MS §8.2 table (A3); window acceptance/rejection; identity intervention;
 * window locality; compareScenarios delta.
 */

import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { validateModel } from "../../src/core/schema.ts";
import { simulate } from "../../src/core/simulate.ts";
import { compareScenarios } from "../../src/core/compare.ts";
import type { Model, Intervention } from "../../src/core/types.ts";

function loadA(): ReturnType<typeof validateModel> {
  const path = resolve(__dirname, "fixtures", "benchmark-a.json");
  const raw: Model = JSON.parse(readFileSync(path, "utf-8"));
  return validateModel(raw);
}

describe("interventions: MS §8.2 table", () => {
  it("baseline: backlog [4, 8, 12]", () => {
    const vm = loadA();
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const r = simulate(vm.value);
    expect(r.ok).toBe(true);
    if (!r.ok) throw new Error("expected ok, got " + JSON.stringify(r.error));
    expect(r.value.series["backlog"]).toEqual([4, 8, 12]);
  });

  it("A3: capacity=10 at tick 2 only → backlog [4, 4, 8]", () => {
    // t1: cap=6 (intervention not yet active); backlog=4
    // t2: cap=10 (intervention active); load=4+10=14; served=min(14,10)=10; backlog=14-10=4
    // t3: cap=6 (intervention ended); load=4+10=14; served=min(14,6)=6; backlog=14-6=8
    const raw: Model = JSON.parse(readFileSync(resolve(__dirname, "fixtures", "benchmark-a.json"), "utf-8"));
    const capAt2: Intervention = {
      id: "cap_at_2",
      label: "Cap 10 at tick 2",
      target: "capacity",
      value: 10,
      start: 2,
      duration: 1,
      costCents: 0,
    };
    const model: Model = { ...raw, interventions: [...raw.interventions, capAt2] };
    const vm = validateModel(model);
    expect(vm.ok).toBe(true);
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const r = simulate(vm.value, { selection: ["cap_at_2"] });
    expect(r.ok).toBe(true);
    if (!r.ok) throw new Error("expected ok, got " + JSON.stringify(r.error));
    expect(r.value.series["backlog"]).toEqual([4, 4, 8]);
  });

  it("scale_to_10 (whole horizon): backlog [0, 0, 0]", () => {
    const vm = loadA();
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const r = simulate(vm.value, { selection: ["scale_to_10"] });
    expect(r.ok).toBe(true);
    if (!r.ok) throw new Error("expected ok, got " + JSON.stringify(r.error));
    expect(r.value.series["backlog"]).toEqual([0, 0, 0]);
  });

  it("intervention with same value as baseline: series identical", () => {
    // capacity is already 6; "set capacity to 6" is an identity intervention
    const raw: Model = JSON.parse(readFileSync(resolve(__dirname, "fixtures", "benchmark-a.json"), "utf-8"));
    const noOp: Intervention = {
      id: "cap_6_identity",
      label: "Capacity stays at 6",
      target: "capacity",
      value: 6,
      costCents: 0,
    };
    const model: Model = { ...raw, interventions: [...raw.interventions, noOp] };
    const vm = validateModel(model);
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const baseline = simulate(vm.value);
    const withIntervention = simulate(vm.value, { selection: ["cap_6_identity"] });
    if (!baseline.ok || !withIntervention.ok) throw new Error("expected both results to be ok");
    expect(withIntervention.value.series["backlog"]).toEqual(baseline.value.series["backlog"]);
    expect(withIntervention.value.series["served"]).toEqual(baseline.value.series["served"]);
  });
});

describe("interventions: window validation", () => {
  it("disjoint windows on same parameter are accepted", () => {
    const raw: Model = JSON.parse(readFileSync(resolve(__dirname, "fixtures", "benchmark-a.json"), "utf-8"));
    const iv1: Intervention = { id: "cap_t1", label: "t1", target: "capacity", value: 10, start: 1, duration: 1, costCents: 0 };
    const iv2: Intervention = { id: "cap_t3", label: "t3", target: "capacity", value: 8, start: 3, duration: 1, costCents: 0 };
    const model: Model = { ...raw, interventions: [iv1, iv2] };
    const vm = validateModel(model);
    expect(vm.ok).toBe(true);
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));

    // Disjoint windows: both selected, no conflict
    const r = simulate(vm.value, { selection: ["cap_t1", "cap_t3"] });
    expect(r.ok).toBe(true);
  });

  it("overlapping windows on same parameter rejected in selection", () => {
    const raw: Model = JSON.parse(readFileSync(resolve(__dirname, "fixtures", "benchmark-a.json"), "utf-8"));
    const iv1: Intervention = { id: "cap_full", label: "full", target: "capacity", value: 10, costCents: 0 };
    const iv2: Intervention = { id: "cap_t2", label: "t2", target: "capacity", value: 8, start: 2, duration: 1, costCents: 0 };
    const model: Model = { ...raw, interventions: [iv1, iv2] };
    const vm = validateModel(model);
    expect(vm.ok).toBe(true); // accepted at load (F13)
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));

    const r = simulate(vm.value, { selection: ["cap_full", "cap_t2"] });
    expect(r.ok).toBe(false);
    if (r.ok) throw new Error("expected an error, got ok");
    expect(r.error.code).toBe("E_INTERVENTION_CONFLICT");
  });

  it("duration extends beyond horizon: truncated, no error", () => {
    const raw: Model = JSON.parse(readFileSync(resolve(__dirname, "fixtures", "benchmark-a.json"), "utf-8"));
    const bigDuration: Intervention = {
      id: "cap_long",
      label: "long",
      target: "capacity",
      value: 10,
      start: 2,
      duration: 1000,
      costCents: 0,
    };
    const model: Model = { ...raw, interventions: [...raw.interventions, bigDuration] };
    const vm = validateModel(model);
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const r = simulate(vm.value, { selection: ["cap_long"] });
    expect(r.ok).toBe(true);
  });
});

describe("compareScenarios: delta", () => {
  it("baseline selection returns zero delta everywhere", () => {
    const vm = loadA();
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const r = compareScenarios(vm.value, []);
    expect(r.ok).toBe(true);
    if (!r.ok) throw new Error("expected ok, got " + JSON.stringify(r.error));
    for (const id of Object.keys(r.value.delta)) {
      for (const d of r.value.delta[id]) {
        expect(d).toBe(0);
      }
    }
  });

  it("scale_to_10 reduces backlog and reports objectives", () => {
    const vm = loadA();
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const r = compareScenarios(vm.value, ["scale_to_10"]);
    expect(r.ok).toBe(true);
    if (!r.ok) throw new Error("expected ok, got " + JSON.stringify(r.error));
    // Scenario backlog [0,0,0] vs baseline [4,8,12]: delta [-4,-8,-12]
    expect(r.value.delta["backlog"]).toEqual([-4, -8, -12]);
    const obj = r.value.objectives[0];
    expect(obj.baseline).toBe(12); // final
    expect(obj.scenario).toBe(0);
    expect(obj.difference).toBe(-12);
  });
});
