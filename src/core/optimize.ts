/**
 * Budget-constrained exhaustive optimiser (R10; F25 to F30; OPT §2 to §6).
 *
 * What: for one named objective, evaluates every subset of the searched interventions within the
 * caps, rejects each infeasible one with exactly one reason, ranks the feasible ones by the total
 * order of F28 and reports the cost/objective frontier. Under uncertainty every candidate is
 * scored by its mean over the same seeded runs (common random numbers), and the winner is compared
 * with the runner-up by a paired difference.
 *
 * Why exhaustive: simulated outcomes interact (BM-B: either of two interventions alone adds nothing,
 * both together add 12), so greedy or additive shortcuts are wrong in general (OPT §1.4). The
 * result is "best among the enumerated candidates under the model's assumptions" (and "for this
 * seed and run count" under uncertainty), never a real-world optimum.
 */

import type { ValidatedModel } from "./schema.ts";
import type { CoreError, Result } from "./errors.ts";
import type { StudySession } from "./session.ts";
import type { CandidateRecord, CapDiagnostics, RejectionReason } from "./enumerate.ts";
import type { ParetoPoint, RankedItem } from "./rank.ts";
import type { EvaluationContext, MetricBound, RunnerUp } from "./optimize-eval.ts";
import { err, ok } from "./errors.ts";
import { LIMITS } from "./limits.ts";
import { RNG_VERSION, validateSeed } from "./rng.ts";
import { createRunSampler } from "./sampling.ts";
import { createSession } from "./session.ts";
import { workPerTick } from "./workload.ts";
import {
  capDiagnostics,
  checkCandidateCap,
  checkRunCap,
  checkWorkCap,
  enumerateCandidates,
  selectCandidatePool,
} from "./enumerate.ts";
import { paretoFrontier, rankCandidates } from "./rank.ts";
import { compareRunnerUp, evaluateCandidate } from "./optimize-eval.ts";

/** Optimiser call configuration (design §3.6, verbatim). */
export interface OptimizationConfig {
  objectiveId: string; // exactly one (F25)
  budgetCents?: number; // overrides the model's budget constraint
  candidateIds?: readonly string[]; // subset of interventions to search; default all
  uncertainty?: { seed: number; runs: number }; // runs 100..1000; absent -> one nominal run each
}

/** Optimiser result (design §3.6, verbatim). */
export interface OptimizationResult {
  modelFingerprint: string;
  objectiveId: string;
  direction: "minimize" | "maximize";
  budgetCents: number;
  mode: "deterministic" | "monteCarlo";
  seed?: number;
  runs?: number;
  rngVersion?: "fmix32-chain-v1";
  candidates: readonly CandidateRecord[]; // all of them, index order; candidates[0] is "do nothing"
  ranking: readonly number[]; // feasible indices in total order
  selected: CandidateRecord | null; // ranking[0], or null with all candidates reported
  rejectedCounts: Readonly<Partial<Record<RejectionReason, number>>>;
  frontier: readonly ParetoPoint[]; // cost strictly up, objective strictly better
  runnerUp?: RunnerUp; // Monte Carlo only, when at least two candidates are feasible
  caps: CapDiagnostics;
}

/**
 * Budget that applies to the call.
 *
 * Source: design §3.6 (`budgetCents` overrides the model's budget constraint) and OPT §1.1
 * (`cost(x) <= B`). The documents are silent on a model with several budget constraints or none:
 * several must all hold, so the smallest applies; with none the budget is unlimited and reported
 * as `Number.MAX_SAFE_INTEGER`.
 */
function resolveBudget(model: ValidatedModel, budgetCents: unknown): Result<number> {
  if (budgetCents !== undefined) {
    if (typeof budgetCents !== "number" || !Number.isSafeInteger(budgetCents) || budgetCents < 0) {
      return err("E_INVALID_BUDGET", { path: "/budgetCents", value: budgetCents });
    }
    return ok(budgetCents);
  }
  let budget = Number.MAX_SAFE_INTEGER;
  for (const c of model.model.constraints) {
    if (c.kind === "budget" && c.maxCents < budget) budget = c.maxCents;
  }
  return ok(budget);
}

