/**
 * Regression tests for the independent audit of checkpoints 1 and 2
 * (docs/ENGINE_COMPLETION_AUDIT.md, findings A1 and A3): no silent acceptance of malformed run
 * options, and no "ok" study result that carries non-finite statistics.
 */

import { describe, it, expect } from "vitest";
import { validateModel, simulate, runMonteCarlo, optimize, createOptimization, LIMITS } from "../../src/core/index.ts";
import type { CandidateRecord } from "../../src/core/index.ts";
import type { SimulateOptions } from "../../src/core/index.ts";
import { fixture, unwrap, unwrapError, validFixture } from "./helpers.ts";

describe("simulate rejects malformed options instead of ignoring them (A3)", () => {
  const model = validFixture("bm-a");

  it("selection: null is an error, not the baseline", () => {
    const error = unwrapError(simulate(model, { selection: null } as unknown as SimulateOptions));
    expect(error.code).toBe("E_SCHEMA");
  });

  it("parameterValues given as a Map is an error", () => {
    const options = { parameterValues: new Map([["demand", 1]]) } as unknown as SimulateOptions;
    const error = unwrapError(simulate(model, options));
    expect(error.code).toBe("E_SCHEMA");
    expect(error.details.reason).toBe("notAPlainObject");
  });

  it("a parameter value beyond the literal magnitude limit is refused", () => {
    const error = unwrapError(simulate(model, { parameterValues: { demand: 1e300 } }));
    expect(error.code).toBe("E_LIMIT_EXCEEDED");
    expect(error.details.limit).toBe("literalMagnitude");
  });

  it("a plain record and a prototype-free record are both accepted", () => {
    const bare = Object.assign(Object.create(null) as Record<string, number>, { demand: 9 });
    expect(unwrap(simulate(model, { parameterValues: { demand: 9 } })).scenario.parameterValues.demand).toBe(9);
    expect(unwrap(simulate(model, { parameterValues: bare })).scenario.parameterValues.demand).toBe(9);
  });
});

describe("a study never returns ok with non-finite statistics (A1)", () => {
  it("fails with E_NON_FINITE when the mean overflows although every run is finite", () => {
    const raw = fixture("bm-a");
    raw.variables.push({
      id: "huge",
      type: "derived",
      label: "Huge",
      unit: "u",
      source: { kind: "assumption", note: "Synthetic fixture" },
      expr: {
        op: "mul",
        args: [...Array.from({ length: 20 }, () => ({ op: "lit", value: 1e15 })), { op: "lit", value: 1.7e8 }],
      },
    });
    const model = unwrap(validateModel(raw));
    const error = unwrapError(
      runMonteCarlo(model, { seed: 1, runs: 100, metrics: [{ variable: "huge", aggregate: "max" }] }),
    );
    expect(error.code).toBe("E_NON_FINITE");
    expect(error.details).toMatchObject({ reason: "statisticOverflow", scenario: "baseline", variable: "huge" });
  });
});

describe("study configuration limits (A6)", () => {
  const model = validFixture("bm-a");
  const metric = { variable: "backlog", aggregate: "sum" as const };

  it("accepts 32 metrics and refuses 33", () => {
    const many = (n: number) => Array.from({ length: n }, () => metric);
    expect(runMonteCarlo(model, { seed: 1, runs: 100, metrics: many(LIMITS.STUDY_METRICS) }).ok).toBe(true);
    const error = unwrapError(runMonteCarlo(model, { seed: 1, runs: 100, metrics: many(LIMITS.STUDY_METRICS + 1) }));
    expect(error.code).toBe("E_LIMIT_EXCEEDED");
    expect(error.details).toMatchObject({ limit: "metrics", value: 33, max: 32 });
  });

  it("refuses 33 thresholds", () => {
    const thresholds = Array.from({ length: 33 }, (_, i) => ({ ...metric, id: "t" + i, op: "gt" as const, value: i }));
    const error = unwrapError(runMonteCarlo(model, { seed: 1, runs: 100, thresholds }));
    expect(error.details).toMatchObject({ limit: "thresholds", value: 33, max: 32 });
  });
});

