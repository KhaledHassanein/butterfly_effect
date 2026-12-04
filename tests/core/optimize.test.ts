/**
 * Tests for src/core/optimize.ts: benchmarks BM-A to BM-D, configuration checks, caps, uncertainty
 * mode and the fast-check properties of VERIFICATION_BENCHMARKS.md (VB) §5.8 to §5.10.
 *
 * Every expected benchmark value is a literal copied from OPTIMIZATION_METHODS.md (OPT) §8, with
 * the section cited. Nothing expected here was produced by running the engine.
 */

import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { validateModel } from "../../src/core/schema.ts";
import type { ValidatedModel } from "../../src/core/schema.ts";
import { createOptimization, optimize } from "../../src/core/optimize.ts";
import type { OptimizationConfig, OptimizationResult } from "../../src/core/optimize.ts";
import type { CandidateRecord } from "../../src/core/enumerate.ts";
import { createRunSampler } from "../../src/core/sampling.ts";
import { checkSelection } from "../../src/core/interventions.ts";
import { simulate } from "../../src/core/simulate.ts";
import { computeMetric } from "../../src/core/metrics.ts";
import { fixture, nearlyEqual, unwrap, unwrapError, validFixture } from "./helpers.ts";

/** Expected row: [status or rejection reason, cost, J (null when not simulated or not scored)]. */
type Row = [string, number, number | null];

function statusOf(c: CandidateRecord): string {
  return c.status === "rejected" ? c.reason! : c.status;
}

/** Candidates that reached simulation: not rejected by the budget or conflict pass. */
function simulatedCount(r: OptimizationResult): number {
  return r.candidates.filter((c) => c.reason !== "over_budget" && c.reason !== "conflicting_override").length;
}

function expectRows(r: OptimizationResult, rows: Row[]): void {
  expect(r.candidates.length).toBe(rows.length);
  rows.forEach(([status, cost, j], i) => {
    const c = r.candidates[i];
    expect(c.index).toBe(i);
    expect(statusOf(c)).toBe(status);
    expect(c.costCents).toBe(cost);
    if (j === null) {
      expect(c.objective).toBeUndefined();
    } else if (Number.isInteger(j)) {
      expect(c.objective).toBe(j);
    } else {
      expect(nearlyEqual(c.objective!, j, Math.abs(j))).toBe(true);
    }
  });
}

function idsOf(r: OptimizationResult, indices: readonly number[]): string[][] {
  return indices.map((i) => [...r.candidates[i].interventionIds]);
}

describe("BM-A single-stage portfolio (OPT §8.1)", () => {
  const r = unwrap(optimize(validFixture("bm-a"), { objectiveId: "request_ticks" }));

  it("reproduces every table row", () => {
    expectRows(r, [
      ["feasible", 0, 24],
      ["feasible", 50000, 6],
      ["feasible", 5000, 33],
      ["feasible", 55000, 8.25],
      ["feasible", 30000, 12],
      ["feasible", 80000, 0],
      ["feasible", 35000, 16.5],
      ["over_budget", 85000, null],
      ["feasible", 20000, 12],
      ["feasible", 70000, 0],
      ["feasible", 25000, 16.5],
      ["feasible", 75000, 0],
      ["feasible", 50000, 0],
      ["over_budget", 100000, null],
      ["feasible", 55000, 0],
      ["over_budget", 105000, null],
    ]);
  });

  it("optimum {faster_instance, shed_load}, J 0, cost 50,000; simulated 13 times", () => {
    expect(r.selected!.interventionIds).toEqual(["faster_instance", "shed_load"]);
    expect(r.selected!.objective).toBe(0);
    expect(r.selected!.costCents).toBe(50000);
    expect(simulatedCount(r)).toBe(13);
    expect(r.budgetCents).toBe(80000);
    expect(r.rejectedCounts).toEqual({ over_budget: 3 });
    expect(r.mode).toBe("deterministic");
    expect(r.direction).toBe("minimize");
  });

  it("full ranking, with enable_retries alone ranked last, worse than doing nothing", () => {
    expect(idsOf(r, r.ranking)).toEqual([
      ["faster_instance", "shed_load"],
      ["enable_retries", "faster_instance", "shed_load"],
      ["add_replica", "shed_load"],
      ["add_replica", "enable_retries", "shed_load"],
      ["add_replica", "faster_instance"],
      ["add_replica"],
      ["add_replica", "enable_retries"],
      ["shed_load"],
      ["faster_instance"],
      ["enable_retries", "shed_load"],
      ["enable_retries", "faster_instance"],
      [],
      ["enable_retries"],
    ]);
  });

  it("frontier of three points", () => {
    expect(r.frontier).toEqual([
      { index: 0, costCents: 0, objective: 24, equivalents: [] },
      { index: 8, costCents: 20000, objective: 12, equivalents: [] },
      { index: 12, costCents: 50000, objective: 0, equivalents: [] },
    ]);
  });

  it("budget monotonicity checks: 50,000 -> same optimum, 8 feasible; 1,000,000 -> all 16 feasible", () => {
    const m = validFixture("bm-a");
    const at50 = unwrap(optimize(m, { objectiveId: "request_ticks", budgetCents: 50000 }));
    expect(at50.selected!.index).toBe(12);
    expect(at50.ranking.length).toBe(8);
    const atMillion = unwrap(optimize(m, { objectiveId: "request_ticks", budgetCents: 1000000 }));
    expect(atMillion.selected!.index).toBe(12);
    expect(atMillion.ranking.length).toBe(16);
  });

  it("caps report the work actually done", () => {
    expect(r.caps).toMatchObject({ interventionCount: 4, candidateCount: 16, evaluatedCount: 13, workCapMeasured: false });
  });
});

