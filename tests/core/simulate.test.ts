/**
 * Deterministic simulation tests.
 * Coverage: benchmarks A1, A2, A4, A5, A6, B, C, CB, D; conservation; timeStep independence;
 * properties: determinism, order independence, closed form (D), conservation (A).
 *
 * Arithmetic notes embedded as comments; all expected values from VERIFICATION_BENCHMARKS.md.
 */

import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { validateModel } from "../../src/core/schema.ts";
import { simulate } from "../../src/core/simulate.ts";
import { aggregateMetric } from "../../src/core/metrics.ts";
import type { Model } from "../../src/core/types.ts";

function loadModel(name: string): ReturnType<typeof validateModel> {
  const path = resolve(__dirname, "fixtures", `${name}.json`);
  const raw: Model = JSON.parse(readFileSync(path, "utf-8"));
  return validateModel(raw);
}

// nearlyEqual helper: |a - b| ≤ 1e-9 * max(1, |b|) (used in D closed-form test below)
function nearlyEqual(a: number, b: number): boolean {
  return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
}
void nearlyEqual; // suppress unused warning - used directly in the closed-form test

describe("simulation: Benchmark A1 (demand=10, cap=6, H=3)", () => {
  const vm = loadModel("benchmark-a");

  it("validates", () => {
    expect(vm.ok).toBe(true);
  });

  it("A1: backlog = [4, 8, 12], served = [6, 6, 6], load = [10, 14, 18]", () => {
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const result = simulate(vm.value);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("expected ok, got " + JSON.stringify(result.error));

    // load(1) = backlog0 + demand = 0 + 10 = 10
    // served(1) = min(10, 6) = 6
    // backlog(1) = 10 - 6 = 4
    // load(2) = 4 + 10 = 14
    // served(2) = min(14, 6) = 6
    // backlog(2) = 14 - 6 = 8
    // load(3) = 8 + 10 = 18
    // served(3) = min(18, 6) = 6
    // backlog(3) = 18 - 6 = 12
    expect(result.value.series["backlog"]).toEqual([4, 8, 12]);
    expect(result.value.series["served"]).toEqual([6, 6, 6]);
    expect(result.value.series["load"]).toEqual([10, 14, 18]);
  });

  it("A4: conservation: Σ demand(30) = Σ served(18) + backlog_H(12) - backlog_0(0)", () => {
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const result = simulate(vm.value);
    if (!result.ok) throw new Error("expected ok, got " + JSON.stringify(result.error));
    const sumDemand = aggregateMetric(result.value.series["demand"]!, "sum"); // 30
    const sumServed = aggregateMetric(result.value.series["served"]!, "sum"); // 18
    const finalBacklog = result.value.series["backlog"]![2]; // 12
    const initialBacklog = result.value.initial["backlog"]; // 0
    expect(sumDemand).toBe(sumServed + finalBacklog - initialBacklog);
  });

  it("A5: backlog-time = 4 + 8 + 12 = 24 request-ticks", () => {
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const result = simulate(vm.value);
    if (!result.ok) throw new Error("expected ok, got " + JSON.stringify(result.error));
    const backlogTime = aggregateMetric(result.value.series["backlog"]!, "sum");
    expect(backlogTime).toBe(24);
  });

  it("produces ticks [1, 2, 3] and initial for states only", () => {
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const result = simulate(vm.value);
    if (!result.ok) throw new Error("expected ok, got " + JSON.stringify(result.error));
    expect(result.value.ticks).toEqual([1, 2, 3]);
    expect(result.value.initial["backlog"]).toBe(0);
    expect(result.value.initial["load"]).toBeUndefined();
    expect(result.value.initial["demand"]).toBeUndefined();
  });
});

describe("simulation: Benchmark A2 (demand=10, cap=10, H=3)", () => {
  it("A2: backlog = [0, 0, 0], served = [10, 10, 10]", () => {
    // Use the scale_to_10 intervention which sets capacity=10 for the whole horizon
    const vm = loadModel("benchmark-a");
    expect(vm.ok).toBe(true);
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const result = simulate(vm.value, { selection: ["scale_to_10"] });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("expected ok, got " + JSON.stringify(result.error));
    expect(result.value.series["backlog"]).toEqual([0, 0, 0]);
    expect(result.value.series["served"]).toEqual([10, 10, 10]);
  });
});

