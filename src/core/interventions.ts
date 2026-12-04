/**
 * Intervention windows and selection checking (F11 to F13, MS §8).
 *
 * What: resolves the tick window of an intervention and decides whether a set of chosen
 * interventions (a "selection") is usable: every id known, and no two chosen interventions
 * overriding the same parameter on the same tick.
 *
 * Why here and not in the simulator: the interface needs to tell a person that two choices clash
 * the moment they tick the second box, without running anything; the simulator and the optimiser
 * need exactly the same rule. One definition serves all three.
 */

import type { ValidatedModel } from "./schema.ts";
import type { Intervention } from "./types.ts";
import type { Result } from "./errors.ts";
import { err, ok } from "./errors.ts";
import { LIMITS } from "./limits.ts";
import { codeUnitCompare } from "./text.ts";

/** Intervention ids; order is irrelevant and duplicates count once. */
export type Selection = readonly string[];

/** First and last tick (inclusive) on which an intervention overrides its parameter. */
export interface TickWindow {
  readonly start: number;
  readonly end: number;
}

/**
 * Resolve an intervention's window: `start ≤ t ≤ min(H, start + duration − 1)`.
 *
 * @param intervention - A validated intervention (start and duration are whole ticks if present).
 * @param horizon - The model horizon H.
 * @returns The window, with defaults applied: start 1, duration to the end of the horizon.
 */
export function resolveWindow(intervention: Intervention, horizon: number): TickWindow {
  const start = intervention.start ?? 1;
  const end = intervention.duration === undefined ? horizon : Math.min(horizon, start + intervention.duration - 1);
  return { start, end };
}

/** True when two windows share at least one tick. */
export function windowsOverlap(a: TickWindow, b: TickWindow): boolean {
  return a.start <= b.end && b.start <= a.end;
}

/**
 * Validate a selection and return it in canonical form.
 *
 * @param model - Validated model.
 * @param selection - Intervention ids, in any order. Checked at run time, because it may come
 *   from saved state or a URL rather than from typed code.
 * @returns The ids sorted by code unit with duplicates removed. Failures:
 *   `E_SCHEMA` (`path: "/selection"`, `reason: "notAnArray"`, or `/selection/<i>` with
 *   `"notAString"`); `E_LIMIT_EXCEEDED` (`limit: "selectionLength"`); `E_UNKNOWN_INTERVENTION`
 *   (`intervention`: the smallest unknown id); `E_INTERVENTION_CONFLICT` (`target`: the smallest
 *   parameter id with a clash, `interventions`: every selected intervention on that parameter,
 *   sorted). Never throws.
 */
export function checkSelection(model: ValidatedModel, selection: Selection): Result<readonly string[]> {
  const raw: unknown = selection;
  if (!Array.isArray(raw)) return err("E_SCHEMA", { path: "/selection", reason: "notAnArray" });
  if (raw.length > LIMITS.SELECTION_LENGTH) {
    return err("E_LIMIT_EXCEEDED", { limit: "selectionLength", value: raw.length, max: LIMITS.SELECTION_LENGTH });
  }
  for (let i = 0; i < raw.length; i++) {
    if (typeof raw[i] !== "string") return err("E_SCHEMA", { path: `/selection/${i}`, reason: "notAString" });
  }

  const ids = Array.from(new Set(raw as string[])).sort(codeUnitCompare);
  const byId = new Map(model.model.interventions.map((i) => [i.id, i]));
  const byTarget = new Map<string, { id: string; window: TickWindow }[]>();

  for (const id of ids) {
    const intervention = byId.get(id);
    if (intervention === undefined) return err("E_UNKNOWN_INTERVENTION", { intervention: id });
    const group = byTarget.get(intervention.target) ?? [];
    group.push({ id, window: resolveWindow(intervention, model.model.horizon) });
    byTarget.set(intervention.target, group);
  }

  for (const target of Array.from(byTarget.keys()).sort(codeUnitCompare)) {
    const group = byTarget.get(target)!;
    for (let a = 0; a < group.length; a++) {
      for (let b = a + 1; b < group.length; b++) {
        if (windowsOverlap(group[a].window, group[b].window)) {
          return err("E_INTERVENTION_CONFLICT", { target, interventions: group.map((g) => g.id) });
        }
      }
    }
  }
  return ok(ids);
}