describe("paired difference is explicitly unavailable when no run is valid in both (A5)", () => {
  it("marks the scenario metric instead of silently omitting the difference", () => {
    // Baseline divides by `zero` (always fails); the scenario overrides it to 1 (always valid)...
    // so the study as a whole has no valid baseline run and fails. Use the reverse: the baseline
    // is valid in exactly the runs where the scenario fails.
    const SRC = { kind: "assumption", note: "Synthetic fixture" };
    const raw = {
      schemaVersion: "1.0",
      id: "disjoint_validity",
      name: "Disjoint validity",
      timeStep: { value: 1, unit: "tick" },
      horizon: 1,
      variables: [
        { id: "noise", type: "parameter", label: "noise", unit: "u", source: SRC, distribution: { kind: "uniform", min: 0, max: 1 } },
        { id: "flip", type: "parameter", label: "flip", unit: "u", source: SRC, distribution: { kind: "fixed", value: 0 } },
        {
          id: "y",
          type: "derived",
          label: "y",
          unit: "u",
          source: SRC,
          // Fails (division by zero) when (noise > 0.5) equals flip; flip = 0 or 1 swaps the failing half.
          expr: {
            op: "div",
            args: [
              { op: "lit", value: 1 },
              { op: "ne", args: [{ op: "gt", args: [{ op: "ref", id: "noise" }, { op: "lit", value: 0.5 }] }, { op: "ref", id: "flip" }] },
            ],
          },
        },
      ],
      interventions: [{ id: "flip_on", label: "Flip", target: "flip", value: 1, costCents: 0 }],
      objectives: [{ id: "obj", variable: "y", aggregate: "final", direction: "minimize" }],
      constraints: [],
    };
    const model = unwrap(validateModel(raw));
    const study = unwrap(runMonteCarlo(model, { seed: 3, runs: 100, scenarios: [{ id: "flipped", selection: ["flip_on"] }] }));
    const [baseline, flipped] = study.scenarios;
    expect(baseline.validRuns + flipped.validRuns).toBe(100);
    expect(baseline.validRuns).toBeGreaterThan(0);
    expect(flipped.validRuns).toBeGreaterThan(0);
    expect(flipped.metrics[0].pairedDifference).toBeUndefined();
    expect(flipped.metrics[0].pairedDifferenceUnavailable).toBe("noJointlyValidRuns");
    expect(baseline.metrics[0].pairedDifferenceUnavailable).toBeUndefined();
  });
});

describe("runner-up re-simulation is inside the work figure (OA-3)", () => {
  it("counts two extra candidates under uncertainty and none in deterministic mode", () => {
    const raw = fixture("bm-a");
    raw.variables.find((v: { id: string }) => v.id === "demand").distribution = { kind: "uniform", min: 8, max: 12 };
    const model = unwrap(validateModel(raw));
    const perCandidateRun = model.model.horizon * model.totalAstNodes;
    const plain = unwrap(optimize(model, { objectiveId: "request_ticks" }));
    expect(plain.caps.workUnits).toBe(plain.caps.evaluatedCount * perCandidateRun);
    const uncertain = unwrap(optimize(model, { objectiveId: "request_ticks", uncertainty: { seed: 1, runs: 100 } }));
    expect(uncertain.caps.workUnits).toBe((uncertain.caps.evaluatedCount + 2) * 100 * perCandidateRun);
  });
});

describe("unsafe characters in model text (A9)", () => {
  const withLabel = (label: string) => {
    const raw = fixture("bm-a");
    raw.variables[0].label = label;
    return validateModel(raw);
  };

  it("accepts ordinary Arabic, mixed-direction text and the plain direction marks", () => {
    expect(withLabel("الطلب الوارد").ok).toBe(true);
    expect(withLabel("الطلب (requests) لكل دورة").ok).toBe(true);
    expect(withLabel("abc\u200F\u200E\u061Cdef").ok).toBe(true);
  });

  it("rejects directional overrides, embeddings and isolates", () => {
    for (const ch of ["\u202A", "\u202B", "\u202C", "\u202D", "\u202E", "\u2066", "\u2067", "\u2068", "\u2069"]) {
      const error = unwrapError(withLabel("safe" + ch + "text"));
      expect(error.code).toBe("E_SCHEMA");
      expect(error.details.reason).toBe("directionalControl");
    }
  });

  it("rejects C1 controls and line separators in single-line text", () => {
    for (const ch of ["\u0080", "\u009B", "\u009F", "\u2028", "\u2029"]) {
      expect(unwrapError(withLabel("a" + ch + "b")).details.reason).toBe("controlCharacter");
    }
  });
});