describe("BM-B tandem bottleneck (OPT §8.2)", () => {
  const m = validFixture("bm-b");

  it("budget 80,000: every row, optimum 30 at 80,000, ranking, frontier, 7 simulated", () => {
    const r = unwrap(optimize(m, { objectiveId: "completed" }));
    expectRows(r, [
      ["feasible", 0, 18],
      ["feasible", 40000, 18],
      ["feasible", 10000, 18],
      ["feasible", 50000, 18],
      ["feasible", 40000, 18],
      ["feasible", 80000, 30],
      ["feasible", 50000, 18],
      ["over_budget", 90000, null],
    ]);
    expect(r.selected!.interventionIds).toEqual(["downstream_capacity", "upstream_capacity"]);
    expect(r.selected!.objective).toBe(30);
    expect(r.direction).toBe("maximize");
    expect(idsOf(r, r.ranking)).toEqual([
      ["downstream_capacity", "upstream_capacity"],
      [],
      ["shed_load"],
      ["downstream_capacity"],
      ["upstream_capacity"],
      ["downstream_capacity", "shed_load"],
      ["shed_load", "upstream_capacity"],
    ]);
    expect(r.frontier).toEqual([
      { index: 0, costCents: 0, objective: 18, equivalents: [] },
      { index: 5, costCents: 80000, objective: 30, equivalents: [] },
    ]);
    expect(simulatedCount(r)).toBe(7);
  });

  it("budget 40,000: four candidates tie at 18 and the empty set wins on cost", () => {
    const r = unwrap(optimize(m, { objectiveId: "completed", budgetCents: 40000 }));
    expect(r.budgetCents).toBe(40000);
    expect(r.selected!.index).toBe(0);
    expect(r.selected!.interventionIds).toEqual([]);
    expect(idsOf(r, r.ranking)).toEqual([[], ["shed_load"], ["downstream_capacity"], ["upstream_capacity"]]);
    expect(r.frontier).toEqual([{ index: 0, costCents: 0, objective: 18, equivalents: [] }]);
    expect(r.candidates.filter((c) => c.reason === "over_budget").map((c) => c.index)).toEqual([3, 5, 6, 7]);
  });
});

