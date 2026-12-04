/**
 * Semantic checks on the interventions a model declares (F11 to F13, MS §8).
 *
 * What: target must be a parameter, the window must be whole ticks inside the horizon, the cost
 * must be whole non-negative cents, and the override value must respect the parameter's bounds.
 *
 * Why overlapping windows are NOT checked here: a model may declare several interventions on one
 * parameter (F13). Whether two of them clash is a property of a selection, checked in
 * `interventions.ts`.
 */

import type { Model } from "./types.ts";
import type { Result } from "./errors.ts";
import { err, ok } from "./errors.ts";

type IdCheck = (id: string, path: string) => Result<void>;
type TextCheck = (text: string, path: string, multiLine: boolean) => Result<void>;
type MagnitudeCheck = (value: number, path: string) => Result<void>;

/**
 * Check every declared intervention.
 *
 * @param model - Model whose variables are already validated.
 * @param declared - Ids already taken by variables; intervention ids are added to it, because
 *   variables and interventions share one id namespace.
 * @param checkId - Shared id-pattern check (passed in to keep one definition of the pattern).
 * @param checkText - Shared display-text check.
 * @param checkMagnitude - Shared literal-magnitude check.
 * @returns `ok`, or the first of `E_INVALID_ID`, `E_DUPLICATE_ID`, `E_INTERVENTION_TARGET`,
 *   `E_INTERVENTION_WINDOW`, `E_INVALID_COST`, `E_LIMIT_EXCEEDED`, `E_INTERVENTION_OUT_OF_BOUNDS`.
 */
export function checkInterventions(
  model: Model,
  declared: Set<string>,
  checkId: IdCheck,
  checkText: TextCheck,
  checkMagnitude: MagnitudeCheck,
): Result<void> {
  const variables = new Map(model.variables.map((v) => [v.id, v]));

  for (const intervention of model.interventions) {
    const id = intervention.id;
    const base = `/interventions/${id}`;
    const idCheck = checkId(id, base + "/id");
    if (!idCheck.ok) return idCheck;
    const label = checkText(intervention.label, base + "/label", false);
    if (!label.ok) return label;
    if (declared.has(id)) return err("E_DUPLICATE_ID", { id });
    declared.add(id);

    const target = variables.get(intervention.target);
    if (target === undefined) {
      return err("E_INTERVENTION_TARGET", { intervention: id, target: intervention.target, reason: "notFound" });
    }
    if (target.type !== "parameter") {
      return err("E_INTERVENTION_TARGET", { intervention: id, target: intervention.target, reason: "notAParameter" });
    }

    const { start, duration } = intervention;
    if (start !== undefined && (!Number.isInteger(start) || start < 1 || start > model.horizon)) {
      return err("E_INTERVENTION_WINDOW", { intervention: id, reason: "startOutOfRange" });
    }
    if (duration !== undefined && (!Number.isInteger(duration) || duration < 1)) {
      return err("E_INTERVENTION_WINDOW", { intervention: id, reason: "durationNotPositiveInteger" });
    }

    if (!Number.isSafeInteger(intervention.costCents) || intervention.costCents < 0) {
      return err("E_INVALID_COST", { intervention: id, cost: intervention.costCents });
    }

    const magnitude = checkMagnitude(intervention.value, base + "/value");
    if (!magnitude.ok) return magnitude;
    const { min, max } = target.bounds ?? {};
    if (min !== undefined && intervention.value < min) {
      return err("E_INTERVENTION_OUT_OF_BOUNDS", { intervention: id, value: intervention.value, bound: "min" });
    }
    if (max !== undefined && intervention.value > max) {
      return err("E_INTERVENTION_OUT_OF_BOUNDS", { intervention: id, value: intervention.value, bound: "max" });
    }
  }
  return ok(undefined);
}
