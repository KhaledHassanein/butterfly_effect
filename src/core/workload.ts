/**
 * Work per simulated tick, the unit of the Monte Carlo and optimiser work caps.
 *
 * Why this file exists: the caps used to multiply by the model's expression-node count alone, so a
 * model made only of parameters (zero nodes) had an estimate of zero and was never refused, and
 * 200 parameters at horizon 1000 with 1000 runs ran 19.7 s in one uninterrupted call.
 *
 * Why the maximum: every variable is processed once per tick even when it has no expression, and
 * expression nodes add cost on top for models that have many. Measured on Node 26 with synthetic
 * models: 200 parameters and no expression took 17.7 microseconds per tick; 1 parameter plus 199
 * one-node derived variables took 19.9; the shop example (142 nodes, 49 variables) took 12.5 to
 * 17.8. With `max(nodes, variables)` as the unit the measured cost was 85 to 126 ns per unit across
 * those three kinds of model, against zero to unbounded before.
 *
 * Why a minimum: a tick also has a fixed cost, and each run aggregates the tracked metrics,
 * thresholds and metric bounds (at most 32 of each) over the horizon. For ordinary models that is
 * lost in the noise (2 against 64 tracked quantities on the shop example: 250 ms against 249 ms),
 * but for a model of one or two variables it is the whole cost: the independent audit ran a
 * one-parameter model with 32 objectives and 32 thresholds exactly at the cap in 21.4 s. No model
 * is therefore charged less than `LIMITS.WORK_PER_TICK_MIN` units per tick.
 *
 * The figure is an estimate, not a guarantee (the budget itself remains provisional).
 */

import type { ValidatedModel } from "./schema.ts";
import { LIMITS } from "./limits.ts";

/**
 * The work-per-tick figure of a model.
 *
 * @param model - A validated model.
 * @returns `max(totalAstNodes, variable count, LIMITS.WORK_PER_TICK_MIN)`. Equals `totalAstNodes`
 *   whenever the model has at least as many nodes as variables and at least the minimum, so the
 *   figures of ordinary models do not change. Never fails.
 */
export function workPerTick(model: ValidatedModel): number {
  return Math.max(model.totalAstNodes, model.model.variables.length, LIMITS.WORK_PER_TICK_MIN);
}
