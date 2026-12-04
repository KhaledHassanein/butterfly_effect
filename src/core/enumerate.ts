/**
 * Candidate enumeration for the budget-constrained optimiser (F25, F26, F29; OPT §2, §5.1).
 *
 * What: lists every subset of the searched interventions as a bitmask over the ids sorted by code
 * unit (bit i = i-th sorted id, index 0 = the empty set, "do nothing"), prices each subset in
 * integer cents and rejects, without simulating, the subsets that are over budget or that select
 * two interventions overriding one parameter on a shared tick. It also owns both workload caps.
 *
 * Why a separate module: the cheap pass decides how many candidates reach simulation, and the
 * work cap (S1-b) is defined on exactly that number, so both caps must be checked here, before
 * any simulation. There is no sampling, greedy or knapsack fallback anywhere: above a cap the
 * call is refused (OPT §1.4, §2.2).
 */

import type { ValidatedModel } from "./schema.ts";
import type { Result } from "./errors.ts";
import type { QuantileSummary } from "./montecarlo.ts";
import { err, ok } from "./errors.ts";
import { LIMITS } from "./limits.ts";
import { resolveWindow, windowsOverlap } from "./interventions.ts";
import { codeUnitCompare } from "./text.ts";

/** Why a candidate was rejected; a status reason, not an error code (audit M9, design §3.6). */
export type RejectionReason =
  | "over_budget"
  | "conflicting_override"
  | "simulation_error"
  | "non_finite_metric"
  | "bound_violated";

/** One enumerated candidate (design §3.6, verbatim). */
export interface CandidateRecord {
  index: number; // bitmask over interventions sorted by id; 0 = do nothing
  interventionIds: readonly string[]; // sorted
  costCents: number; // safe integer
  status: "feasible" | "rejected" | "not_evaluated";
  reason?: RejectionReason; // exactly one when rejected
  reasonDetail?: Readonly<Record<string, string | number>>;
  objective?: number; // J, or mean of J over valid runs (F27)
  scoreKey?: number; // round(J / 1e-6), sign-normalised (F28)
  spread?: QuantileSummary; // under uncertainty only
  boundValues?: Readonly<Record<string, number>>;
}

/** Workload figures reported with every result and every cap refusal (design §3.6, verbatim). */
export interface CapDiagnostics {
  interventionCount: number;
  candidateCount: number;
  candidateCap: 4096;
  evaluatedCount: number; // candidates that passed budget and conflict checks
  workUnits: number;
  workCap: 50_000_000; // evaluated x runs x horizon x AST nodes
  workCapMeasured: false; // F29: unmeasured assumption until timed
}

/** Output of the cheap pass. Candidates still to simulate have status "not_evaluated". */
export interface Enumeration {
  /** Searched intervention ids, sorted; bit i of a candidate index selects `pool[i]`. */
  readonly pool: readonly string[];
  /** Every candidate, in index order. */
  readonly candidates: CandidateRecord[];
  /** Number of candidates left for simulation. */
  readonly evaluatedCount: number;
}

/**
 * Validate the optional subset of intervention ids to search (S1-g).
 *
 * @param model - Validated model.
 * @param candidateIds - Untrusted: `undefined` means every intervention of the model.
 * @returns The ids sorted by code unit, duplicates removed. Failures: `E_SCHEMA`
 *   (`path: "/candidateIds"`, `reason: "notAnArray"`, or `/candidateIds/<i>` with `"notAString"`);
 *   `E_LIMIT_EXCEEDED` (`limit: "selectionLength"`) for an absurdly long list;
 *   `E_UNKNOWN_INTERVENTION` (`intervention`: the smallest unknown id). The 12-intervention cap is
 *   checked separately by `checkCandidateCap`. Never throws.
 */
