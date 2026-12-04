/**
 * Tests for the Monte Carlo study (task 10; R9; ST sections 4 and 5; VB section 5).
 *
 * Known answers are copied from STATISTICAL_METHODS.md as literals. Values printed there with 4
 * or 6 decimals are asserted to half a unit of the last printed digit, stated at each use.
 * The fixture is the ST 4.4 model: benchmark A with demand ~ triangular(6, 10, 14), capacity 10,
 * and an intervention raising capacity to 11. Synthetic: it shows the code matches the equations.
 */

import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { validateModel } from "../../src/core/schema.ts";
import type { ValidatedModel } from "../../src/core/schema.ts";
import { simulate } from "../../src/core/simulate.ts";
import { createRunSampler } from "../../src/core/sampling.ts";
import { createMonteCarloStudy, runMonteCarlo } from "../../src/core/montecarlo.ts";
import type { MonteCarloConfig } from "../../src/core/montecarlo-config.ts";
import { mean, quantileType7, sampleSd, standardError, wilson95 } from "../../src/core/stats.ts";
import { RNG_VERSION } from "../../src/core/rng.ts";
import { fixture, unwrap, unwrapError, validFixture } from "./helpers.ts";

const FINAL_BACKLOG = { variable: "backlog", aggregate: "final" } as const;
const DEMAND = { variable: "demand", aggregate: "final" } as const;

/** The ST 4.4 model, optionally edited before validation. */
function st44(edit?: (model: Record<string, any>) => void): ValidatedModel {
  const model = fixture("benchmark-a");
  model.variables[0].distribution = { kind: "triangular", min: 6, mode: 10, max: 14 };
  model.variables[1].distribution = { kind: "fixed", value: 10 };
  model.interventions[0] = { id: "capacity_11", label: "Capacity 11", target: "capacity", value: 11, costCents: 0 };
  edit?.(model);
  return unwrap(validateModel(model));
}

const WITH_INTERVENTION = [{ id: "more_capacity", selection: ["capacity_11"] }];

/** |a − b| within half a unit of the last printed decimal. */
function printedAs(actual: number, printed: number, decimals: number): boolean {
  return Math.abs(actual - printed) <= 0.5 * 10 ** -decimals;
}

describe("ST 4.4 worked example, N = 10, seed 42 (through the sampler and the statistics)", () => {
  const vm = st44();
  const sampler = createRunSampler(vm, 42);
  // ST 4.4 table: run, demand, baseline backlog, intervention backlog (6 decimals printed).
  const table = [
    [9.809274, 0, 0],
    [9.936838, 0, 0],
    [7.601381, 0, 0],
    [12.56136, 7.684081, 4.684081],
    [8.804549, 0, 0],
    [12.570707, 7.712121, 4.712121],
    [9.26641, 0, 0],
    [7.947151, 0, 0],
    [7.892954, 0, 0],
    [8.795245, 0, 0],
  ] as const;
  const runs = table.map((_, r) => {
    const parameterValues = sampler(r);
    const base = unwrap(simulate(vm, { parameterValues })).series.backlog[2];
    const scenario = unwrap(simulate(vm, { parameterValues, selection: ["capacity_11"] })).series.backlog[2];
    return { demand: parameterValues.demand, base, scenario };
  });

  it("every run reproduces the printed demand and backlogs", () => {
    runs.forEach((run, r) => {
      expect(printedAs(run.demand, table[r][0], 6), `demand, run ${r}`).toBe(true);
      expect(printedAs(run.base, table[r][1], 6), `baseline, run ${r}`).toBe(true);
      expect(printedAs(run.scenario, table[r][2], 6), `intervention, run ${r}`).toBe(true);
    });
  });

  it("baseline: mean 1.5396, sd 3.2458, p05 0, p50 0, p95 7.6995", () => {
    const x = runs.map((r) => r.base);
    expect(printedAs(mean(x)!, 1.5396, 4)).toBe(true);
    expect(printedAs(sampleSd(x)!, 3.2458, 4)).toBe(true);
    expect(quantileType7(x, 5)).toBe(0);
    expect(quantileType7(x, 50)).toBe(0);
    expect(printedAs(quantileType7(x, 95)!, 7.6995, 4)).toBe(true);
  });

  it("intervention: mean 0.9396, sd 1.9809, p95 4.6995; breaches of backlog >= 6: 2/10 and 0/10", () => {
    const y = runs.map((r) => r.scenario);
    expect(printedAs(mean(y)!, 0.9396, 4)).toBe(true);
    expect(printedAs(sampleSd(y)!, 1.9809, 4)).toBe(true);
    expect(printedAs(quantileType7(y, 95)!, 4.6995, 4)).toBe(true);
    expect(runs.filter((r) => r.base >= 6)).toHaveLength(2);
    expect(runs.filter((r) => r.scenario >= 6)).toHaveLength(0);
  });

  it("ST 5.2: paired mean difference -0.60, paired se 0.400", () => {
    const d = runs.map((r) => r.scenario - r.base);
    expect(printedAs(mean(d)!, -0.6, 2)).toBe(true);
    expect(printedAs(standardError(d)!, 0.4, 3)).toBe(true);
  });
});

