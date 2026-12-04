/**
 * Tests for the two workload safeguards added after the security review: the work estimate counts
 * every variable (not only expression nodes), and objectives and constraints are bounded.
 * Each test builds a synthetic model; nothing here is a real-world model.
 */

import { describe, it, expect } from "vitest";
import { createMonteCarloStudy, runMonteCarlo, optimize, parseModel, LIMITS } from "../../src/core/index.ts";
import { workPerTick } from "../../src/core/workload.ts";
import { fixture, unwrap, unwrapError, validFixture } from "./helpers.ts";
import { validateModel } from "../../src/core/schema.ts";

const SRC = { kind: "assumption", note: "Synthetic fixture" };

/** A model of `count` uniform parameters p0..p(count-1) only: no expression nodes at all. */
function parameterOnly(count: number, horizon: number, extra: Record<string, unknown> = {}): Record<string, any> {
  return {
    schemaVersion: "1.0",
    id: "param_only",
    name: "Parameter-only synthetic model",
    timeStep: { value: 1, unit: "tick" },
    horizon,
    variables: Array.from({ length: count }, (_, i) => ({
      id: "p" + i,
      type: "parameter",
      label: "Parameter " + i,
      unit: "u",
      source: SRC,
      distribution: { kind: "uniform", min: 0, max: 10 },
    })),
    interventions: [],
    objectives: [{ id: "o0", variable: "p0", aggregate: "sum", direction: "minimize" }],
    constraints: [],
    ...extra,
  };
}

describe("work estimate counts variables as well as nodes (defect 2)", () => {
  it("refuses a 200-parameter, horizon-1000, 1000-run study before any run", () => {
    const model = unwrap(validateModel(parameterOnly(200, 1000)));
    expect(model.totalAstNodes).toBe(0);
    const error = unwrapError(createMonteCarloStudy(model, { seed: 1, runs: 1000 }));
    expect(error.code).toBe("E_LIMIT_EXCEEDED");
    expect(error.details).toMatchObject({
      limit: "monteCarloWork",
      value: 200_000_000,
      max: LIMITS.WORK_BUDGET,
      scenarios: 1,
      runs: 1000,
      horizon: 1000,
      astNodes: 0,
      variables: 200,
      workPerTick: 200,
    });
    expect(unwrapError(runMonteCarlo(model, { seed: 1, runs: 1000 })).details.limit).toBe("monteCarloWork");
  });

  it("accepts the same model under the cap and returns statistics", () => {
    const model = unwrap(validateModel(parameterOnly(200, 10)));
    const result = unwrap(runMonteCarlo(model, { seed: 1, runs: 100 }));
    expect(result.scenarios[0].metrics).toHaveLength(1);
  });

  it("refuses an optimiser search over the cap and runs one under it", () => {
    const interventions = [0, 1, 2].map((i) => ({
      id: "i" + i,
      label: "Intervention " + i,
      target: "p" + i,
      value: 5,
      costCents: 100,
    }));
    const big = unwrap(validateModel(parameterOnly(200, 1000, { interventions })));
    // 8 candidates + 2 comparison runs, x 100 runs x 1000 ticks x 200 = 2e8 > 5e7.
    const error = unwrapError(optimize(big, { objectiveId: "o0", uncertainty: { seed: 1, runs: 100 } }));
    expect(error.code).toBe("E_LIMIT_EXCEEDED");
    expect(error.details).toMatchObject({
      limit: "optimizerWork",
      value: 200_000_000,
      max: LIMITS.WORK_BUDGET,
      totalAstNodes: 0,
      variables: 200,
      workPerTick: 200,
    });

    const small = unwrap(validateModel(parameterOnly(200, 10, { interventions })));
    const result = unwrap(optimize(small, { objectiveId: "o0", uncertainty: { seed: 1, runs: 100 } }));
    expect(result.caps.workUnits).toBe(10 * 100 * 10 * 200);
  });
});

describe("workPerTick", () => {
  it("equals the node count when nodes >= variables (bm-a: 19 nodes, 9 variables)", () => {
    const model = validFixture("bm-a");
    expect(model.totalAstNodes).toBeGreaterThanOrEqual(model.model.variables.length);
    expect(workPerTick(model)).toBe(model.totalAstNodes);
  });

  it("equals the variable count when it is larger (parameters only)", () => {
    const model = unwrap(validateModel(parameterOnly(11, 3)));
    expect(workPerTick(model)).toBe(11);
  });

  it("never goes below the minimum, so a tiny model cannot hide its fixed per-tick cost", () => {
    const model = unwrap(validateModel(parameterOnly(1, 1000)));
    expect(workPerTick(model)).toBe(LIMITS.WORK_PER_TICK_MIN);
    // Independent audit W1: one parameter, many scenarios, at the old estimate's cap ran 21.4 s.
    // 7 scenarios + baseline x 1000 runs x 1000 ticks x 8 = 6.4e7 > 5e7.
    const scenarios = Array.from({ length: 7 }, (_, i) => ({ id: "s" + i, selection: [] }));
    const error = unwrapError(createMonteCarloStudy(model, { seed: 1, runs: 1000, scenarios }));
    expect(error.details).toMatchObject({
      limit: "monteCarloWork",
      value: 64_000_000,
      astNodes: 0,
      variables: 1,
      workPerTick: LIMITS.WORK_PER_TICK_MIN,
    });
  });

  it("equals the variable count with one-node derived variables (nodes < variables)", () => {
    const raw = parameterOnly(1, 3);
    raw.variables.push({
      id: "d0",
      type: "derived",
      label: "Derived",
      unit: "u",
      source: SRC,
      expr: { op: "ref", id: "p0" },
    });
    for (let i = 1; i < 12; i++) raw.variables.push({ ...raw.variables[1], id: "d" + i });
    const model = unwrap(validateModel(raw));
    expect(model.totalAstNodes).toBe(12);
    expect(workPerTick(model)).toBe(13);
  });
});