export function selectCandidatePool(model: ValidatedModel, candidateIds: unknown): Result<readonly string[]> {
  if (candidateIds === undefined) return ok([...model.interventionIds]);
  if (!Array.isArray(candidateIds)) return err("E_SCHEMA", { path: "/candidateIds", reason: "notAnArray" });
  if (candidateIds.length > LIMITS.SELECTION_LENGTH) {
    return err("E_LIMIT_EXCEEDED", {
      limit: "selectionLength",
      value: candidateIds.length,
      max: LIMITS.SELECTION_LENGTH,
    });
  }
  for (let i = 0; i < candidateIds.length; i++) {
    if (typeof candidateIds[i] !== "string") {
      return err("E_SCHEMA", { path: `/candidateIds/${i}`, reason: "notAString" });
    }
  }
  const ids = Array.from(new Set(candidateIds as string[])).sort(codeUnitCompare);
  const known = new Set(model.interventionIds);
  for (const id of ids) {
    if (!known.has(id)) return err("E_UNKNOWN_INTERVENTION", { intervention: id });
  }
  return ok(ids);
}

/**
 * Assemble the workload figures.
 *
 * @param interventionCount - Number of searched interventions n; the candidate count is 2^n.
 * @param evaluatedCount - Candidates left after the budget and conflict pass (0 when the pass was
 *   not run because the candidate cap refused first).
 * @param runs - Runs per candidate (1 in deterministic mode).
 * @param horizon - Model horizon H.
 * @param perTickWork - Work per simulated tick of the whole model, `workPerTick(model)`
 *   (see workload.ts).
 * @param comparisonCandidates - Candidates simulated a second time for the runner-up comparison
 *   (2 under uncertainty when at least two candidates reach simulation, else 0), so that work is
 *   inside the cap too (optimiser audit OA-3).
 * @returns The diagnostics; `workUnits` = (evaluated + comparison) x runs x H x work per tick (F29, S1-b).
 */
export function capDiagnostics(
  interventionCount: number,
  evaluatedCount: number,
  runs: number,
  horizon: number,
  perTickWork: number,
  comparisonCandidates = 0,
): CapDiagnostics {
  return {
    interventionCount,
    candidateCount: 2 ** interventionCount,
    candidateCap: LIMITS.OPTIMIZER_CANDIDATES,
    evaluatedCount,
    workUnits: (evaluatedCount + comparisonCandidates) * runs * horizon * perTickWork,
    workCap: LIMITS.WORK_BUDGET,
    workCapMeasured: false,
  };
}

/**
 * Refuse a search with more than 4096 candidates (more than 12 on/off interventions), before any
 * pricing or simulation (F29, R10.3).
 *
 * @param caps - Diagnostics built with `evaluatedCount` 0 (the cheap pass has not run).
 * @returns ok, or `E_LIMIT_EXCEEDED` with `limit: "optimizerCandidates"`, `value`, `max` and the
 *   full `caps`.
 */
export function checkCandidateCap(caps: CapDiagnostics): Result<void> {
  if (caps.candidateCount <= caps.candidateCap) return ok(undefined);
  return err("E_LIMIT_EXCEEDED", {
    limit: "optimizerCandidates",
    value: caps.candidateCount,
    max: caps.candidateCap,
    caps,
  });
}

/**
 * Refuse a search that would simulate more than `LIMITS.SIMULATED_RUNS` runs in all.
 *
 * Why: every run has a cost outside the per-tick work figure (sampling, aggregating the objective
 * and the metric bounds), which dominates for a tiny model searched over thousands of candidates.
 *
 * @param simulatedCandidates - Candidates that reach simulation, plus the runner-up comparison.
 * @param runs - Runs per candidate (1 in deterministic mode).
 * @returns ok, or `E_LIMIT_EXCEEDED` with `limit: "simulatedRuns"`, `value`, `max`,
 *   `simulatedCandidates` and `runs`. Called before any simulation.
 */
export function checkRunCap(simulatedCandidates: number, runs: number): Result<void> {
  const value = simulatedCandidates * runs;
  if (value <= LIMITS.SIMULATED_RUNS) return ok(undefined);
  return err("E_LIMIT_EXCEEDED", { limit: "simulatedRuns", value, max: LIMITS.SIMULATED_RUNS, simulatedCandidates, runs });
}

/**
 * Refuse a search whose simulation work exceeds the cap (F29, S1-b, R10.4). The cap is an
 * unmeasured assumption until it is timed on the real engine.
 *
 * @param caps - Diagnostics built after the cheap pass.
 * @param runs - Runs per candidate; @param horizon - H; @param totalAstNodes - model nodes.
 * @param variables - Variable count of the model.
 * @param perTickWork - The work per tick used to build `caps`, `workPerTick(model)`.
 * @returns ok, or `E_LIMIT_EXCEEDED` with `limit: "optimizerWork"`, `value`, `max`, every factor
 *   (`evaluatedCount`, `runs`, `horizon`, `totalAstNodes`, `variables`, `workPerTick`) and the
 *   full `caps`.
 */