describe("ST 4.4 and 5.2 at N = 1000, seed 42 (through the public entry point)", () => {
  const result = unwrap(
    runMonteCarlo(st44(), { seed: 42, runs: 1000, scenarios: WITH_INTERVENTION, metrics: [FINAL_BACKLOG] }),
  );
  const [baseline, scenario] = result.scenarios;

  it("records provenance and orders the baseline first", () => {
    expect(result.rngVersion).toBe(RNG_VERSION);
    expect(result.rngVersion).toBe("fmix32-chain-v1");
    expect(result.seed).toBe(42);
    expect(result.runs).toBe(1000);
    expect(result.scenarios.map((s) => s.scenarioId)).toEqual(["baseline", "more_capacity"]);
    expect(baseline.validRuns).toBe(1000);
    expect(baseline.failedRuns).toEqual({ total: 0, byCode: {}, firstFailures: [] });
  });

  it("baseline p05 / p50 / p95 = 0 / 0.2745 / 8.3542, mean 2.1423, sd 2.9375 (ST 4.4)", () => {
    const m = baseline.metrics[0];
    expect(m.quantiles.p05).toBe(0);
    expect(printedAs(m.quantiles.p50, 0.2745, 4)).toBe(true);
    expect(printedAs(m.quantiles.p95, 8.3542, 4)).toBe(true);
    expect(printedAs(m.mean, 2.1423, 4)).toBe(true);
    expect(printedAs(m.sd!, 2.9375, 4)).toBe(true);
    expect(m.se).toBe(m.sd! / Math.sqrt(1000)); // ST 4.5 AC3: exactly sd / sqrt(n)
    expect(m.pairedDifference).toBeUndefined();
  });

  it("paired mean difference -1.2154 with se 0.0426 (ST 5.2)", () => {
    const paired = scenario.metrics[0].pairedDifference!;
    expect(paired.pairedRuns).toBe(1000);
    expect(printedAs(paired.mean, -1.2154, 4)).toBe(true);
    expect(printedAs(paired.se!, 0.0426, 4)).toBe(true);
  });
});

