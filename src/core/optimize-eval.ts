/**
 * Scoring one optimiser candidate, and the runner-up comparison (F26, F27, F30; OPT §5.1, §6.4).
 *
 * What: simulates a candidate once per run (one nominal run in deterministic mode, or the shared
 * common-random-number inputs under uncertainty), applies the rejection checks in the fixed order
 * of OPT §5.1 (simulation error, non-finite metric, metric bound; the first failure is the one
 * reason), and records the score.
 *
 * Why these rules: a candidate with even one failing run is rejected, because averaging only the
 * runs that worked would bias its score (OPT §5.1). Only errors and computed-bound violations
 * reject; every other warning is reported elsewhere and never rejects (F26, audit C5). Bounds are
 * judged on the same mean as the objective (F27).
 */

import type { ValidatedModel } from "./schema.ts";
import type { CoreError, Result } from "./errors.ts";
import type { Aggregate } from "./types.ts";
import type { MetricSpec } from "./metrics.ts";
import type { CandidateRecord } from "./enumerate.ts";
import { ok } from "./errors.ts";
import { computeMetric } from "./metrics.ts";
import { simulate } from "./simulate.ts";
import { mean, quantileType7, sampleSd } from "./stats.ts";
import { quantizeObjective } from "./rank.ts";

/** Normal-approximation multiplier for the runner-up interval, as written in OPT §6.4. */
const INTERVAL_Z = 1.96;

/** One metric bound taken from the model's `metricBound` constraints. */
export interface MetricBound {
  /** Position of the constraint in the model's `constraints` array. */
  readonly constraint: number;
  readonly variable: string;
  readonly aggregate: Aggregate;
  readonly min?: number;
  readonly max?: number;
  /** Key in `boundValues`: `<variable>:<aggregate>`. */
  readonly key: string;
}

/** Everything a candidate evaluation needs; identical for every candidate of one call. */
export interface EvaluationContext {
  readonly model: ValidatedModel;
  readonly objectiveId: string;
  readonly direction: "minimize" | "maximize";
  readonly objectiveMetric: MetricSpec;
  readonly bounds: readonly MetricBound[];
  /** Parameter base values per run; `[undefined]` = one nominal run (deterministic mode). */
  readonly runInputs: readonly (Readonly<Record<string, number>> | undefined)[];
  readonly monteCarlo: boolean;
}

/** Winner versus runner-up paired difference (design §3.6). */
export interface RunnerUp {
  index: number;
  meanDifference: number;
  sdDifference: number | null;
  standardError: number | null;
  interval95: { lower: number; upper: number } | null;
  distinguishable: boolean;
}

/** Copy an error's scalar details (structured, no prose) and add the code and run. */
function failureDetail(error: CoreError, run: number): Record<string, string | number> {
  const detail: Record<string, string | number> = {};
  for (const key of Object.keys(error.details)) {
    const value = error.details[key];
    if (typeof value === "string" || typeof value === "number") detail[key] = value;
  }
  detail.code = error.code;
  detail.run = run;
  return detail;
}

/** Objective values per run, or the first failure and the number of failing runs. */
function runCandidate(
  ctx: EvaluationContext,
  ids: readonly string[],
): { objective: number[]; bounds: number[][]; failed: number; first?: Record<string, string | number> } {
  const objective: number[] = [];
  const bounds: number[][] = ctx.bounds.map(() => []);
  let failed = 0;
  let first: Record<string, string | number> | undefined;
  for (let r = 0; r < ctx.runInputs.length; r++) {
    const input = ctx.runInputs[r];
    const res = simulate(ctx.model, input === undefined ? { selection: ids } : { selection: ids, parameterValues: input });
    if (!res.ok) {
      failed++;
      first ??= failureDetail(res.error, r);
      continue;
    }
    if (res.value.boundsViolated) {
      failed++;
      const d = res.value.diagnostics.find((x) => x.code === "W_BOUND_VIOLATION")!;
      first ??= { code: d.code, variable: d.variable, tick: d.tick ?? 0, run: r };
      continue;
    }
    objective.push(computeMetric(res.value, ctx.objectiveMetric));
    ctx.bounds.forEach((b, k) => bounds[k].push(computeMetric(res.value, b)));
  }
  return { objective, bounds, failed, first };
}

/** Mean of finite values, or null when any value or the mean itself is not finite. */
function finiteMean(values: readonly number[]): number | null {
  if (!values.every(Number.isFinite)) return null;
  const m = mean(values);
  return m !== null && Number.isFinite(m) ? m : null;
}