export function checkWorkCap(
  caps: CapDiagnostics,
  runs: number,
  horizon: number,
  totalAstNodes: number,
  variables: number,
  perTickWork: number,
): Result<void> {
  if (caps.workUnits <= caps.workCap) return ok(undefined);
  return err("E_LIMIT_EXCEEDED", {
    limit: "optimizerWork",
    value: caps.workUnits,
    max: caps.workCap,
    evaluatedCount: caps.evaluatedCount,
    runs,
    horizon,
    totalAstNodes,
    variables,
    workPerTick: perTickWork,
    caps,
  });
}

/**
 * The cheap pass: price every subset and reject, without simulation, those over budget and those
 * with an overriding clash (OPT §2.4, §5.1 order: budget first, then conflict).
 *
 * @param model - Validated model.
 * @param pool - Searched ids from `selectCandidatePool`, at most 12 (the caller checks the cap).
 * @param budgetCents - Budget, a non-negative safe integer.
 * @returns The enumeration. Fails with `E_INVALID_COST` (`reason: "costSumNotSafe"`) when the
 *   total cost of the pool is not a safe integer, so every subset cost stays exact (F31, R10.6).
 */
export function enumerateCandidates(
  model: ValidatedModel,
  pool: readonly string[],
  budgetCents: number,
): Result<Enumeration> {
  const byId = new Map(model.model.interventions.map((i) => [i.id, i]));
  const items = pool.map((id) => byId.get(id)!);
  const n = items.length;

  // Costs are non-negative, so the largest subset sum is the sum of the whole pool: if that is
  // safe, every partial sum is exact.
  let total = 0;
  for (const item of items) total += item.costCents;
  if (!Number.isSafeInteger(total)) return err("E_INVALID_COST", { reason: "costSumNotSafe", value: total });

  // conflictWith[i]: bitmask of pool members that clash with member i (same target, shared tick).
  const H = model.model.horizon;
  const windows = items.map((item) => resolveWindow(item, H));
  const conflictWith: number[] = items.map(() => 0);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (items[i].target === items[j].target && windowsOverlap(windows[i], windows[j])) {
        conflictWith[i] |= 1 << j;
        conflictWith[j] |= 1 << i;
      }
    }
  }

  const candidates: CandidateRecord[] = [];
  let evaluatedCount = 0;
  const count = 2 ** n;
  for (let mask = 0; mask < count; mask++) {
    const ids: string[] = [];
    let cost = 0;
    for (let i = 0; i < n; i++) {
      if ((mask >> i) & 1) {
        ids.push(pool[i]);
        cost += items[i].costCents;
      }
    }
    const record: CandidateRecord = { index: mask, interventionIds: ids, costCents: cost, status: "not_evaluated" };
    if (cost > budgetCents) {
      record.status = "rejected";
      record.reason = "over_budget";
      record.reasonDetail = { budgetCents, excessCents: cost - budgetCents };
    } else {
      const clash = firstConflict(mask, conflictWith);
      if (clash !== null) {
        record.status = "rejected";
        record.reason = "conflicting_override";
        record.reasonDetail = { target: items[clash[0]].target, first: pool[clash[0]], second: pool[clash[1]] };
      } else {
        evaluatedCount++;
      }
    }
    candidates.push(record);
  }
  return ok({ pool, candidates, evaluatedCount });
}

/** The clashing pair with the smallest first member, or null. Pool order is sorted id order. */
function firstConflict(mask: number, conflictWith: readonly number[]): [number, number] | null {
  for (let i = 0; i < conflictWith.length; i++) {
    if (!((mask >> i) & 1)) continue;
    const partners = conflictWith[i] & mask;
    if (partners === 0) continue;
    // Any partner below i would have been found at its own, earlier position, so the lowest set
    // bit is above i.
    let j = 0;
    while (!((partners >> j) & 1)) j++;
    return [i, j];
  }
  return null;
}