describe("run count, seed and configuration validation", () => {
  const vm = st44();
  const base: MonteCarloConfig = { seed: 1, runs: 100, metrics: [FINAL_BACKLOG] };

  it("99, 1001 and 100.5 runs -> E_INVALID_RUNS; 100 and 1000 accepted", () => {
    for (const runs of [99, 1001, 100.5, 0, NaN]) {
      expect(unwrapError(runMonteCarlo(vm, { ...base, runs })).code).toBe("E_INVALID_RUNS");
    }
    expect(runMonteCarlo(vm, { ...base, runs: 100 }).ok).toBe(true);
    expect(runMonteCarlo(vm, { ...base, runs: 1000 }).ok).toBe(true);
  });

  it("a seed that is not a uint32 -> E_INVALID_SEED, never coerced", () => {
    for (const seed of [-1, 1.5, 2 ** 32, NaN, "42" as unknown as number]) {
      expect(unwrapError(runMonteCarlo(vm, { ...base, seed })).code).toBe("E_INVALID_SEED");
    }
    expect(runMonteCarlo(vm, { ...base, seed: 2 ** 32 - 1 }).ok).toBe(true);
  });

  it("unknown metric variable, bad aggregate, bad threshold operator", () => {
    expect(unwrapError(runMonteCarlo(vm, { ...base, metrics: [{ variable: "ghost", aggregate: "sum" }] })).code).toBe("E_UNKNOWN_REF");
    const badAggregate = [{ variable: "backlog", aggregate: "median" }] as unknown as MonteCarloConfig["metrics"];
    expect(unwrapError(runMonteCarlo(vm, { ...base, metrics: badAggregate })).code).toBe("E_SCHEMA");
    const badOp = [{ id: "t", variable: "backlog", aggregate: "max", op: "eq", value: 1 }] as unknown as MonteCarloConfig["thresholds"];
    expect(unwrapError(runMonteCarlo(vm, { ...base, thresholds: badOp })).details.path).toBe("/thresholds/0/op");
    const noOp = [{ id: "t", variable: "backlog", aggregate: "max", value: 1 }] as unknown as MonteCarloConfig["thresholds"];
    expect(unwrapError(runMonteCarlo(vm, { ...base, thresholds: noOp })).code).toBe("E_SCHEMA");
  });

  it("scenario ids must be unique and may not be 'baseline'; selection errors name the scenario", () => {
    const twice = [{ id: "a", selection: [] }, { id: "a", selection: [] }];
    expect(unwrapError(runMonteCarlo(vm, { ...base, scenarios: twice })).code).toBe("E_DUPLICATE_ID");
    expect(unwrapError(runMonteCarlo(vm, { ...base, scenarios: [{ id: "baseline", selection: [] }] })).code).toBe("E_DUPLICATE_ID");
    const unknown = unwrapError(runMonteCarlo(vm, { ...base, scenarios: [{ id: "a", selection: ["nope"] }] }));
    expect(unknown).toEqual({ code: "E_UNKNOWN_INTERVENTION", details: { intervention: "nope", scenario: "a" } });
  });

  it("metrics default to the model's objectives", () => {
    const result = unwrap(runMonteCarlo(vm, { seed: 1, runs: 100 }));
    expect(result.scenarios[0].metrics.map((m) => m.metric)).toEqual([FINAL_BACKLOG]);
  });

  it("work above the cap is refused before any run, with every factor stated", () => {
    const long = st44((m) => (m.horizon = 1000));
    const scenarios = ["a", "b", "c", "d", "e", "f"].map((id) => ({ id, selection: [] }));
    const error = unwrapError(createMonteCarloStudy(long, { seed: 1, runs: 1000, scenarios }));
    // 7 scenarios x 1000 runs x 1000 ticks x 9 nodes = 6.3e7 > 5e7
    expect(error).toEqual({
      code: "E_LIMIT_EXCEEDED",
      details: { limit: "monteCarloWork", value: 63_000_000, max: 50_000_000, scenarios: 7, runs: 1000, horizon: 1000, astNodes: 9, variables: 5, workPerTick: 9 },
    });
  });
});