/** Seed and run count under uncertainty, or null for deterministic mode (S1-e). */
function resolveUncertainty(value: unknown): Result<{ seed: number; runs: number } | null> {
  if (value === undefined) return ok(null);
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return err("E_SCHEMA", { path: "/uncertainty", reason: "notAnObject" });
  }
  const { seed, runs } = value as { seed?: unknown; runs?: unknown };
  const checkedSeed = validateSeed(seed);
  if (!checkedSeed.ok) return checkedSeed;
  if (
    typeof runs !== "number" ||
    !Number.isInteger(runs) ||
    runs < LIMITS.MONTE_CARLO_RUNS_MIN ||
    runs > LIMITS.MONTE_CARLO_RUNS_MAX
  ) {
    return err("E_INVALID_RUNS", { runs, min: LIMITS.MONTE_CARLO_RUNS_MIN, max: LIMITS.MONTE_CARLO_RUNS_MAX });
  }
  return ok({ seed: checkedSeed.value, runs });
}

/** Metric bounds from the model's `metricBound` constraints, in declaration order. */
function metricBounds(model: ValidatedModel): MetricBound[] {
  const bounds: MetricBound[] = [];
  model.model.constraints.forEach((c, i) => {
    if (c.kind !== "metricBound") return;
    bounds.push({
      constraint: i,
      variable: c.variable,
      aggregate: c.aggregate,
      ...(c.min !== undefined ? { min: c.min } : {}),
      ...(c.max !== undefined ? { max: c.max } : {}),
      key: `${c.variable}:${c.aggregate}`,
    });
  });
  return bounds;
}

/** Assemble the result once every candidate is done, in index order (chunk-size independent). */
function assemble(
  ctx: EvaluationContext,
  candidates: CandidateRecord[],
  budgetCents: number,
  caps: CapDiagnostics,
  uncertainty: { seed: number; runs: number } | null,
): OptimizationResult {
  const feasible: RankedItem[] = [];
  const rejectedCounts: Partial<Record<RejectionReason, number>> = {};
  for (const c of candidates) {
    if (c.status === "feasible") {
      feasible.push({ index: c.index, scoreKey: c.scoreKey!, costCents: c.costCents, interventionIds: c.interventionIds, objective: c.objective! });
    } else if (c.reason !== undefined) {
      rejectedCounts[c.reason] = (rejectedCounts[c.reason] ?? 0) + 1;
    }
  }
  const ranking = rankCandidates(feasible);
  const selected = ranking.length > 0 ? candidates[ranking[0]] : null;
  const result: OptimizationResult = {
    modelFingerprint: ctx.model.fingerprint,
    objectiveId: ctx.objectiveId,
    direction: ctx.direction,
    budgetCents,
    mode: uncertainty === null ? "deterministic" : "monteCarlo",
    ...(uncertainty === null ? {} : { seed: uncertainty.seed, runs: uncertainty.runs, rngVersion: RNG_VERSION }),
    candidates,
    ranking,
    selected,
    rejectedCounts,
    frontier: paretoFrontier(feasible),
    caps,
  };
  if (uncertainty !== null && ranking.length >= 2) {
    const runnerUp = compareRunnerUp(ctx, candidates[ranking[0]], candidates[ranking[1]]);
    if (runnerUp !== null) result.runnerUp = runnerUp;
  }
  return result;
}

/**
 * Prepare an optimisation the caller advances in chunks (design §4). Units are candidates, in
 * index order; `result()` after `cancel()` gives `E_CANCELLED` with `completedCandidates` and
 * `candidates` (the table so far, unranked, unevaluated rows marked "not_evaluated"; R10.15).
 *
 * @param model - Validated model.
 * @param config - Untrusted at run time (it may come from saved state); every field is checked.
 * @returns The session, or (in this order) `E_SCHEMA` (`path: "/config"` not an object),
 *   `E_UNKNOWN_OBJECTIVE` (`objectiveId`), `E_INVALID_BUDGET`, `E_SCHEMA` / `E_LIMIT_EXCEEDED`
 *   (`selectionLength`) / `E_UNKNOWN_INTERVENTION` for `candidateIds`, `E_SCHEMA` (`/uncertainty`),
 *   `E_INVALID_SEED`, `E_INVALID_RUNS`, `E_LIMIT_EXCEEDED` (`optimizerCandidates`), `E_INVALID_COST`
 *   (`costSumNotSafe`), `E_LIMIT_EXCEEDED` (`optimizerWork`). Both caps are checked before any
 *   simulation. The finished session's `result()` may give `E_OBJECTIVE_SCALE`. Never throws.
 */