describe("simulation: Benchmark A6 (drain: backlog=12, demand=6, cap=10, H=3)", () => {
  it("A6: backlog drains from 12 to [8, 4, 0]", () => {
    // Need a model with demand=6, cap=10, initial backlog=12.
    // Build it from scratch as a JSON object.
    const rawA6: Model = {
      schemaVersion: "1.0",
      id: "queue_drain",
      name: "Drain benchmark",
      timeStep: { value: 1, unit: "tick" },
      horizon: 3,
      variables: [
        {
          id: "demand",
          type: "parameter",
          label: "Demand",
          unit: "req/tick",
          source: { kind: "assumption", note: "A6 drain" },
          bounds: { min: 0 },
          distribution: { kind: "fixed", value: 6 },
        },
        {
          id: "capacity",
          type: "parameter",
          label: "Capacity",
          unit: "req/tick",
          source: { kind: "assumption", note: "A6 drain" },
          bounds: { min: 0 },
          distribution: { kind: "fixed", value: 10 },
        },
        {
          id: "load",
          type: "derived",
          label: "Load",
          unit: "req",
          source: { kind: "assumption", note: "" },
          expr: { op: "add", args: [{ op: "prev", id: "backlog" }, { op: "ref", id: "demand" }] },
        },
        {
          id: "served",
          type: "derived",
          label: "Served",
          unit: "req/tick",
          source: { kind: "assumption", note: "" },
          expr: { op: "min", args: [{ op: "ref", id: "load" }, { op: "ref", id: "capacity" }] },
        },
        {
          id: "backlog",
          type: "state",
          label: "Backlog",
          unit: "req",
          initial: 12, // A6: start with 12
          source: { kind: "assumption", note: "" },
          bounds: { min: 0 },
          expr: { op: "sub", args: [{ op: "ref", id: "load" }, { op: "ref", id: "served" }] },
        },
      ],
      interventions: [],
      objectives: [{ id: "final_backlog", variable: "backlog", aggregate: "final", direction: "minimize" }],
      constraints: [],
    };

    const vm = validateModel(rawA6);
    expect(vm.ok).toBe(true);
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const result = simulate(vm.value);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("expected ok, got " + JSON.stringify(result.error));
    // load(1)=12+6=18; served=min(18,10)=10; backlog=18-10=8
    // load(2)=8+6=14; served=min(14,10)=10; backlog=14-10=4
    // load(3)=4+6=10; served=min(10,10)=10; backlog=10-10=0
    expect(result.value.series["backlog"]).toEqual([8, 4, 0]);
  });
});

describe("simulation: Benchmark B (delayed autoscaling)", () => {
  it("B: backlog [4,8,8,4,0,0,0,0], replicas [3,5,7,7,7,7,7,7]", () => {
    const vm = loadModel("benchmark-b");
    expect(vm.ok).toBe(true);
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const result = simulate(vm.value);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("expected ok, got " + JSON.stringify(result.error));
    expect(result.value.series["backlog"]).toEqual([4, 8, 8, 4, 0, 0, 0, 0]);
    expect(result.value.series["replicas"]).toEqual([3, 5, 7, 7, 7, 7, 7, 7]);
    // overshoot: 7 replicas where 5 suffice
  });

  it("B: conservation Σ demand 80 = Σ served 80 + 0 - 0", () => {
    const vm = loadModel("benchmark-b");
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const result = simulate(vm.value);
    if (!result.ok) throw new Error("expected ok, got " + JSON.stringify(result.error));
    const sumDemand = aggregateMetric(result.value.series["demand"]!, "sum");
    const sumServed = aggregateMetric(result.value.series["served"]!, "sum");
    expect(sumDemand).toBe(sumServed); // initial backlog 0, final backlog 0
  });
});

describe("simulation: Benchmark C (retry storm)", () => {
  it("C: failed = [2, 6, 14, 30]", () => {
    // t1: offered=10, served=min(10,8)=8, failed=2
    // t2: offered=10+2*2=14, served=8, failed=6
    // t3: offered=10+2*6=22, served=8, failed=14
    // t4: offered=10+2*14=38, served=8, failed=30
    const vm = loadModel("benchmark-c");
    expect(vm.ok).toBe(true);
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const result = simulate(vm.value);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("expected ok, got " + JSON.stringify(result.error));
    expect(result.value.series["failed"]).toEqual([2, 6, 14, 30]);
  });
});