describe("a model with no uncertainty (ST 4.5 AC3, Kiro G4)", () => {
  it("seed 42, 100 runs: sd 0, se 0, every quantile equals the mean (A1 final backlog 12)", () => {
    const result = unwrap(runMonteCarlo(validFixture("benchmark-a"), { seed: 42, runs: 100 }));
    expect(result.scenarios[0].metrics[0]).toEqual({
      metric: { variable: "backlog", aggregate: "final" },
      validRuns: 100,
      mean: 12,
      sd: 0,
      se: 0,
      min: 12,
      max: 12,
      quantiles: { p05: 12, p50: 12, p95: 12 },
    });
  });
});

describe("failed runs are counted, excluded and never hidden (F22, S1-a)", () => {
  /** Adds `ratio = 1 / max(0, 12 - demand)`: fails with E_DIV_ZERO whenever demand >= 12. */
  const partlyFailing = st44((m) =>
    m.variables.push({
      id: "ratio",
      type: "derived",
      label: "ratio",
      unit: "",
      source: { kind: "assumption", note: "" },
      expr: {
        op: "div",
        args: [
          { op: "lit", value: 1 },
          { op: "max", args: [{ op: "lit", value: 0 }, { op: "sub", args: [{ op: "lit", value: 12 }, { op: "ref", id: "demand" }] }] },
        ],
      },
    }),
  );

  it("a partly failing model reports the failures and summarises valid runs only", () => {
    const result = unwrap(runMonteCarlo(partlyFailing, { seed: 42, runs: 1000, metrics: [DEMAND] }));
    const s = result.scenarios[0];
    expect(s.requestedRuns).toBe(1000);
    expect(s.failedRuns.total).toBeGreaterThan(0);
    expect(s.validRuns + s.failedRuns.total).toBe(1000);
    expect(s.failedRuns.byCode).toEqual({ E_DIV_ZERO: s.failedRuns.total });
    expect(s.failedRuns.firstFailures).toHaveLength(Math.min(100, s.failedRuns.total));
    // ST 4.4 table: runs 3 and 5 draw demand above 12, so they are the first two failures.
    expect(s.failedRuns.firstFailures.slice(0, 2)).toEqual([
      { run: 3, code: "E_DIV_ZERO" },
      { run: 5, code: "E_DIV_ZERO" },
    ]);
    expect(s.metrics[0].validRuns).toBe(s.validRuns);
    expect(s.metrics[0].max).toBeLessThan(12); // every failing draw was excluded
    // P(demand >= 12) = (14-12)^2 / ((14-6)(14-10)) = 0.125; allow 4 binomial standard errors.
    expect(Math.abs(s.failedRuns.total / 1000 - 0.125)).toBeLessThan(4 * Math.sqrt((0.125 * 0.875) / 1000));
  });

  it("a model that always divides by zero -> E_NO_VALID_RUNS with the counts, and no statistics", () => {
    const alwaysFails = st44((m) =>
      m.variables.push({
        id: "broken",
        type: "derived",
        label: "broken",
        unit: "",
        source: { kind: "assumption", note: "" },
        expr: { op: "div", args: [{ op: "lit", value: 1 }, { op: "lit", value: 0 }] },
      }),
    );
    expect(unwrapError(runMonteCarlo(alwaysFails, { seed: 42, runs: 100, scenarios: WITH_INTERVENTION }))).toEqual({
      code: "E_NO_VALID_RUNS",
      details: {
        scenarios: [
          { scenarioId: "baseline", requestedRuns: 100, failedRuns: 100, byCode: { E_DIV_ZERO: 100 } },
          { scenarioId: "more_capacity", requestedRuns: 100, failedRuns: 100, byCode: { E_DIV_ZERO: 100 } },
        ],
      },
    });
  });

  it("runs with only a bound warning are kept and flagged", () => {
    const bounded = st44((m) => (m.variables[4].bounds = { min: 0, max: 6 }));
    const s = unwrap(runMonteCarlo(bounded, { seed: 42, runs: 100, metrics: [FINAL_BACKLOG] })).scenarios[0];
    expect(s.validRuns).toBe(100);
    expect(s.flaggedRuns.total).toBeGreaterThan(0);
    expect(s.flaggedRuns.runs.slice(0, 2)).toEqual([3, 5]); // ST 4.4: final backlog 7.68 and 7.71
    expect(s.flaggedRuns.runs).toHaveLength(s.flaggedRuns.total);
  });
});