describe("BM-C tie-break on every key (OPT §8.3)", () => {
  const rows: Row[] = [
    ["feasible", 0, 12],
    ["feasible", 30000, 6],
    ["feasible", 30000, 6],
    ["over_budget", 60000, null],
    ["feasible", 15000, 9],
    ["over_budget", 45000, null],
    ["over_budget", 45000, null],
    ["over_budget", 75000, null],
    ["feasible", 15000, 9],
    ["over_budget", 45000, null],
    ["over_budget", 45000, null],
    ["over_budget", 75000, null],
    ["feasible", 30000, 6],
    ["over_budget", 60000, null],
    ["over_budget", 60000, null],
    ["over_budget", 90000, null],
  ];
  const ranking = [["alpha_extra"], ["beta_extra"], ["delta_extra", "gamma_extra"], ["delta_extra"], ["gamma_extra"], []];
  const frontier = [
    { index: 0, costCents: 0, objective: 12, equivalents: [] },
    { index: 4, costCents: 15000, objective: 9, equivalents: [8] },
    { index: 1, costCents: 30000, objective: 6, equivalents: [2, 12] },
  ];

  it("declared beta, alpha, gamma, delta: rows, {alpha_extra}, ranking, frontier, 6 simulated", () => {
    const r = unwrap(optimize(validFixture("bm-c"), { objectiveId: "final_backlog" }));
    expectRows(r, rows);
    expect(r.selected!.interventionIds).toEqual(["alpha_extra"]);
    expect(idsOf(r, r.ranking)).toEqual(ranking);
    expect(r.frontier).toEqual(frontier);
    expect(simulatedCount(r)).toBe(6);
  });

  it("declaration order reversed gives a deep-equal result", () => {
    const raw = fixture("bm-c");
    const reversed = fixture("bm-c");
    reversed.interventions.reverse();
    reversed.variables.reverse();
    const a = unwrap(optimize(unwrap(validateModel(raw)), { objectiveId: "final_backlog" }));
    const b = unwrap(optimize(unwrap(validateModel(reversed)), { objectiveId: "final_backlog" }));
    expect(b).toEqual(a);
    expect(idsOf(b, b.ranking)).toEqual(ranking);
  });
});

describe("BM-D metric bound and a rejected baseline (OPT §8.4)", () => {
  it("every row, optimum, ranking, single-point frontier, 10 simulated", () => {
    const r = unwrap(optimize(validFixture("bm-d"), { objectiveId: "request_ticks" }));
    expectRows(r, [
      ["bound_violated", 0, 24],
      ["feasible", 50000, 6],
      ["bound_violated", 5000, 33],
      ["feasible", 55000, 8.25],
      ["bound_violated", 30000, 12],
      ["over_budget", 80000, null],
      ["bound_violated", 35000, 16.5],
      ["over_budget", 85000, null],
      ["bound_violated", 20000, 12],
      ["over_budget", 70000, null],
      ["bound_violated", 25000, 16.5],
      ["over_budget", 75000, null],
      ["feasible", 50000, 0],
      ["over_budget", 100000, null],
      ["feasible", 55000, 0],
      ["over_budget", 105000, null],
    ]);
    // Max backlog column of OPT §8.4 for the bound-violating rows.
    expect([0, 2, 4, 6, 8, 10].map((i) => r.candidates[i].boundValues!["backlog:max"])).toEqual([12, 19, 6, 9.5, 6, 9.5]);
    expect(r.candidates[0].reasonDetail).toMatchObject({ variable: "backlog", aggregate: "max", value: 12, bound: 5, side: "max" });
    expect(r.selected!.interventionIds).toEqual(["faster_instance", "shed_load"]);
    expect(r.selected!.costCents).toBe(50000);
    expect(idsOf(r, r.ranking)).toEqual([
      ["faster_instance", "shed_load"],
      ["enable_retries", "faster_instance", "shed_load"],
      ["add_replica"],
      ["add_replica", "enable_retries"],
    ]);
    expect(r.frontier).toEqual([{ index: 12, costCents: 50000, objective: 0, equivalents: [] }]);
    expect(simulatedCount(r)).toBe(10);
    expect(r.rejectedCounts).toEqual({ bound_violated: 6, over_budget: 6 });
  });
});

/** BM-A with `n` extra interventions on `shed`, all clashing, for the 12/13 cap tests. */
function manyInterventions(n: number): ValidatedModel {
  const raw = fixture("bm-a");
  raw.interventions = Array.from({ length: n }, (_, i) => ({
    id: `shed_${String(i).padStart(2, "0")}`,
    label: `Shed ${i}`,
    target: "shed",
    value: i / 10,
    costCents: 0,
  }));
  return unwrap(validateModel(raw));
}

