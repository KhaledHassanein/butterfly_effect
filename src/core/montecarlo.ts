/**
 * Seeded Monte Carlo study (ST §4, F15 to F24): the spread of outcomes under the model's stated
 * parameter uncertainty, for the baseline and any number of scenarios.
 *
 * How it stays reproducible:
 * - run r of every scenario uses the same sampled parameter values (common random numbers, F20);
 * - each run's numbers are stored by run index, and all statistics are computed once, after the
 *   last run, in run order, so chunk size and cancel-and-restart cannot change a single bit;
 * - nothing here keeps time or draws from a shared stream.
 *
 * How it stays honest: a run that fails is excluded from every statistic and counted by error
 * code (F22); a study where some scenario has no valid run fails with `E_NO_VALID_RUNS` instead of
 * returning empty or NaN statistics (S1-a). The result describes the model's assumptions only: the
 * percentile range is a simulated spread, not a confidence interval or a forecast (F24).
 */

import type { ValidatedModel } from "./schema.ts";
import type { ErrorCode, Result } from "./errors.ts";
import { err, ok } from "./errors.ts";
import type { MetricSpec } from "./metrics.ts";
import { computeMetric } from "./metrics.ts";
import { simulate } from "./simulate.ts";
import { createRunSampler } from "./sampling.ts";
import { RNG_VERSION } from "./rng.ts";
import { mean, quantileType7, sampleSd, wilson95 } from "./stats.ts";
import { LIMITS } from "./limits.ts";
import type { StudySession } from "./session.ts";
import { createSession } from "./session.ts";
import type { BreachThreshold, MonteCarloConfig, StudyPlan } from "./montecarlo-config.ts";
import { planStudy } from "./montecarlo-config.ts";

/** Simulated 5th, 50th and 95th percentiles (type 7, integer percents; F21). */
export interface QuantileSummary {
  readonly p05: number;
  readonly p50: number;
  readonly p95: number;
}

/** Summary of one metric over the valid runs of one scenario. */
export interface MetricSummary {
  readonly metric: MetricSpec;
  readonly validRuns: number;
  readonly mean: number;
  /** Sample standard deviation; null with fewer than 2 valid runs. */
  readonly sd: number | null;
  /** Monte Carlo standard error of the mean, sd / sqrt(n); null with fewer than 2 valid runs. */
  readonly se: number | null;
  readonly min: number;
  readonly max: number;
  readonly quantiles: QuantileSummary;
  /** Scenario minus baseline over runs valid in both (not present on the baseline itself). */
  readonly pairedDifference?: { readonly mean: number; readonly se: number | null; readonly pairedRuns: number };
  /**
   * Present, instead of `pairedDifference`, on a scenario metric when no run was valid in both the
   * scenario and the baseline, so there is nothing to pair. Never present on the baseline.
   */
  readonly pairedDifferenceUnavailable?: "noJointlyValidRuns";
}

/** Share of valid runs in which a threshold was breached, with its sampling-error interval. */
export interface BreachEstimate {
  readonly thresholdId: string;
  readonly breaches: number;
  readonly validRuns: number;
  /** breaches / validRuns. */
  readonly probability: number;
  /** Wilson 95% interval: Monte Carlo sampling error only. */
  readonly wilson95: { readonly lower: number; readonly upper: number };
}

/** Everything a study reports for one scenario. */
export interface ScenarioStudy {
  readonly scenarioId: string;
  readonly selection: readonly string[];
  readonly requestedRuns: number;
  /** validRuns + failedRuns.total = requestedRuns. */
  readonly validRuns: number;
  readonly failedRuns: {
    readonly total: number;
    readonly byCode: Readonly<Partial<Record<ErrorCode, number>>>;
    /** At most the first 100 failed runs, in run order. */
    readonly firstFailures: readonly { readonly run: number; readonly code: ErrorCode }[];
  };
  /** Valid runs in which a computed value left its declared bounds; kept in the statistics. */
  readonly flaggedRuns: {
    readonly total: number;
    readonly runs: readonly number[];
    /** total / validRuns (R9.9), so no caller has to divide. */
    readonly share: number;
  };
  readonly metrics: readonly MetricSummary[];
  readonly breaches: readonly BreachEstimate[];
}

