/**
 * Tests for selection cost and metric comparison utilities (CP1 frontend API).
 * Coverage: total cost, duplicate deduplication, unknown intervention rejection,
 * absolute/relative metrics, zero baseline, negative baseline, objective direction.
 */

import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { validateModel } from "../../src/core/schema.ts";
import {
  selectionCost,
  metricAbsoluteDiff,
  metricRelativePct,
  interpretChange,
  compareMetric,
} from "../../src/core/selection.ts";
import type { Model } from "../../src/core/types.ts";

function loadA(): ReturnType<typeof validateModel> {
  const path = resolve(__dirname, "fixtures", "benchmark-a.json");
  const raw: Model = JSON.parse(readFileSync(path, "utf-8"));
  return validateModel(raw);
}

describe("selectionCost", () => {
  it("empty selection costs zero", () => {
    const vm = loadA();
    if (!vm.ok) throw new Error("fixture must validate");
    const result = selectionCost(vm.value, []);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("expected ok, got " + JSON.stringify(result.error));
    expect(result.value).toBe(0);
  });

  it("single intervention: scale_to_10 costs 5000", () => {
    const vm = loadA();
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const result = selectionCost(vm.value, ["scale_to_10"]);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("expected ok, got " + JSON.stringify(result.error));
    expect(result.value).toBe(5000);
  });

  it("duplicate ids are deduplicated: [scale_to_10, scale_to_10] costs 5000, not 10000", () => {
    const vm = loadA();
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const result = selectionCost(vm.value, ["scale_to_10", "scale_to_10"]);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("expected ok, got " + JSON.stringify(result.error));
    expect(result.value).toBe(5000);
  });

  it("unknown intervention id returns E_UNKNOWN_INTERVENTION", () => {
    const vm = loadA();
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const result = selectionCost(vm.value, ["not_a_real_intervention"]);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected an error, got ok");
    expect(result.error.code).toBe("E_UNKNOWN_INTERVENTION");
  });

  it("mixed known and unknown: error on unknown", () => {
    const vm = loadA();
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const result = selectionCost(vm.value, ["bogus_id", "scale_to_10"]);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected an error, got ok");
    expect(result.error.code).toBe("E_UNKNOWN_INTERVENTION");
  });
});

describe("metricAbsoluteDiff", () => {
  it("scenario higher: [10, 20, 30] final vs [10, 15, 25] final → +5", () => {
    const baseline = [10, 15, 25];
    const scenario = [10, 20, 30];
    expect(metricAbsoluteDiff(baseline, scenario, "final")).toBe(5);
  });

  it("scenario lower: [10, 20, 15] final vs [10, 20, 20] final → -5", () => {
    const baseline = [10, 20, 20];
    const scenario = [10, 20, 15];
    expect(metricAbsoluteDiff(baseline, scenario, "final")).toBe(-5);
  });

  it("no change: [5, 10] final vs [3, 10] final → 0", () => {
    const baseline = [3, 10];
    const scenario = [5, 10];
    expect(metricAbsoluteDiff(baseline, scenario, "final")).toBe(0);
  });

  it("sum: [2, 3, 5] sum vs [1, 2, 4] sum → (10 - 7) = +3", () => {
    const baseline = [1, 2, 4];
    const scenario = [2, 3, 5];
    expect(metricAbsoluteDiff(baseline, scenario, "sum")).toBe(3);
  });
});

describe("metricRelativePct", () => {
  it("positive baseline: [10] final → [15] final: +50%", () => {
    const baseline = [10];
    const scenario = [15];
    expect(metricRelativePct(baseline, scenario, "final")).toBe(50);
  });

  it("negative baseline: [-10] final → [-15] final: -50%", () => {
    const baseline = [-10];
    const scenario = [-15];
    expect(metricRelativePct(baseline, scenario, "final")).toBe(-50);
  });

  it("zero baseline returns null, not Infinity or NaN", () => {
    const baseline = [0, 0, 0];
    const scenario = [5, 10, 15];
    expect(metricRelativePct(baseline, scenario, "sum")).toBe(null);
  });

  it("scenario equals baseline: 0% change", () => {
    const baseline = [3, 7, 2];
    const scenario = [3, 7, 2];
    expect(metricRelativePct(baseline, scenario, "sum")).toBe(0);
  });

  it("reduction: [100] → [80]: -20%", () => {
    const baseline = [100];
    const scenario = [80];
    expect(metricRelativePct(baseline, scenario, "final")).toBe(-20);
  });
});

describe("interpretChange", () => {
  it("minimize: lower is improvement", () => {
    const baseline = [10, 20, 30]; // sum 60
    const scenario = [5, 15, 20]; // sum 40
    expect(interpretChange(baseline, scenario, "sum", "minimize")).toBe("improvement");
  });

  it("minimize: higher is deterioration", () => {
    const baseline = [10, 20, 30]; // sum 60
    const scenario = [15, 25, 40]; // sum 80
    expect(interpretChange(baseline, scenario, "sum", "minimize")).toBe("deterioration");
  });

  it("maximize: higher is improvement", () => {
    const baseline = [10];
    const scenario = [15];
    expect(interpretChange(baseline, scenario, "final", "maximize")).toBe("improvement");
  });

  it("maximize: lower is deterioration", () => {
    const baseline = [10];
    const scenario = [5];
    expect(interpretChange(baseline, scenario, "final", "maximize")).toBe("deterioration");
  });

  it("no change: diff = 0", () => {
    const baseline = [3, 7];
    const scenario = [5, 5];
    expect(interpretChange(baseline, scenario, "sum", "minimize")).toBe("no change");
  });
});

describe("compareMetric", () => {
  it("full comparison: minimize, negative change, improvement", () => {
    const baseline = [10, 20, 30]; // sum 60
    const scenario = [5, 15, 20]; // sum 40
    const result = compareMetric(baseline, scenario, "sum", "minimize");
    expect(result.baselineValue).toBe(60);
    expect(result.scenarioValue).toBe(40);
    expect(result.absoluteDiff).toBe(-20);
    expect(result.relativePct).toBe((100 * -20) / 60);
    expect(result.interpretation).toBe("improvement");
  });

  it("full comparison: maximize, positive change, improvement", () => {
    const baseline = [10];
    const scenario = [15];
    const result = compareMetric(baseline, scenario, "final", "maximize");
    expect(result.baselineValue).toBe(10);
    expect(result.scenarioValue).toBe(15);
    expect(result.absoluteDiff).toBe(5);
    expect(result.relativePct).toBe(50);
    expect(result.interpretation).toBe("improvement");
  });

  it("zero baseline: relativePct is null, interpretation from sign", () => {
    const baseline = [0, 0];
    const scenario = [5, 10];
    const result = compareMetric(baseline, scenario, "sum", "minimize");
    expect(result.baselineValue).toBe(0);
    expect(result.scenarioValue).toBe(15);
    expect(result.absoluteDiff).toBe(15);
    expect(result.relativePct).toBe(null);
    // For minimize, +15 is deterioration
    expect(result.interpretation).toBe("deterioration");
  });

  it("negative baseline: sign is correct", () => {
    const baseline = [-10];
    const scenario = [-15];
    const result = compareMetric(baseline, scenario, "final", "minimize");
    expect(result.baselineValue).toBe(-10);
    expect(result.scenarioValue).toBe(-15);
    expect(result.absoluteDiff).toBe(-5);
    // |baseline| = 10; relativePct = 100 * (-5) / 10 = -50%
    expect(result.relativePct).toBe(-50);
    // minimize, diff < 0 → improvement
    expect(result.interpretation).toBe("improvement");
  });
});