describe("configuration and caps (R10.3, R10.4, R10.17, S1-e, S1-g)", () => {
  it("13 interventions are refused before any simulation; a candidateIds subset of 12 is searched", () => {
    const m = manyInterventions(13);
    const refused = unwrapError(optimize(m, { objectiveId: "request_ticks" }));
    expect(refused.code).toBe("E_LIMIT_EXCEEDED");
    expect(refused.details).toMatchObject({ limit: "optimizerCandidates", value: 8192, max: 4096 });
    expect(refused.details.caps).toMatchObject({ interventionCount: 13, candidateCount: 8192, candidateCap: 4096 });

    const subset = m.interventionIds.slice(0, 12);
    const r = unwrap(optimize(m, { objectiveId: "request_ticks", candidateIds: subset }));
    expect(r.candidates.length).toBe(4096);
    expect(simulatedCount(r)).toBe(13); // {} and the 12 singletons; every pair clashes on `shed`
    expect(r.rejectedCounts.conflicting_override).toBe(4096 - 13);
  });

  it("an unknown candidate id -> E_UNKNOWN_INTERVENTION", () => {
    const e = unwrapError(optimize(validFixture("bm-a"), { objectiveId: "request_ticks", candidateIds: ["no_such"] }));
    expect(e.code).toBe("E_UNKNOWN_INTERVENTION");
    expect(e.details).toEqual({ intervention: "no_such" });
  });

  it("candidateIds restricts the search to that subset", () => {
    const r = unwrap(optimize(validFixture("bm-a"), { objectiveId: "request_ticks", candidateIds: ["shed_load", "faster_instance"] }));
    expect(r.candidates.map((c) => c.interventionIds)).toEqual([[], ["faster_instance"], ["shed_load"], ["faster_instance", "shed_load"]]);
    expect(r.selected!.index).toBe(3);
  });

  it("untrusted config fields give coded errors", () => {
    const m = validFixture("bm-a");
    const bad = (config: unknown) => unwrapError(optimize(m, config as OptimizationConfig));
    expect(bad(null).code).toBe("E_SCHEMA");
    expect(bad({ objectiveId: "nope" }).code).toBe("E_UNKNOWN_OBJECTIVE");
    expect(bad({ objectiveId: 3 }).code).toBe("E_UNKNOWN_OBJECTIVE");
    expect(bad({ objectiveId: "request_ticks", budgetCents: -1 }).code).toBe("E_INVALID_BUDGET");
    expect(bad({ objectiveId: "request_ticks", budgetCents: 1.5 }).code).toBe("E_INVALID_BUDGET");
    expect(bad({ objectiveId: "request_ticks", budgetCents: "100" }).code).toBe("E_INVALID_BUDGET");
    expect(bad({ objectiveId: "request_ticks", candidateIds: "shed_load" }).code).toBe("E_SCHEMA");
    expect(bad({ objectiveId: "request_ticks", candidateIds: [1] }).code).toBe("E_SCHEMA");
    expect(bad({ objectiveId: "request_ticks", uncertainty: 5 }).code).toBe("E_SCHEMA");
    expect(bad({ objectiveId: "request_ticks", uncertainty: { seed: -1, runs: 100 } }).code).toBe("E_INVALID_SEED");
    expect(bad({ objectiveId: "request_ticks", uncertainty: { seed: 1, runs: 100.5 } }).code).toBe("E_INVALID_RUNS");
    expect(bad({ objectiveId: "request_ticks", uncertainty: { seed: 1, runs: 1001 } }).code).toBe("E_INVALID_RUNS");
  });

  it("under uncertainty 99 runs -> E_INVALID_RUNS and 100 runs accepted (S1-e)", () => {
    const m = uncertainBmA();
    expect(unwrapError(optimize(m, { objectiveId: "request_ticks", uncertainty: { seed: 7, runs: 99 } })).code).toBe("E_INVALID_RUNS");
    const r = unwrap(optimize(m, { objectiveId: "request_ticks", uncertainty: { seed: 7, runs: 100 } }));
    expect(r.runs).toBe(100);
  });

  it("a work-cap breach is refused before any simulation, stating every factor", () => {
    const raw = fixture("bm-a");
    raw.horizon = 1000;
    const m = unwrap(validateModel(raw));
    const e = unwrapError(optimize(m, { objectiveId: "request_ticks", uncertainty: { seed: 1, runs: 1000 } }));
    expect(e.code).toBe("E_LIMIT_EXCEEDED");
    expect(e.details).toMatchObject({
      limit: "optimizerWork",
      max: 50000000,
      evaluatedCount: 13,
      runs: 1000,
      horizon: 1000,
      totalAstNodes: m.totalAstNodes,
      // 13 evaluated candidates plus the winner and runner-up simulated again for their paired
      // comparison (optimiser audit OA-3).
      value: (13 + 2) * 1000 * 1000 * m.totalAstNodes,
    });
  });

  it("no budget constraint and no override: every candidate is affordable", () => {
    const raw = fixture("bm-a");
    raw.constraints = [];
    const r = unwrap(optimize(unwrap(validateModel(raw)), { objectiveId: "request_ticks" }));
    expect(r.budgetCents).toBe(Number.MAX_SAFE_INTEGER);
    expect(r.ranking.length).toBe(16);
  });
});

