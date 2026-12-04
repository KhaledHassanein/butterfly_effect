/**
 * Tests for src/core/enumerate.ts: bitmask order, integer costs, the budget and conflict pass and
 * both caps (F25, F26, F29; OPT §2, §5.1).
 *
 * Expected costs and statuses are copied from OPTIMIZATION_METHODS.md (OPT) §8 tables as literals.
 */

import { describe, it, expect } from "vitest";
import { validateModel } from "../../src/core/schema.ts";
import {
  capDiagnostics,
  checkCandidateCap,
  checkWorkCap,
  enumerateCandidates,
  selectCandidatePool,
} from "../../src/core/enumerate.ts";
import { fixture, unwrap, unwrapError, validFixture } from "./helpers.ts";

describe("selectCandidatePool (S1-g)", () => {
  it("defaults to every intervention, sorted by id whatever the declaration order (OPT §2.3)", () => {
    // BM-C is declared beta, alpha, gamma, delta (OPT §8.3).
    expect(unwrap(selectCandidatePool(validFixture("bm-c"), undefined))).toEqual([
      "alpha_extra",
      "beta_extra",
      "delta_extra",
      "gamma_extra",
    ]);
  });

  it("sorts and deduplicates a given subset", () => {
    const pool = unwrap(selectCandidatePool(validFixture("bm-a"), ["shed_load", "add_replica", "shed_load"]));
    expect(pool).toEqual(["add_replica", "shed_load"]);
  });

  it("rejects untrusted input with coded errors, never throws", () => {
    const m = validFixture("bm-a");
    expect(unwrapError(selectCandidatePool(m, "add_replica")).details).toEqual({ path: "/candidateIds", reason: "notAnArray" });
    expect(unwrapError(selectCandidatePool(m, ["add_replica", 7])).details).toEqual({ path: "/candidateIds/1", reason: "notAString" });
    const unknown = unwrapError(selectCandidatePool(m, ["zz_missing", "no_such"]));
    expect(unknown.code).toBe("E_UNKNOWN_INTERVENTION");
    expect(unknown.details).toEqual({ intervention: "no_such" });
  });
});