/** Result of a Monte Carlo study. */
export interface MonteCarloResult {
  readonly modelFingerprint: string;
  readonly rngVersion: typeof RNG_VERSION;
  readonly seed: number;
  readonly runs: number;
  /** Baseline first, then by scenario id. */
  readonly scenarios: readonly ScenarioStudy[];
}

/** Per-scenario storage, indexed by run so completion order can never matter. */
interface ScenarioStore {
  /** Error code of each run, or null when the run was valid. */
  readonly failure: (ErrorCode | null)[];
  readonly flagged: boolean[];
  /** values[k][run] for the k-th tracked quantity (metrics first, then thresholds). */
  readonly values: Float64Array[];
}

/** Compare a run's value with a threshold on raw doubles (F23). */
function breaches(value: number, threshold: BreachThreshold): boolean {
  switch (threshold.op) {
    case "gt":
      return value > threshold.value;
    case "ge":
      return value >= threshold.value;
    case "lt":
      return value < threshold.value;
    case "le":
      return value <= threshold.value;
  }
}

/** Summarise one metric over the valid runs, in run order. `values` is non-empty. */
function summarise(metric: MetricSpec, values: readonly number[]): MetricSummary {
  const n = values.length;
  const sd = sampleSd(values);
  let min = values[0];
  let max = values[0];
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return {
    metric,
    validRuns: n,
    mean: mean(values)!,
    sd,
    se: sd === null ? null : sd / Math.sqrt(n),
    min,
    max,
    quantiles: { p05: quantileType7(values, 5)!, p50: quantileType7(values, 50)!, p95: quantileType7(values, 95)! },
  };
}

/** Failure counts of one scenario: total, by code, and the first failed runs. */
function countFailures(store: ScenarioStore): ScenarioStudy["failedRuns"] {
  const byCode: Partial<Record<ErrorCode, number>> = {};
  const firstFailures: { run: number; code: ErrorCode }[] = [];
  let total = 0;
  store.failure.forEach((code, run) => {
    if (code === null) return;
    total++;
    byCode[code] = (byCode[code] ?? 0) + 1;
    if (firstFailures.length < LIMITS.FAILURE_SAMPLE) firstFailures.push({ run, code });
  });
  return { total, byCode, firstFailures };
}

/** Assemble the final result from the per-run stores (called once, after the last run). */
function assemble(model: ValidatedModel, plan: StudyPlan, stores: readonly ScenarioStore[]): Result<MonteCarloResult> {
  const failures = stores.map(countFailures);
  if (failures.some((f) => f.total === plan.runs)) {
    // No statistics at all: a scenario with nothing valid cannot be compared with anything.
    return err("E_NO_VALID_RUNS", {
      scenarios: plan.scenarios.map((s, i) => ({
        scenarioId: s.id,
        requestedRuns: plan.runs,
        failedRuns: failures[i].total,
        byCode: failures[i].byCode,
      })),
    });
  }

  const baseline = stores[0];
  let overflow: { scenarioId: string; metric: MetricSpec } | undefined;
  const scenarios = plan.scenarios.map((scenario, s): ScenarioStudy => {
    const store = stores[s];
    const validRuns: number[] = [];
    const flagged: number[] = [];
    for (let r = 0; r < plan.runs; r++) {
      if (store.failure[r] !== null) continue;
      validRuns.push(r);
      if (store.flagged[r]) flagged.push(r);
    }

    const metrics = plan.metrics.map((metric, k): MetricSummary => {
      const summary = summarise(metric, validRuns.map((r) => store.values[k][r]));
      // Every run can be finite and their sum still overflow; such a summary is not a number
      // anyone should read, so the whole study fails instead (audit A1).
      if (!Number.isFinite(summary.mean) || (summary.sd !== null && !Number.isFinite(summary.sd))) {
        overflow ??= { scenarioId: scenario.id, metric };
      }
      if (s === 0) return summary;
      // Paired difference against the baseline over runs valid in both (CRN, ST §5).
      const differences = validRuns
        .filter((r) => baseline.failure[r] === null)
        .map((r) => store.values[k][r] - baseline.values[k][r]);
      if (differences.length === 0) return { ...summary, pairedDifferenceUnavailable: "noJointlyValidRuns" };
      const sd = sampleSd(differences);
      return {
        ...summary,
        pairedDifference: {
          mean: mean(differences)!,
          se: sd === null ? null : sd / Math.sqrt(differences.length),
          pairedRuns: differences.length,
        },
      };
    });

    const breachEstimates = plan.thresholds.map((threshold, t): BreachEstimate => {
      const column = store.values[plan.metrics.length + t];
      let k = 0;
      for (const r of validRuns) if (breaches(column[r], threshold)) k++;
      return {
        thresholdId: threshold.id,
        breaches: k,
        validRuns: validRuns.length,
        probability: k / validRuns.length,
        wilson95: wilson95(k, validRuns.length)!,
      };
    });

    return {
      scenarioId: scenario.id,
      selection: scenario.selection,
      requestedRuns: plan.runs,
      validRuns: validRuns.length,
      failedRuns: failures[s],
      flaggedRuns: { total: flagged.length, runs: flagged, share: flagged.length / validRuns.length },
      metrics,
      breaches: breachEstimates,
    };
  });

  if (overflow !== undefined) {
    return err("E_NON_FINITE", { reason: "statisticOverflow", scenario: overflow.scenarioId, ...overflow.metric });
  }

  return ok({
    modelFingerprint: model.fingerprint,
    rngVersion: RNG_VERSION,
    seed: plan.seed,
    runs: plan.runs,
    scenarios,
  });
}