describe("rejection rules (F26, OPT §5.1)", () => {
  it("a W_UNUSED_VARIABLE model never rejects a candidate", () => {
    const raw = fixture("bm-a");
    raw.variables.push({
      id: "spare",
      type: "parameter",
      label: "Unused",
      unit: "none",
      source: { kind: "assumption", note: "Synthetic fixture" },
      distribution: { kind: "fixed", value: 1 },
    });
    const m = unwrap(validateModel(raw));
    expect(m.diagnostics.map((d) => d.code)).toContain("W_UNUSED_VARIABLE");
    const r = unwrap(optimize(m, { objectiveId: "request_ticks" }));
    expect(r.rejectedCounts).toEqual({ over_budget: 3 });
    expect(r.ranking.length).toBe(13);
  });

  it("a computed value outside its bounds rejects that candidate as simulation_error", () => {
    const raw = fixture("bm-a");
    raw.variables.find((v: { id: string }) => v.id === "backlog").bounds = { min: 0, max: 15 };
    const r = unwrap(optimize(unwrap(validateModel(raw)), { objectiveId: "request_ticks" }));
    // {enable_retries} reaches backlog 19 at tick 3 (OPT §8.1 hand check).
    expect(r.candidates[2].reason).toBe("simulation_error");
    expect(r.candidates[2].reasonDetail).toEqual({ code: "W_BOUND_VIOLATION", variable: "backlog", tick: 3, run: 0, failedRuns: 1 });
    expect(r.candidates[0].status).toBe("feasible");
  });

  it("E_OBJECTIVE_SCALE when the score key leaves the safe-integer range", () => {
    const raw = fixture("bm-a");
    raw.variables.find((v: { id: string }) => v.id === "demand").distribution = { kind: "fixed", value: 1e10 };
    expect(unwrapError(optimize(unwrap(validateModel(raw)), { objectiveId: "request_ticks" })).code).toBe("E_OBJECTIVE_SCALE");
  });

  it("no feasible candidate -> selected null, empty ranking and frontier, full table", () => {
    const raw = fixture("bm-d");
    raw.constraints[1].max = -1;
    const r = unwrap(optimize(unwrap(validateModel(raw)), { objectiveId: "request_ticks" }));
    expect(r.selected).toBeNull();
    expect(r.ranking).toEqual([]);
    expect(r.frontier).toEqual([]);
    expect(r.candidates.length).toBe(16);
  });
});

describe("sessions (design §4, R10.15)", () => {
  const m = validFixture("bm-a");
  const config = { objectiveId: "request_ticks" };

  function runInChunks(size: number): OptimizationResult {
    const session = unwrap(createOptimization(m, config));
    let last = -1;
    for (;;) {
      const p = session.advance(size);
      expect(p.completed).toBeGreaterThan(last);
      last = p.completed;
      if (p.done) break;
    }
    return unwrap(session.result());
  }

  it("advance(1), advance(7) and optimize are deep-equal", () => {
    const whole = unwrap(optimize(m, config));
    expect(runInChunks(1)).toEqual(whole);
    expect(runInChunks(7)).toEqual(whole);
  });

  it("cancel returns E_CANCELLED with completedCandidates and no result", () => {
    const session = unwrap(createOptimization(m, config));
    expect(session.advance(3)).toEqual({ completed: 3, total: 16, done: false });
    session.cancel();
    // The candidate table so far is also returned (R10.15); see audit-regressions.test.ts.
    const error = unwrapError(session.result());
    expect(error.code).toBe("E_CANCELLED");
    expect(error.details.completedCandidates).toBe(3);
    expect(Object.keys(error.details).sort()).toEqual(["candidates", "completedCandidates"]);
  });
});

/** BM-A with demand uniform(8, 12). */
function uncertainBmA(): ValidatedModel {
  const raw = fixture("bm-a");
  raw.variables.find((v: { id: string }) => v.id === "demand").distribution = { kind: "uniform", min: 8, max: 12 };
  return unwrap(validateModel(raw));
}

const SRC = { kind: "assumption", note: "Synthetic fixture" };
const p = (id: string, distribution: object) => ({ id, type: "parameter", label: id, unit: "u", source: SRC, distribution });