describe("enumerateCandidates (OPT §2.4, §8)", () => {
  it("BM-A at 80,000: 16 candidates, table costs, masks 7, 13, 15 over budget, 13 left (OPT §2.6, §8.1)", () => {
    const m = validFixture("bm-a");
    const e = unwrap(enumerateCandidates(m, unwrap(selectCandidatePool(m, undefined)), 80000));
    expect(e.candidates.length).toBe(16);
    // OPT §8.1 cost column, masks 0..15.
    expect(e.candidates.map((c) => c.costCents)).toEqual([
      0, 50000, 5000, 55000, 30000, 80000, 35000, 85000, 20000, 70000, 25000, 75000, 50000, 100000, 55000, 105000,
    ]);
    expect(e.candidates.map((c) => c.index)).toEqual(Array.from({ length: 16 }, (_, i) => i));
    expect(e.candidates[0].interventionIds).toEqual([]);
    expect(e.candidates[13].interventionIds).toEqual(["add_replica", "faster_instance", "shed_load"]);
    const over = e.candidates.filter((c) => c.reason === "over_budget").map((c) => c.index);
    expect(over).toEqual([7, 13, 15]);
    expect(e.candidates[7].reasonDetail).toEqual({ budgetCents: 80000, excessCents: 5000 });
    expect(e.evaluatedCount).toBe(13);
  });

  it("Kiro budget test in cents: costs 5, 10, 15, budget 12 -> 8 candidates, only {}, {5}, {10} left", () => {
    const raw = fixture("bm-a");
    raw.interventions = [
      { id: "cost_05", label: "Five", target: "replicas", value: 3, costCents: 5 },
      { id: "cost_10", label: "Ten", target: "per_instance", value: 4, costCents: 10 },
      { id: "cost_15", label: "Fifteen", target: "shed", value: 2, costCents: 15 },
    ];
    const m = unwrap(validateModel(raw));
    const e = unwrap(enumerateCandidates(m, unwrap(selectCandidatePool(m, undefined)), 12));
    expect(e.candidates.length).toBe(8);
    const left = e.candidates.filter((c) => c.status === "not_evaluated").map((c) => c.interventionIds);
    expect(left).toEqual([[], ["cost_05"], ["cost_10"]]);
    expect(e.evaluatedCount).toBe(3);
  });

  it("rejects an overlapping clash on one parameter before simulation; disjoint windows pass (F13)", () => {
    const raw = fixture("bm-a");
    raw.interventions = [
      { id: "early", label: "Early", target: "shed", value: 1, start: 1, duration: 2, costCents: 0 },
      { id: "late", label: "Late", target: "shed", value: 2, start: 3, costCents: 0 },
      { id: "whole", label: "Whole", target: "shed", value: 3, costCents: 0 },
    ];
    const m = unwrap(validateModel(raw));
    const e = unwrap(enumerateCandidates(m, unwrap(selectCandidatePool(m, undefined)), 0));
    // Pool order: early (bit 0), late (bit 1), whole (bit 2).
    expect(e.candidates[3].status).toBe("not_evaluated"); // {early, late}: windows 1-2 and 3-3
    expect(e.candidates[5].reason).toBe("conflicting_override");
    expect(e.candidates[5].reasonDetail).toEqual({ target: "shed", first: "early", second: "whole" });
    expect(e.candidates[6].reasonDetail).toEqual({ target: "shed", first: "late", second: "whole" });
    expect(e.candidates[7].reasonDetail).toEqual({ target: "shed", first: "early", second: "whole" });
    expect(e.evaluatedCount).toBe(5);
  });

  it("budget is checked before conflict (OPT §5.1 order)", () => {
    const raw = fixture("bm-a");
    raw.interventions = [
      { id: "one", label: "One", target: "shed", value: 1, costCents: 10 },
      { id: "two", label: "Two", target: "shed", value: 2, costCents: 10 },
    ];
    const m = unwrap(validateModel(raw));
    const e = unwrap(enumerateCandidates(m, ["one", "two"], 15));
    expect(e.candidates[3].reason).toBe("over_budget");
  });

  it("refuses a pool whose total cost is not a safe integer (F31)", () => {
    const raw = fixture("bm-a");
    raw.interventions[0].costCents = Number.MAX_SAFE_INTEGER;
    const m = unwrap(validateModel(raw));
    const error = unwrapError(enumerateCandidates(m, m.interventionIds, 0));
    expect(error.code).toBe("E_INVALID_COST");
    expect(error.details.reason).toBe("costSumNotSafe");
  });
});

describe("caps (F29, S1-b)", () => {
  it("13 interventions -> 8192 candidates refused with optimizerCandidates", () => {
    const caps = capDiagnostics(13, 0, 1, 3, 19);
    const error = unwrapError(checkCandidateCap(caps));
    expect(error.code).toBe("E_LIMIT_EXCEEDED");
    expect(error.details).toMatchObject({ limit: "optimizerCandidates", value: 8192, max: 4096 });
    expect(error.details.caps).toEqual(caps);
  });

  it("12 interventions -> 4096 candidates accepted", () => {
    expect(checkCandidateCap(capDiagnostics(12, 0, 1, 3, 19)).ok).toBe(true);
  });

  it("work = evaluated x runs x horizon x nodes; above 5e7 refused with every factor", () => {
    const caps = capDiagnostics(4, 13, 1000, 1000, 19);
    expect(caps).toEqual({
      interventionCount: 4,
      candidateCount: 16,
      candidateCap: 4096,
      evaluatedCount: 13,
      workUnits: 247000000,
      workCap: 50000000,
      workCapMeasured: false,
    });
    const error = unwrapError(checkWorkCap(caps, 1000, 1000, 19, 9, 19));
    expect(error.details).toMatchObject({
      limit: "optimizerWork",
      value: 247000000,
      max: 50000000,
      evaluatedCount: 13,
      runs: 1000,
      horizon: 1000,
      totalAstNodes: 19,
    });
    expect(checkWorkCap(capDiagnostics(4, 13, 1, 3, 19), 1, 3, 19, 9, 19).ok).toBe(true);
  });
});