/**
 * Create a Monte Carlo study session. Units are runs: `advance(n)` performs up to n runs of every
 * scenario.
 *
 * @param model - Validated model.
 * @param config - Seed, run count (100..1000), scenarios, metrics, thresholds.
 * @returns A session, or a configuration error (see `planStudy`): `E_SCHEMA`, `E_INVALID_SEED`,
 *   `E_INVALID_RUNS`, `E_DUPLICATE_ID`, `E_UNKNOWN_INTERVENTION`, `E_INTERVENTION_CONFLICT`,
 *   `E_UNKNOWN_REF`, `E_NON_FINITE_INPUT`, `E_LIMIT_EXCEEDED` (`monteCarloWork`). The session's
 *   `result()` returns `E_CANCELLED` (`completedRuns`) after `cancel()` or before the last run,
 *   `E_NO_VALID_RUNS` (per-scenario failure counts by code) when a scenario has no valid run, and
 *   `E_NON_FINITE` (`reason: "statisticOverflow"`) when a mean or sd overflows although every run
 *   was finite.
 */
export function createMonteCarloStudy(
  model: ValidatedModel,
  config: MonteCarloConfig,
): Result<StudySession<MonteCarloResult>> {
  const planned = planStudy(model, config);
  if (!planned.ok) return planned;
  const plan = planned.value;

  // Quantities tracked per run: the metrics, then each threshold's own (variable, aggregate).
  const tracked: readonly MetricSpec[] = [...plan.metrics, ...plan.thresholds];
  const sampler = createRunSampler(model, plan.seed);
  const stores: ScenarioStore[] = plan.scenarios.map(() => ({
    failure: new Array<ErrorCode | null>(plan.runs).fill(null),
    flagged: new Array<boolean>(plan.runs).fill(false),
    values: tracked.map(() => new Float64Array(plan.runs)),
  }));

  const step = (run: number): void => {
    const parameterValues = sampler(run); // one draw per run, shared by every scenario
    plan.scenarios.forEach((scenario, s) => {
      const store = stores[s];
      const result = simulate(model, { selection: scenario.selection, parameterValues });
      if (!result.ok) {
        store.failure[run] = result.error.code;
        return;
      }
      for (let k = 0; k < tracked.length; k++) {
        const value = computeMetric(result.value, tracked[k]);
        // A finite series can still overflow when summed; such a run has no usable metric.
        if (!Number.isFinite(value)) {
          store.failure[run] = "E_NON_FINITE";
          return;
        }
        store.values[k][run] = value;
      }
      store.flagged[run] = result.value.boundsViolated;
    });
  };

  return ok(createSession(plan.runs, step, () => assemble(model, plan, stores), "completedRuns"));
}

/**
 * Run a Monte Carlo study to completion.
 *
 * @param model - Validated model.
 * @param config - Study configuration.
 * @returns Exactly what `createMonteCarloStudy` followed by `advance(Infinity)` and `result()`
 *   returns: the result, a configuration error, or `E_NO_VALID_RUNS`.
 */
export function runMonteCarlo(model: ValidatedModel, config: MonteCarloConfig): Result<MonteCarloResult> {
  const session = createMonteCarloStudy(model, config);
  if (!session.ok) return session;
  session.value.advance(Infinity);
  return session.value.result();
}