/** One-tick model: y = noise + offset + (noise > threshold ? 1 / zero : 0). */
function failingRunModel(threshold: number): Record<string, unknown> {
  return {
    schemaVersion: "1.0",
    id: "failing_run",
    name: "One failing run",
    timeStep: { value: 1, unit: "tick" },
    horizon: 1,
    variables: [
      p("noise", { kind: "uniform", min: 0, max: 1 }),
      p("threshold", { kind: "fixed", value: 2 }),
      p("zero", { kind: "fixed", value: 0 }),
      p("offset", { kind: "fixed", value: 0 }),
      {
        id: "bad",
        type: "derived",
        label: "bad",
        unit: "u",
        source: SRC,
        expr: {
          op: "if",
          args: [
            { op: "gt", args: [{ op: "ref", id: "noise" }, { op: "ref", id: "threshold" }] },
            { op: "div", args: [{ op: "lit", value: 1 }, { op: "ref", id: "zero" }] },
            { op: "lit", value: 0 },
          ],
        },
      },
      {
        id: "y",
        type: "derived",
        label: "y",
        unit: "u",
        source: SRC,
        expr: { op: "add", args: [{ op: "ref", id: "noise" }, { op: "ref", id: "offset" }, { op: "ref", id: "bad" }] },
      },
    ],
    interventions: [
      { id: "risky", label: "Risky", target: "threshold", value: threshold, costCents: 100 },
      { id: "shift", label: "Shift", target: "offset", value: -0.1, costCents: 100 },
    ],
    objectives: [{ id: "y_final", variable: "y", aggregate: "final", direction: "minimize" }],
    constraints: [],
  };
}

describe("uncertainty mode (F27, F30, OPT §6)", () => {
  const SEED = 424242;
  const RUNS = 100;

  // Choose the threshold from the shared draws so that exactly one run exceeds it.
  const base = unwrap(validateModel(failingRunModel(2)));
  const sampler = createRunSampler(base, SEED);
  const noise = Array.from({ length: RUNS }, (_, r) => sampler(r).noise).sort((a, b) => b - a);
  const m = unwrap(validateModel(failingRunModel(noise[1])));
  const config = { objectiveId: "y_final", uncertainty: { seed: SEED, runs: RUNS } };
  const r = unwrap(optimize(m, config));

  it("is deterministic for a seed and records seed, runs and rngVersion", () => {
    expect(unwrap(optimize(m, config))).toEqual(r);
    expect(r.mode).toBe("monteCarlo");
    expect(r.seed).toBe(SEED);
    expect(r.runs).toBe(RUNS);
    expect(r.rngVersion).toBe("fmix32-chain-v1");
  });

  it("one failing run rejects the candidate as simulation_error", () => {
    // Pool: risky (bit 0), shift (bit 1).
    for (const i of [1, 3]) {
      expect(r.candidates[i].reason).toBe("simulation_error");
      expect(r.candidates[i].reasonDetail).toMatchObject({ code: "E_DIV_ZERO", failedRuns: 1 });
    }
    expect(r.ranking).toEqual([2, 0]);
  });

  it("scores by the mean with spread, and reports the paired runner-up difference with a consistent SE", () => {
    const shift = r.candidates[2];
    expect(shift.spread!.p05).toBeLessThanOrEqual(shift.spread!.p50);
    expect(shift.spread!.p50).toBeLessThanOrEqual(shift.spread!.p95);
    const ru = r.runnerUp!;
    expect(ru.index).toBe(0);
    // Under common random numbers every paired difference is (noise - 0.1) - noise = -0.1.
    expect(nearlyEqual(ru.meanDifference, -0.1)).toBe(true);
    expect(nearlyEqual(ru.standardError!, ru.sdDifference! / Math.sqrt(RUNS))).toBe(true);
    expect(nearlyEqual(ru.interval95!.lower, ru.meanDifference - 1.96 * ru.standardError!)).toBe(true);
    expect(ru.distinguishable).toBe(true);
    expect(nearlyEqual(shift.objective! - r.candidates[0].objective!, -0.1)).toBe(true);
  });

  it("chunk size does not change a Monte Carlo result", () => {
    const session = unwrap(createOptimization(m, config));
    while (!session.advance(1).done) {
      // advance one candidate at a time
    }
    expect(unwrap(session.result())).toEqual(r);
  });
});

// ── Properties (VB §5.8 to §5.10, OPT §9) ──────────────────────────────────────

