/**
 * Per-run parameter sampling shared by the Monte Carlo study and the optimiser.
 *
 * What: for a (seed, run) pair, gives the base value of every parameter: the fixed value, or one
 * draw from its distribution.
 *
 * Why one shared sampler: common random numbers (F20). Baseline, every scenario and every
 * optimiser candidate must see identical draws in run r, so their differences are caused by the
 * interventions and not by luck. The draw is keyed by (seed, run, stream of the parameter id,
 * tick 0), so it does not depend on evaluation order, on chunking, on which other parameters
 * exist, or on the selection (F15, F16). A parameter is always drawn, even if an intervention
 * overrides it: the override simply wins inside its window (F19).
 */

import type { ValidatedModel } from "./schema.ts";
import type { Distribution } from "./types.ts";
import { drawU32, toUnit } from "./rng.ts";
import { sampleDistribution } from "./distributions.ts";

/** Gives the parameter base values of one run. */
export type RunSampler = (run: number) => Record<string, number>;

/**
 * Create the sampler of a study.
 *
 * @param model - Validated model (its stream ids are collision-free by construction).
 * @param seed - Study seed, already validated as a uint32 (`validateSeed`).
 * @returns A pure function of the run index (0-based uint32) returning a fresh record with one
 *   value per parameter, in declaration order. Values lie inside each distribution's support,
 *   which the load checks keep inside the parameter's bounds, so `simulate` accepts them.
 */
export function createRunSampler(model: ValidatedModel, seed: number): RunSampler {
  const parameters: { id: string; distribution: Distribution; stream: number }[] = [];
  for (const v of model.model.variables) {
    if (v.type === "parameter") {
      parameters.push({ id: v.id, distribution: v.distribution, stream: model.streamIds[v.id] });
    }
  }

  return (run: number): Record<string, number> => {
    const values: Record<string, number> = {};
    for (const p of parameters) {
      values[p.id] =
        p.distribution.kind === "fixed"
          ? p.distribution.value
          : sampleDistribution(p.distribution, toUnit(drawU32(seed, run, p.stream, 0)));
    }
    return values;
  };
}
