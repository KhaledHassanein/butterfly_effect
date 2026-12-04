/**
 * Baseline versus intervention comparison.
 *
 * Both runs use identical nominal parameter values (or same sampled values for MC).
 * Returns per-tick delta (scenario - baseline) for every variable and objective aggregates.
 * Both runs come from the same model, so they hold the same variables and tick count; no
 * value is ever substituted for a missing one.
 */

import type { ValidatedModel } from "./schema.ts";
import type { SimulationResult, SimulateOptions } from "./simulate.ts";
import type { Result } from "./errors.ts";
import { ok } from "./errors.ts";
import { simulate } from "./simulate.ts";
import { computeMetric } from "./metrics.ts";

/** Comparison result. */
export interface ComparisonResult {
  readonly modelFingerprint: string;
  readonly baseline: SimulationResult;
  readonly scenario: SimulationResult;
  readonly delta: Readonly<Record<string, readonly number[]>>;
  readonly objectives: readonly {
    readonly objectiveId: string;
    readonly baseline: number;
    readonly scenario: number;
    readonly difference: number;
  }[];
}

/**
 * Run baseline and scenario comparison on a model.
 *
 * @param model - Validated model.
 * @param selection - Intervention ids to activate in the scenario.
 * @param options - Shared parameter values (for MC runs).
 * @returns ComparisonResult, or any error `simulate` returns for the baseline or the scenario.
 */
export function compareScenarios(
  model: ValidatedModel,
  selection: readonly string[],
  options?: { parameterValues?: Readonly<Record<string, number>> },
): Result<ComparisonResult> {
  const sharedOptions: SimulateOptions = {
    parameterValues: options?.parameterValues,
  };

  const baselineResult = simulate(model, sharedOptions);
  if (!baselineResult.ok) return baselineResult;

  const scenarioResult = simulate(model, { ...sharedOptions, selection });
  if (!scenarioResult.ok) return scenarioResult;

  const baseline = baselineResult.value;
  const scenario = scenarioResult.value;

  // Compute delta
  const delta: Record<string, readonly number[]> = {};
  for (const id of Object.keys(baseline.series)) {
    const bArr = baseline.series[id];
    const sArr = scenario.series[id];
    delta[id] = bArr.map((b, i) => sArr[i] - b);
  }

  // Aggregate objectives
  const objectives = model.model.objectives.map((obj) => {
    const bVal = computeMetric(baseline, obj);
    const sVal = computeMetric(scenario, obj);
    return {
      objectiveId: obj.id,
      baseline: bVal,
      scenario: sVal,
      difference: sVal - bVal,
    };
  });

  return ok({
    modelFingerprint: model.fingerprint,
    baseline,
    scenario,
    delta,
    objectives,
  });
}