const ID_ALPHABET = ["a", "b", "c", "d", "e", "f", "ab", "b_2", "z"];
const TARGETS = ["demand", "capacity", "shed", "retry_rate"];

const arbInstance = fc.record({
  demand: fc.integer({ min: 0, max: 20 }),
  capacity: fc.integer({ min: 0, max: 20 }),
  shed: fc.integer({ min: 0, max: 5 }),
  retryRate: fc.constantFrom(0, 0.5),
  horizon: fc.integer({ min: 1, max: 6 }),
  interventions: fc.uniqueArray(
    fc.record({
      id: fc.constantFrom(...ID_ALPHABET),
      target: fc.constantFrom(...TARGETS),
      value: fc.integer({ min: 0, max: 20 }),
      cost: fc.integer({ min: 0, max: 100000 }),
      start: fc.integer({ min: 1, max: 6 }),
      duration: fc.option(fc.integer({ min: 1, max: 3 }), { nil: undefined }),
    }),
    { selector: (x) => x.id, maxLength: 6 },
  ),
  budget: fc.integer({ min: 0, max: 300000 }),
  bound: fc.option(fc.integer({ min: 0, max: 30 }), { nil: undefined }),
  direction: fc.constantFrom("minimize", "maximize"),
  aggregate: fc.constantFrom("sum", "final", "max", "mean"),
});
type Instance = typeof arbInstance extends fc.Arbitrary<infer T> ? T : never;

const ref = (id: string) => ({ op: "ref", id });
const prev = (id: string) => ({ op: "prev", id });

function buildRaw(x: Instance): Record<string, any> {
  const param = (id: string, value: number) => p(id, { kind: "fixed", value });
  const derived = (id: string, expr: object) => ({ id, type: "derived", label: id, unit: "u", source: SRC, expr });
  return {
    schemaVersion: "1.0",
    id: "random_instance",
    name: "Random instance",
    timeStep: { value: 1, unit: "tick" },
    horizon: x.horizon,
    variables: [
      param("demand", x.demand),
      param("capacity", x.capacity),
      param("shed", x.shed),
      param("retry_rate", x.retryRate),
      derived("retries", { op: "mul", args: [ref("retry_rate"), prev("backlog")] }),
      derived("load", { op: "add", args: [prev("backlog"), { op: "sub", args: [ref("demand"), ref("shed")] }, ref("retries")] }),
      derived("served", { op: "min", args: [ref("load"), ref("capacity")] }),
      { id: "backlog", type: "state", label: "backlog", unit: "u", source: SRC, initial: 0, expr: { op: "sub", args: [ref("load"), ref("served")] } },
    ],
    interventions: x.interventions.map((i) => ({
      id: i.id,
      label: i.id,
      target: i.target,
      value: i.value,
      start: Math.min(i.start, x.horizon),
      ...(i.duration === undefined ? {} : { duration: i.duration }),
      costCents: i.cost,
    })),
    objectives: [{ id: "goal", variable: "backlog", aggregate: x.aggregate, direction: x.direction }],
    constraints: [
      { kind: "budget", maxCents: x.budget },
      ...(x.bound === undefined ? [] : [{ kind: "metricBound", variable: "backlog", aggregate: "max", max: x.bound }]),
    ],
  };
}

/** Deliberately naive reference: simulate every affordable, clash-free subset and sort by the spec keys. */
function bruteForce(m: ValidatedModel, x: Instance): { ids: string[]; cost: number; key: number }[] {
  const ids = [...m.interventionIds];
  const cost = new Map(x.interventions.map((i) => [i.id, i.cost]));
  const found: { ids: string[]; cost: number; key: number }[] = [];
  for (let mask = 0; mask < 2 ** ids.length; mask++) {
    const sel = ids.filter((_, i) => (mask >> i) & 1);
    const c = sel.reduce((s, id) => s + cost.get(id)!, 0);
    if (c > x.budget || !checkSelection(m, sel).ok) continue;
    const sim = simulate(m, { selection: sel });
    if (!sim.ok || sim.value.boundsViolated) continue;
    const j = computeMetric(sim.value, { variable: "backlog", aggregate: x.aggregate });
    if (x.bound !== undefined && computeMetric(sim.value, { variable: "backlog", aggregate: "max" }) > x.bound) continue;
    const q = Math.round(j / 1e-6);
    found.push({ ids: sel, cost: c, key: x.direction === "maximize" ? -q + 0 : q });
  }
  return found.sort((a, b) => {
    if (a.key !== b.key) return a.key - b.key;
    if (a.cost !== b.cost) return a.cost - b.cost;
    if (a.ids.length !== b.ids.length) return a.ids.length - b.ids.length;
    for (let k = 0; k < a.ids.length; k++) if (a.ids[k] !== b.ids[k]) return a.ids[k] < b.ids[k] ? -1 : 1;
    return 0;
  });
}

