/**
 * Cross-check between the optimiser and the Monte Carlo study (R10.9, AC-6.2).
 *
 * Why: both use common random numbers keyed by (seed, run). If they ever drew different inputs,
 * the "do nothing" candidate of an optimisation would disagree with the baseline of a study on
 * the same seed, and the two screens of the product would contradict each other.
 */

import { describe, it, expect } from "vitest";
import { validateModel, optimize, runMonteCarlo } from "../../src/core/index.ts";
import { fixture, unwrap } from "./helpers.ts";

describe("optimiser under uncertainty agrees with a standalone Monte Carlo study", () => {
  it("gives the same mean and percentiles for every feasible single intervention and the baseline", () => {
    const raw = fixture("bm-a");
    raw.variables.find((v: { id: string }) => v.id === "demand").distribution = { kind: "uniform", min: 8, max: 12 };
    const model = unwrap(validateModel(raw));
    const config = { seed: 20261204, runs: 200 };

    const optimisation = unwrap(optimize(model, { objectiveId: "request_ticks", uncertainty: config }));
    const scored = optimisation.candidates.filter((c) => c.status === "feasible" && c.interventionIds.length <= 1);
    expect(scored.some((c) => c.index === 0)).toBe(true);
    expect(scored.length).toBeGreaterThan(1);

    const study = unwrap(
      runMonteCarlo(model, {
        ...config,
        scenarios: scored.filter((c) => c.index !== 0).map((c) => ({ id: "s" + c.index, selection: c.interventionIds })),
      }),
    );
    for (const candidate of scored) {
      const id = candidate.index === 0 ? "baseline" : "s" + candidate.index;
      const scenario = study.scenarios.find((s) => s.scenarioId === id)!;
      expect(scenario.validRuns).toBe(config.runs);
      // Same runs, same order, same arithmetic: identical bits, not merely close.
      expect(candidate.objective).toBe(scenario.metrics[0].mean);
      expect(candidate.spread).toEqual(scenario.metrics[0].quantiles);
    }
  });
});

describe("runner-up comparison never over-claims (optimiser audit OA-1)", () => {
  it("is not distinguishable when the winner ranks first on cost with an equal score key", () => {
    const raw = fixture("bm-a");
    raw.variables.find((v: { id: string }) => v.id === "demand").distribution = { kind: "uniform", min: 8, max: 12 };
    // A near-identical, slightly dearer copy of one intervention: same score key, tiny real difference.
    raw.interventions.push({
      id: "faster_twin",
      label: "Faster instance, near copy",
      target: "per_instance",
      value: 4 + 1e-10,
      costCents: 30001,
    });
    const model = unwrap(validateModel(raw));
    const result = unwrap(
      optimize(model, {
        objectiveId: "request_ticks",
        candidateIds: ["faster_instance", "faster_twin"],
        uncertainty: { seed: 7, runs: 100 },
      }),
    );
    const [first, second] = result.ranking.map((i) => result.candidates[i]);
    expect(first.interventionIds).toEqual(["faster_instance"]);
    expect(second.interventionIds).toEqual(["faster_twin"]);
    expect(first.scoreKey).toBe(second.scoreKey);
    // The difference is real but far below the objective resolution; cost decided the ranking.
    expect(result.runnerUp!.meanDifference).not.toBe(0);
    expect(result.runnerUp!.distinguishable).toBe(false);
  });

  it("rejects a candidate whose objective overflows as non_finite_metric", () => {
    const raw = fixture("bm-b");
    const big = { op: "lit", value: 1e15 };
    raw.variables.push({
      id: "huge",
      type: "derived",
      label: "Huge",
      unit: "u",
      source: { kind: "assumption", note: "Synthetic fixture" },
      // 1e15^20 * 1e8 = 1e308: finite on every tick, but its sum over the horizon is not.
      expr: { op: "mul", args: [...Array.from({ length: 20 }, () => big), { op: "lit", value: 1e8 }] },
    });
    raw.objectives.push({ id: "overflow", variable: "huge", aggregate: "sum", direction: "minimize" });
    const model = unwrap(validateModel(raw));
    const result = unwrap(optimize(model, { objectiveId: "overflow" }));
    const simulated = result.candidates.filter((c) => c.reason !== "over_budget" && c.reason !== "conflicting_override");
    expect(simulated.length).toBeGreaterThan(0);
    for (const c of simulated) expect(c.reason).toBe("non_finite_metric");
    expect(result.selected).toBeNull();
  });
});