describe("breach probability (F23)", () => {
  it("k / N_valid with the Wilson interval, for a stated operator", () => {
    const thresholds = [
      { id: "ge6", variable: "backlog", aggregate: "final", op: "ge", value: 6 },
      { id: "never", variable: "backlog", aggregate: "final", op: "lt", value: 0 },
      { id: "always", variable: "backlog", aggregate: "final", op: "ge", value: 0 },
    ] as const;
    const s = unwrap(runMonteCarlo(st44(), { seed: 42, runs: 1000, thresholds })).scenarios[0];
    const [ge6, never, always] = s.breaches;
    expect(ge6.validRuns).toBe(1000);
    expect(ge6.probability).toBe(ge6.breaches / 1000);
    expect(ge6.wilson95).toEqual(wilson95(ge6.breaches, 1000));
    // P(3(d - 10) >= 6) = P(d >= 12) = 0.125; allow 4 binomial standard errors.
    expect(Math.abs(ge6.probability - 0.125)).toBeLessThan(4 * Math.sqrt((0.125 * 0.875) / 1000));
    expect(never).toMatchObject({ breaches: 0, probability: 0 });
    expect(never.wilson95.lower).toBe(0); // S9
    expect(always).toMatchObject({ breaches: 1000, probability: 1 });
    expect(always.wilson95.upper).toBe(1); // S9
  });
});

describe("sessions: chunking, progress and cancellation (ST 4.5 AC2)", () => {
  const vm = st44();
  const config: MonteCarloConfig = {
    seed: 7,
    runs: 250,
    scenarios: WITH_INTERVENTION,
    metrics: [FINAL_BACKLOG, { variable: "served", aggregate: "sum" }],
    thresholds: [{ id: "ge6", variable: "backlog", aggregate: "final", op: "ge", value: 6 }],
  };
  const whole = JSON.stringify(unwrap(runMonteCarlo(vm, config)));

  for (const chunk of [1, 7, 100, 250, 1000]) {
    it(`chunk size ${chunk} gives byte-identical results`, () => {
      const session = unwrap(createMonteCarloStudy(vm, config));
      let last = -1;
      for (;;) {
        const progress = session.advance(chunk);
        expect(progress.completed).toBeGreaterThan(last); // monotone progress
        expect(progress.total).toBe(250);
        last = progress.completed;
        if (progress.done) break;
      }
      expect(last).toBe(250);
      expect(JSON.stringify(unwrap(session.result()))).toBe(whole);
    });
  }

  it("result() before the end is not a partial result", () => {
    const session = unwrap(createMonteCarloStudy(vm, config));
    session.advance(10);
    expect(unwrapError(session.result())).toEqual({ code: "E_CANCELLED", details: { completedRuns: 10, reason: "notFinished" } });
  });

  it("cancel() -> E_CANCELLED with completedRuns; a restart reproduces the uninterrupted result", () => {
    const session = unwrap(createMonteCarloStudy(vm, config));
    session.advance(120);
    session.cancel();
    expect(session.advance(50)).toEqual({ completed: 120, total: 250, done: true });
    expect(unwrapError(session.result())).toEqual({ code: "E_CANCELLED", details: { completedRuns: 120 } });
    expect(JSON.stringify(unwrap(runMonteCarlo(vm, config)))).toBe(whole);
  });
});