const PROPERTY_SEED = 4122026;

describe("properties (VB §5.8 to §5.10, OPT §9)", () => {
  it("equals a naive brute force on random small instances (VB §5.8, OPT P1, P2, P8)", () => {
    fc.assert(
      fc.property(arbInstance, (x) => {
        const m = unwrap(validateModel(buildRaw(x)));
        const r = unwrap(optimize(m, { objectiveId: "goal" }));
        const ref = bruteForce(m, x);
        expect(r.candidates.length).toBe(2 ** x.interventions.length);
        expect(r.ranking.map((i) => [...r.candidates[i].interventionIds])).toEqual(ref.map((c) => c.ids));
        expect(r.ranking.map((i) => r.candidates[i].scoreKey)).toEqual(ref.map((c) => c.key));
        if (ref.length === 0) expect(r.selected).toBeNull();
        else expect(r.selected!.costCents).toBe(ref[0].cost);
        if (r.selected !== null) expect(r.selected.costCents).toBeLessThanOrEqual(x.budget);
      }),
      { numRuns: 200, seed: PROPERTY_SEED },
    );
  });

  it("raising the budget never worsens the best objective (VB §5.9, OPT P5)", () => {
    fc.assert(
      fc.property(arbInstance, fc.integer({ min: 0, max: 300000 }), (x, extra) => {
        const m = unwrap(validateModel(buildRaw(x)));
        const low = unwrap(optimize(m, { objectiveId: "goal", budgetCents: x.budget }));
        const high = unwrap(optimize(m, { objectiveId: "goal", budgetCents: x.budget + extra }));
        if (low.selected !== null) {
          expect(high.selected).not.toBeNull();
          expect(high.selected!.scoreKey!).toBeLessThanOrEqual(low.selected.scoreKey!);
        }
      }),
      { numRuns: 200, seed: PROPERTY_SEED },
    );
  });

  it("frontier points are mutually non-dominated and cover every feasible candidate (VB §5.10, OPT P6, P7)", () => {
    fc.assert(
      fc.property(arbInstance, (x) => {
        const r = unwrap(optimize(unwrap(validateModel(buildRaw(x))), { objectiveId: "goal" }));
        const key = (i: number) => r.candidates[i].scoreKey!;
        for (let k = 1; k < r.frontier.length; k++) {
          expect(r.frontier[k].costCents).toBeGreaterThan(r.frontier[k - 1].costCents);
          expect(key(r.frontier[k].index)).toBeLessThan(key(r.frontier[k - 1].index));
        }
        for (const i of r.ranking) {
          const c = r.candidates[i];
          const covered = r.frontier.some((f) => f.costCents <= c.costCents && key(f.index) <= c.scoreKey!);
          expect(covered).toBe(true);
        }
        if (r.ranking.length > 0) expect(r.frontier[r.frontier.length - 1].index).toBe(r.ranking[0]);
      }),
      { numRuns: 200, seed: PROPERTY_SEED },
    );
  });

  it("declaration order and chunk size never change the result (OPT P3, P9)", () => {
    const arb = arbInstance.chain((x) =>
      fc.tuple(
        fc.constant(x),
        fc.shuffledSubarray(x.interventions, { minLength: x.interventions.length, maxLength: x.interventions.length }),
        fc.integer({ min: 1, max: 9 }),
      ),
    );
    fc.assert(
      fc.property(arb, ([x, shuffled, chunk]) => {
        const r = unwrap(optimize(unwrap(validateModel(buildRaw(x))), { objectiveId: "goal" }));
        const raw = buildRaw({ ...x, interventions: shuffled });
        raw.variables.reverse();
        const session = unwrap(createOptimization(unwrap(validateModel(raw)), { objectiveId: "goal" }));
        while (!session.advance(chunk).done) {
          // keep advancing
        }
        expect(unwrap(session.result())).toEqual(r);
      }),
      { numRuns: 200, seed: PROPERTY_SEED },
    );
  });
});