describe("simulation: Benchmark CB (circuit breaker, period-2)", () => {
  it("CB: alternates with period 2 — open cycles [0,0,1,0]", () => {
    // t1: open=gt(0,5)=0; offered=10+2*0=10; served=min(10,8)=8; failed=2
    // t2: open=gt(2,5)=0; offered=10+2*2=14; served=8; failed=6
    // t3: open=gt(6,5)=1; offered=10; served=min(10,8)=8; failed=2
    // t4: open=gt(2,5)=0; offered=14; served=8; failed=6
    const vm = loadModel("benchmark-cb");
    expect(vm.ok).toBe(true);
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const result = simulate(vm.value);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("expected ok, got " + JSON.stringify(result.error));
    expect(result.value.series["open"]).toEqual([0, 0, 1, 0]);
    expect(result.value.series["failed"]).toEqual([2, 6, 2, 6]);
  });
});

describe("simulation: Benchmark D (goal-seeking autoscaler)", () => {
  it("D: replicas = [6, 8, 9, 9.5]", () => {
    // x0=2, target=10, gain=0.5
    // t1: x = 2 + 0.5*(10-2) = 2 + 4 = 6
    // t2: x = 6 + 0.5*(10-6) = 6 + 2 = 8
    // t3: x = 8 + 0.5*(10-8) = 8 + 1 = 9
    // t4: x = 9 + 0.5*(10-9) = 9 + 0.5 = 9.5
    const vm = loadModel("benchmark-d");
    expect(vm.ok).toBe(true);
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const result = simulate(vm.value);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("expected ok, got " + JSON.stringify(result.error));
    expect(result.value.series["replicas"]).toEqual([6, 8, 9, 9.5]);
  });

  it("D: closed form replicas_t = target - (target - x0)(1 - gain)^t, matches to 1e-12 for t=1..20", () => {
    const raw: Model = JSON.parse(readFileSync(resolve(__dirname, "fixtures", "benchmark-d.json"), "utf-8"));
    const extended = { ...raw, horizon: 20 } as Model;
    const vm = validateModel(extended);
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const result = simulate(vm.value);
    if (!result.ok) throw new Error("expected ok, got " + JSON.stringify(result.error));
    const target = 10;
    const x0 = 2;
    const gain = 0.5;
    for (let t = 1; t <= 20; t++) {
      const expected = target - (target - x0) * Math.pow(1 - gain, t);
      const actual = result.value.series["replicas"]![t - 1];
      expect(Math.abs(actual - expected)).toBeLessThanOrEqual(1e-12);
    }
  });
});

describe("simulation: timeStep change leaves series bit-identical", () => {
  it("timeStep metadata change doesn't affect series", () => {
    const raw1: Model = JSON.parse(readFileSync(resolve(__dirname, "fixtures", "benchmark-a.json"), "utf-8"));
    const raw2: Model = { ...raw1, timeStep: { value: 5, unit: "minute" as const } };

    const vm1 = validateModel(raw1);
    const vm2 = validateModel(raw2);
    if (!vm1.ok || !vm2.ok) throw new Error("expected both results to be ok");

    const r1 = simulate(vm1.value);
    const r2 = simulate(vm2.value);
    if (!r1.ok || !r2.ok) throw new Error("expected both results to be ok");

    expect(r1.value.series["backlog"]).toEqual(r2.value.series["backlog"]);
  });
});

describe("simulation: determinism", () => {
  it("two runs produce identical series", () => {
    const vm = loadModel("benchmark-a");
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const r1 = simulate(vm.value);
    const r2 = simulate(vm.value);
    if (!r1.ok || !r2.ok) throw new Error("expected both results to be ok");
    expect(r1.value.series).toEqual(r2.value.series);
  });
});

describe("simulation: declaration order independence", () => {
  it("shuffled variables array gives same series", () => {
    const raw: Model = JSON.parse(readFileSync(resolve(__dirname, "fixtures", "benchmark-a.json"), "utf-8"));
    const reversed: Model = { ...raw, variables: [...raw.variables].reverse() };

    const vm1 = validateModel(raw);
    const vm2 = validateModel(reversed);
    if (!vm1.ok || !vm2.ok) throw new Error("expected both results to be ok");

    const r1 = simulate(vm1.value);
    const r2 = simulate(vm2.value);
    if (!r1.ok || !r2.ok) throw new Error("expected both results to be ok");

    expect(r1.value.series["backlog"]).toEqual(r2.value.series["backlog"]);
    expect(r1.value.series["served"]).toEqual(r2.value.series["served"]);
  });
});