/**
 * Simulate and score one candidate that passed the budget and conflict checks.
 *
 * @param ctx - Shared evaluation context.
 * @param record - The candidate; updated in place to "feasible" or "rejected" with one reason.
 * @returns ok, or `E_OBJECTIVE_SCALE` when a feasible candidate's score key is not a safe integer
 *   (a call-level failure, not a rejection reason).
 */
export function evaluateCandidate(ctx: EvaluationContext, record: CandidateRecord): Result<void> {
  const runs = runCandidate(ctx, record.interventionIds);
  if (runs.failed > 0) {
    record.status = "rejected";
    record.reason = "simulation_error";
    record.reasonDetail = { ...runs.first!, failedRuns: runs.failed };
    return ok(undefined);
  }

  const objective = finiteMean(runs.objective);
  if (objective === null) {
    record.status = "rejected";
    record.reason = "non_finite_metric";
    record.reasonDetail = { metric: "objective", objectiveId: ctx.objectiveId };
    return ok(undefined);
  }
  const boundValues: Record<string, number> = {};
  for (let k = 0; k < ctx.bounds.length; k++) {
    const value = finiteMean(runs.bounds[k]);
    if (value === null) {
      record.status = "rejected";
      record.reason = "non_finite_metric";
      record.reasonDetail = { metric: "constraint", constraint: ctx.bounds[k].constraint };
      return ok(undefined);
    }
    boundValues[ctx.bounds[k].key] = value;
  }

  record.objective = objective;
  if (ctx.monteCarlo) {
    record.spread = {
      p05: quantileType7(runs.objective, 5)!,
      p50: quantileType7(runs.objective, 50)!,
      p95: quantileType7(runs.objective, 95)!,
    };
  }
  if (ctx.bounds.length > 0) record.boundValues = boundValues;

  for (const b of ctx.bounds) {
    const value = boundValues[b.key];
    const side = b.max !== undefined && value > b.max ? "max" : b.min !== undefined && value < b.min ? "min" : null;
    if (side !== null) {
      record.status = "rejected";
      record.reason = "bound_violated";
      record.reasonDetail = {
        constraint: b.constraint,
        variable: b.variable,
        aggregate: b.aggregate,
        value,
        bound: side === "max" ? b.max! : b.min!,
        side,
      };
      return ok(undefined);
    }
  }

  const key = quantizeObjective(objective, ctx.direction);
  if (!key.ok) return { ok: false, error: { code: key.error.code, details: { ...key.error.details, index: record.index } } };
  record.scoreKey = key.value;
  record.status = "feasible";
  return ok(undefined);
}

/**
 * Paired per-run difference winner minus runner-up under common random numbers (OPT §6.4, F30).
 * Both candidates were feasible, so every run succeeds; they are re-simulated here rather than
 * keeping every candidate's runs in memory.
 *
 * `distinguishable` answers one question only: "is the winner's better score more than Monte Carlo
 * sampling noise, for this seed and run count?" It is therefore true only when (a) the two score
 * keys differ, so the ranking was decided by the objective and not by cost or a tie-break, and
 * (b) the whole interval lies on the winner's side of zero. A winner that ranks first on cost with
 * an equal score is never called distinguishable, whatever floating-point noise the difference
 * carries (optimiser audit OA-1).
 *
 * @param ctx - The context used to score them.
 * @param winner - The top-ranked candidate. @param runnerUp - The second-ranked candidate.
 * @returns Mean, sample sd and SE = sd / sqrt(R) of D_r = Y_r(winner) − Y_r(runner-up), the
 *   normal-approximation interval mean ± 1.96 SE, and the flag above; null if a run failed.
 */
export function compareRunnerUp(
  ctx: EvaluationContext,
  winner: CandidateRecord,
  runnerUp: CandidateRecord,
): RunnerUp | null {
  const a = runCandidate(ctx, winner.interventionIds);
  const b = runCandidate(ctx, runnerUp.interventionIds);
  if (a.failed > 0 || b.failed > 0) return null;
  const diffs = a.objective.map((y, r) => y - b.objective[r]);
  const meanDifference = mean(diffs)!;
  const sdDifference = sampleSd(diffs);
  const standardError = sdDifference === null ? null : sdDifference / Math.sqrt(diffs.length);
  const interval95 =
    standardError === null
      ? null
      : { lower: meanDifference - INTERVAL_Z * standardError, upper: meanDifference + INTERVAL_Z * standardError };
  const decidedByScore = winner.scoreKey !== runnerUp.scoreKey;
  const onWinnersSide =
    interval95 !== null && (ctx.direction === "minimize" ? interval95.upper < 0 : interval95.lower > 0);
  const distinguishable = decidedByScore && onWinnersSide;
  return { index: runnerUp.index, meanDifference, sdDifference, standardError, interval95, distinguishable };
}