export function createOptimization(
  model: ValidatedModel,
  config: OptimizationConfig,
): Result<StudySession<OptimizationResult>> {
  const raw: unknown = config;
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    return err("E_SCHEMA", { path: "/config", reason: "notAnObject" });
  }
  const objectiveId: unknown = config.objectiveId;
  const objective = model.model.objectives.find((o) => o.id === objectiveId);
  if (objective === undefined) {
    return err("E_UNKNOWN_OBJECTIVE", { objectiveId: typeof objectiveId === "string" ? objectiveId : String(objectiveId) });
  }
  const budget = resolveBudget(model, config.budgetCents);
  if (!budget.ok) return budget;
  const pool = selectCandidatePool(model, config.candidateIds);
  if (!pool.ok) return pool;
  const uncertainty = resolveUncertainty(config.uncertainty);
  if (!uncertainty.ok) return uncertainty;

  const runs = uncertainty.value === null ? 1 : uncertainty.value.runs;
  const H = model.model.horizon;
  const nodes = model.totalAstNodes;
  const variables = model.model.variables.length;
  const perTick = workPerTick(model);
  const n = pool.value.length;
  const candidateCap = checkCandidateCap(capDiagnostics(n, 0, runs, H, perTick));
  if (!candidateCap.ok) return candidateCap;

  const enumeration = enumerateCandidates(model, pool.value, budget.value);
  if (!enumeration.ok) return enumeration;
  // Under uncertainty the winner and runner-up are simulated once more for their paired
  // comparison; counting them keeps the cap an upper bound on the real work.
  const comparison = uncertainty.value !== null && enumeration.value.evaluatedCount >= 2 ? 2 : 0;
  const caps = capDiagnostics(n, enumeration.value.evaluatedCount, runs, H, perTick, comparison);
  const runCap = checkRunCap(enumeration.value.evaluatedCount + comparison, runs);
  if (!runCap.ok) return runCap;
  const workCap = checkWorkCap(caps, runs, H, nodes, variables, perTick);
  if (!workCap.ok) return workCap;

  // Common random numbers: run r of every candidate uses the same sampled inputs (F20, F27).
  let runInputs: (Readonly<Record<string, number>> | undefined)[] = [undefined];
  if (uncertainty.value !== null) {
    const sampler = createRunSampler(model, uncertainty.value.seed);
    runInputs = Array.from({ length: runs }, (_, r) => sampler(r));
  }
  const ctx: EvaluationContext = {
    model,
    objectiveId: objective.id,
    direction: objective.direction,
    objectiveMetric: { variable: objective.variable, aggregate: objective.aggregate },
    bounds: metricBounds(model),
    runInputs,
    monteCarlo: uncertainty.value !== null,
  };

  const candidates = enumeration.value.candidates;
  let scaleFailure: CoreError | undefined;
  const step = (index: number): void => {
    const record = candidates[index];
    if (record.status !== "not_evaluated") return; // rejected by the cheap pass, never simulated
    const outcome = evaluateCandidate(ctx, record);
    if (!outcome.ok) scaleFailure ??= outcome.error;
  };
  const finish = (): Result<OptimizationResult> =>
    scaleFailure !== undefined ? { ok: false, error: scaleFailure } : ok(assemble(ctx, candidates, budget.value, caps, uncertainty.value));

  // R10.15: a cancelled search has no winner, but reports every candidate with its status so far
  // ("feasible", "rejected" with its reason, or "not_evaluated"). Copies, so later work cannot
  // change a table already handed out.
  const partial = () => ({ candidates: candidates.map((c) => ({ ...c })) });

  return ok(createSession(candidates.length, step, finish, "completedCandidates", partial));
}

/**
 * Run an optimisation to completion: `createOptimization` followed by `advance(Infinity)`, so the
 * two paths give deep-equal results.
 *
 * @param model - Validated model. @param config - As for `createOptimization`.
 * @returns The result, or any error of `createOptimization` or `E_OBJECTIVE_SCALE`.
 */
export function optimize(model: ValidatedModel, config: OptimizationConfig): Result<OptimizationResult> {
  const session = createOptimization(model, config);
  if (!session.ok) return session;
  session.value.advance(Number.POSITIVE_INFINITY);
  return session.value.result();
}