describe("properties (VB section 5)", () => {
  it("VB 5.1: the same seed gives identical output; another seed does not", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 32 - 2 }), (seed) => {
        const vm = st44();
        const config = { seed, runs: 100, metrics: [DEMAND] };
        const a = JSON.stringify(unwrap(runMonteCarlo(vm, config)));
        expect(JSON.stringify(unwrap(runMonteCarlo(vm, config)))).toBe(a);
        expect(JSON.stringify(unwrap(runMonteCarlo(vm, { ...config, seed: seed + 1 })))).not.toBe(a);
      }),
      { seed: 20261204, numRuns: 15 },
    );
  });

  it("VB 5.6: adding an unrelated random parameter leaves the other draws unchanged", () => {
    const withExtra = st44((m) =>
      m.variables.push({
        id: "unrelated",
        type: "parameter",
        label: "unrelated",
        unit: "",
        source: { kind: "assumption", note: "" },
        distribution: { kind: "uniform", min: 0, max: 1 },
      }),
    );
    const config = { seed: 99, runs: 200, metrics: [DEMAND, FINAL_BACKLOG] };
    expect(unwrap(runMonteCarlo(withExtra, config)).scenarios[0].metrics).toEqual(
      unwrap(runMonteCarlo(st44(), config)).scenarios[0].metrics,
    );
  });

  it("VB 5.2: declaration order of variables and interventions does not change the study", () => {
    const reversed = st44((m) => m.variables.reverse());
    const config = { seed: 5, runs: 100, scenarios: WITH_INTERVENTION, metrics: [FINAL_BACKLOG] };
    expect(unwrap(runMonteCarlo(reversed, config)).scenarios).toEqual(unwrap(runMonteCarlo(st44(), config)).scenarios);
  });

  it("ST 5.5 AC2: a scenario with no intervention equals the baseline exactly", () => {
    const result = unwrap(runMonteCarlo(st44(), { seed: 3, runs: 100, scenarios: [{ id: "same", selection: [] }], metrics: [FINAL_BACKLOG] }));
    const [baseline, same] = result.scenarios;
    expect(same.metrics[0].pairedDifference).toEqual({ mean: 0, se: 0, pairedRuns: 100 });
    expect({ ...same.metrics[0], pairedDifference: undefined }).toEqual({ ...baseline.metrics[0], pairedDifference: undefined });
  });

  it("ST 5.5 AC3 and F19: overriding one parameter leaves every other parameter's samples unchanged", () => {
    const vm = st44((m) => m.interventions.push({ id: "fix_demand", label: "", target: "demand", value: 8, start: 2, costCents: 0 }));
    const config = { seed: 11, runs: 100, scenarios: [{ id: "fixed", selection: ["fix_demand"] }], metrics: [{ variable: "demand", aggregate: "sum" } as const] };
    const [baseline, fixed] = unwrap(runMonteCarlo(vm, config)).scenarios;
    // Demand is drawn once and used at tick 1; ticks 2 and 3 are overridden to 8. So the
    // scenario's sum is (draw + 16) while the baseline's is 3 x draw: mean_fixed = mean_base/3 + 16.
    const expected = baseline.metrics[0].mean / 3 + 16;
    expect(Math.abs(fixed.metrics[0].mean - expected)).toBeLessThan(1e-9 * 50);
  });

  it("R8.9: uniform(8, 12), seed 100, 1000 runs: ordered quantiles and mean within 4 SE of 10", () => {
    const vm = st44((m) => (m.variables[0].distribution = { kind: "uniform", min: 8, max: 12 }));
    const m = unwrap(runMonteCarlo(vm, { seed: 100, runs: 1000, metrics: [DEMAND] })).scenarios[0].metrics[0];
    expect(m.quantiles.p05).toBeLessThanOrEqual(m.quantiles.p50);
    expect(m.quantiles.p50).toBeLessThanOrEqual(m.quantiles.p95);
    expect(m.min).toBeGreaterThanOrEqual(8);
    expect(m.max).toBeLessThanOrEqual(12);
    expect(Math.abs(m.mean - 10)).toBeLessThan(4 * m.se!);
  });
});