describe("a cancelled optimisation reports the rows evaluated so far (R10.15)", () => {
  it("returns E_CANCELLED with no winner and every candidate marked with its status", () => {
    const model = validFixture("bm-a");
    const full = unwrap(optimize(model, { objectiveId: "request_ticks" }));
    const session = unwrap(createOptimization(model, { objectiveId: "request_ticks" }));
    session.advance(5);
    session.cancel();
    const error = unwrapError(session.result());
    expect(error.code).toBe("E_CANCELLED");
    expect(error.details.completedCandidates).toBe(5);
    expect(error.details).not.toHaveProperty("selected");
    const rows = error.details.candidates as CandidateRecord[];
    expect(rows.length).toBe(full.candidates.length);
    // Rows 0..4 are final and identical to the finished search; later rows are either rejected
    // by the cost and conflict pass (no simulation needed) or still "not_evaluated".
    expect(rows.slice(0, 5)).toEqual(full.candidates.slice(0, 5));
    for (const row of rows.slice(5)) {
      const cheap = row.reason === "over_budget" || row.reason === "conflicting_override";
      expect(cheap || row.status === "not_evaluated").toBe(true);
    }
    expect(rows.some((r) => r.status === "not_evaluated")).toBe(true);
  });
});

describe("share of flagged runs is reported (R9.9)", () => {
  it("equals flagged / valid", () => {
    const study = unwrap(runMonteCarlo(validFixture("bm-a"), { seed: 1, runs: 100 }));
    for (const s of study.scenarios) expect(s.flaggedRuns.share).toBe(s.flaggedRuns.total / s.validRuns);
  });
});

describe("final review follow-ups (M1 to M5)", () => {
  const model = validFixture("bm-a");

  it("scenario and threshold ids get the same text safety rules as labels (M1)", () => {
    const scenario = (id: string) => runMonteCarlo(model, { seed: 1, runs: 100, scenarios: [{ id, selection: [] }] });
    expect(unwrapError(scenario("a\u202Eb")).details.reason).toBe("directionalControl");
    expect(unwrapError(scenario("a\u0007b")).details.reason).toBe("controlCharacter");
    expect(unwrapError(scenario("x".repeat(201))).details.limit).toBe("textLength");
    expect(scenario("خطة بديلة").ok).toBe(true);
    const threshold = { id: "t\u2066", variable: "backlog", aggregate: "sum" as const, op: "gt" as const, value: 1 };
    expect(unwrapError(runMonteCarlo(model, { seed: 1, runs: 100, thresholds: [threshold] })).details.reason).toBe(
      "directionalControl",
    );
  });

  it("joiners, emoji and line separators in multi-line text stay accepted (M2)", () => {
    const raw = fixture("bm-a");
    raw.variables[0].label = "می\u200Cخواهم \u0644\u200D 🦋";
    raw.variables[0].description = "line one\u2028line two\nline three";
    expect(validateModel(raw).ok).toBe(true);
  });

  it("no comparison work is counted when a single candidate reaches simulation (M3)", () => {
    const raw = fixture("bm-a");
    raw.variables.find((v: { id: string }) => v.id === "demand").distribution = { kind: "uniform", min: 8, max: 12 };
    const uncertain = unwrap(validateModel(raw));
    const result = unwrap(optimize(uncertain, { objectiveId: "request_ticks", budgetCents: 0, uncertainty: { seed: 1, runs: 100 } }));
    expect(result.caps.evaluatedCount).toBe(1);
    expect(result.caps.workUnits).toBe(100 * uncertain.model.horizon * uncertain.totalAstNodes);
    expect(result.runnerUp).toBeUndefined();
  });

  it("more than 1024 scenarios are refused by count (M5)", () => {
    const scenarios = Array.from({ length: 1025 }, (_, i) => ({ id: "s" + i, selection: [] }));
    expect(unwrapError(runMonteCarlo(model, { seed: 1, runs: 100, scenarios })).details).toMatchObject({
      limit: "scenarios",
      value: 1025,
      max: 1024,
    });
  });
});