describe("objectives and constraints are bounded (defect 1)", () => {
  const objectives = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ id: "o" + i, variable: "p0", aggregate: "sum", direction: "minimize" }));
  const constraints = (n: number) =>
    Array.from({ length: n }, () => ({ kind: "metricBound", variable: "p0", aggregate: "sum", max: 1000 }));

  it("refuses 33 objectives at load and accepts 32, tracking 32 by default", () => {
    const error = unwrapError(parseModel(JSON.stringify(parameterOnly(2, 3, { objectives: objectives(33) }))));
    expect(error.code).toBe("E_LIMIT_EXCEEDED");
    expect(error.details).toMatchObject({ limit: "objectives", value: 33, max: LIMITS.OBJECTIVES });

    const model = unwrap(parseModel(JSON.stringify(parameterOnly(2, 3, { objectives: objectives(32) }))));
    const result = unwrap(runMonteCarlo(model, { seed: 1, runs: 100 }));
    expect(result.scenarios[0].metrics).toHaveLength(32);
  });

  it("refuses 33 constraints at load and accepts 32", () => {
    const error = unwrapError(parseModel(JSON.stringify(parameterOnly(2, 3, { constraints: constraints(33) }))));
    expect(error.code).toBe("E_LIMIT_EXCEEDED");
    expect(error.details).toMatchObject({ limit: "constraints", value: 33, max: LIMITS.CONSTRAINTS });
    // 32 metric bounds are accepted and really evaluated: every candidate reports all of them.
    const interventions = [{ id: "i0", label: "Intervention", target: "p1", value: 5, costCents: 100 }];
    const model = unwrap(parseModel(JSON.stringify(parameterOnly(2, 3, { constraints: constraints(32), interventions }))));
    const result = unwrap(optimize(model, { objectiveId: "o0" }));
    expect(result.candidates).toHaveLength(2);
    expect(result.candidates.every((c) => c.status === "feasible")).toBe(true);
  });

  it("planStudy refuses an over-long default metric list even without parseModel", () => {
    const model = unwrap(validateModel(parameterOnly(2, 3)));
    const wide = { ...model, model: { ...model.model, objectives: objectives(33) } } as unknown as typeof model;
    const error = unwrapError(createMonteCarloStudy(wide, { seed: 1, runs: 100 }));
    expect(error.details).toMatchObject({ limit: "metrics", value: 33, max: LIMITS.STUDY_METRICS });
  });
});

describe("ordinary models keep their reported work figure", () => {
  it("bm-a: workUnits = evaluated x 1 x horizon x totalAstNodes", () => {
    const model = validFixture("bm-a");
    const result = unwrap(optimize(model, { objectiveId: "request_ticks" }));
    expect(result.caps.workUnits).toBe(result.caps.evaluatedCount * 1 * model.model.horizon * model.totalAstNodes);
    expect(result.caps.workUnits).toBeGreaterThan(0);
    expect(fixture("bm-a").horizon).toBe(model.model.horizon);
  });
});

describe("simulated runs per study are bounded (timing review)", () => {
  // A tiny model: its per-tick work is the minimum, so only the run limit can refuse these.
  const tiny = () => unwrap(validateModel(parameterOnly(2, 1)));
  const scenarios = (n: number) => Array.from({ length: n }, (_, i) => ({ id: "s" + i, selection: [] }));

  it("refuses a Monte Carlo study above 200,000 runs in all, before any run", () => {
    // 200 scenarios + baseline x 1000 runs = 201,000; work would be only 201,000 x 1 x 8.
    const error = unwrapError(createMonteCarloStudy(tiny(), { seed: 1, runs: 1000, scenarios: scenarios(200) }));
    expect(error.code).toBe("E_LIMIT_EXCEEDED");
    expect(error.details).toEqual({
      limit: "simulatedRuns",
      value: 201_000,
      max: LIMITS.SIMULATED_RUNS,
      scenarios: 201,
      runs: 1000,
    });
  });

  it("accepts a study exactly at the limit", () => {
    const session = unwrap(createMonteCarloStudy(tiny(), { seed: 1, runs: 1000, scenarios: scenarios(199) }));
    expect(session.total).toBeGreaterThan(0);
  });

  it("refuses an optimiser search above the limit and runs one under it", () => {
    const interventions = Array.from({ length: 12 }, (_, i) => ({
      id: "i" + String(i).padStart(2, "0"),
      label: "Intervention " + i,
      target: "p" + i,
      value: 5,
      costCents: 0,
    }));
    const model = unwrap(validateModel(parameterOnly(12, 1, { interventions })));
    // 4096 candidates + 2 comparison runs, x 100 runs = 409,800 simulated runs.
    const error = unwrapError(optimize(model, { objectiveId: "o0", uncertainty: { seed: 1, runs: 100 } }));
    expect(error.details).toMatchObject({ limit: "simulatedRuns", value: 409_800, simulatedCandidates: 4098, runs: 100 });
    // The deterministic search over the same 4096 candidates is one run each and still allowed.
    const result = unwrap(optimize(model, { objectiveId: "o0" }));
    expect(result.candidates).toHaveLength(4096);
  });
});
