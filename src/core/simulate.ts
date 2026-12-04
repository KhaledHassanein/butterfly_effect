/**
 * Deterministic simulation loop.
 *
 * Tick semantics (MS §1.1, F2):
 *   t = 0: state variables take initial values; parameters and derived have no t=0 value.
 *   t = 1..H: (1) set parameters (base value, or an active intervention's override);
 *             (2) evaluate every state and derived variable in Kahn order;
 *             (3) store end-of-tick values.
 *
 * Outputs a SimulationResult with a series of length H for every variable (index i <-> tick i+1),
 * the initial state values and sorted diagnostics.
 *
 * Safety rules applied here:
 * - Inputs from the caller (selection, parameter values) are validated, never trusted (audit D3,
 *   D11): an unknown key, a non-finite or out-of-bounds value is an error, not a silent no-op.
 * - Working tables keyed by variable id have no prototype, so an id such as `constructor` can
 *   never read an inherited member as a value (release checklist F2).
 * - There is no "use 0 if missing" path: every variable is evaluated on every tick, and the
 *   evaluator raises if it is ever asked for a value that does not exist.
 */

import type { ValidatedModel } from "./schema.ts";
import type { Diagnostic, Result } from "./errors.ts";
import type { EvalContext } from "./expr.ts";
import type { Variable } from "./types.ts";
import { CoreFailure, err, ok } from "./errors.ts";
import { evaluate } from "./expr.ts";
import { checkSelection, resolveWindow } from "./interventions.ts";
import { nominalValue } from "./distributions.ts";
import { codeUnitCompare, emptyTable } from "./text.ts";
import { LIMITS } from "./limits.ts";

/** An active override of one parameter over a tick window. */
interface Override {
  readonly value: number;
  readonly start: number;
  readonly end: number;
}

/** Scenario configuration recorded in the result. */
export interface ScenarioConfig {
  /** Selected intervention ids, sorted, duplicates removed. */
  readonly selection: readonly string[];
  /** Base value actually used for every parameter. */
  readonly parameterValues: Readonly<Record<string, number>>;
  readonly seed?: number;
  readonly runIndex?: number;
}

/** Full simulation result (MS §1.3). */
export interface SimulationResult {
  readonly modelFingerprint: string;
  readonly scenario: ScenarioConfig;
  readonly ticks: readonly number[];
  readonly initial: Readonly<Record<string, number>>;
  readonly series: Readonly<Record<string, readonly number[]>>;
  /**
   * Warnings only, sorted by tick, variable id, code. `W_BOUND_VIOLATION` appears once per
   * variable, at its first violating tick, with `details.count` = number of violating ticks.
   */
  readonly diagnostics: readonly Diagnostic[];
  /** True when any computed value left its declared bounds on any tick. */
  readonly boundsViolated: boolean;
  /** Number of (variable, tick) pairs outside declared bounds; the sum of every `count`. */
  readonly totalBoundViolations: number;
}

/** Options for simulate(). */
export interface SimulateOptions {
  /** Intervention ids to activate (default: none = baseline). */
  selection?: readonly string[];
  /**
   * Base value per parameter; absent -> nominal (F18). Used by Monte Carlo and sensitivity.
   * Keys must be parameter ids of the model; values must be finite and inside the parameter's
   * declared bounds. Anything else is rejected with a structured error, never silently dropped.
   */
  parameterValues?: Readonly<Record<string, number>>;
}

/** Resolve the base value of every parameter: the caller's value where given, else nominal. */
function resolveBaseValues(
  parameters: readonly (Variable & { type: "parameter" })[],
  given: unknown,
): Result<Record<string, number>> {
  const base = emptyTable<number>();
  for (const p of parameters) base[p.id] = nominalValue(p.distribution);
  if (given === undefined) return ok(base);

  if (given === null || typeof given !== "object" || Array.isArray(given)) {
    return err("E_SCHEMA", { path: "/parameterValues", reason: "notAnObject" });
  }
  // Only a plain record is accepted: a Map or a class instance has no own keys to read, and
  // treating it as "nothing given" would silently run the nominal values (audit A3).
  const prototype: unknown = Object.getPrototypeOf(given);
  if (prototype !== Object.prototype && prototype !== null) {
    return err("E_SCHEMA", { path: "/parameterValues", reason: "notAPlainObject" });
  }
  const byId = new Map(parameters.map((p) => [p.id, p]));
  for (const id of Object.keys(given).sort(codeUnitCompare)) {
    const path = `/parameterValues/${id}`;
    const parameter = byId.get(id);
    if (parameter === undefined) return err("E_UNKNOWN_REF", { ref: id, path, reason: "notAParameter" });
    const value: unknown = (given as Record<string, unknown>)[id];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      return err("E_NON_FINITE_INPUT", { variable: id, path });
    }
    // The same magnitude limit as a literal in the model file (MS §9).
    if (Math.abs(value) > LIMITS.LITERAL_MAX_MAGNITUDE) {
      return err("E_LIMIT_EXCEEDED", {
        limit: "literalMagnitude",
        value,
        max: LIMITS.LITERAL_MAX_MAGNITUDE,
        path,
      });
    }
    const { min, max } = parameter.bounds ?? {};
    if (min !== undefined && value < min) return err("E_PARAM_OUT_OF_BOUNDS", { variable: id, value, bound: "min" });
    if (max !== undefined && value > max) return err("E_PARAM_OUT_OF_BOUNDS", { variable: id, value, bound: "max" });
    base[id] = value;
  }
  return ok(base);
}

/** Sort warnings by tick, then variable id, then code, so output order never depends on timing. */
function sortDiagnostics(diagnostics: Diagnostic[]): void {
  diagnostics.sort(
    (a, b) =>
      (a.tick ?? 0) - (b.tick ?? 0) || codeUnitCompare(a.variable, b.variable) || codeUnitCompare(a.code, b.code),
  );
}

/**
 * Run a single deterministic simulation.
 *
 * @param model - Validated model.
 * @param options - Selection and parameter base values.
 * @returns The series and diagnostics, or an error: any `checkSelection` failure
 *   (`E_UNKNOWN_INTERVENTION`, `E_INTERVENTION_CONFLICT`, `E_SCHEMA`, `E_LIMIT_EXCEEDED`); for
 *   `parameterValues`: `E_SCHEMA` (not an object), `E_UNKNOWN_REF` (key is not a parameter),
 *   `E_NON_FINITE_INPUT`, `E_LIMIT_EXCEEDED` (`literalMagnitude`), `E_PARAM_OUT_OF_BOUNDS`; at run time `E_DIV_ZERO`, `E_CLAMP_RANGE`,
 *   `E_NON_FINITE`. Never throws for any model or input.
 */
export function simulate(model: ValidatedModel, options?: SimulateOptions): Result<SimulationResult> {
  const m = model.model;
  const H = m.horizon;

  // Only an absent selection means "baseline"; null or any other non-array is an error (audit A3).
  const given = options?.selection;
  const checked = checkSelection(model, given === undefined ? [] : given);
  if (!checked.ok) return checked;
  const selection = checked.value;

  const parameters = m.variables.filter((v): v is Variable & { type: "parameter" } => v.type === "parameter");
  const baseResult = resolveBaseValues(parameters, options?.parameterValues);
  if (!baseResult.ok) return baseResult;
  const base = baseResult.value;

  // Selected overrides per parameter. checkSelection guarantees windows on one parameter are
  // disjoint, so at most one applies on any tick.
  const overrides = new Map<string, Override[]>();
  const interventionById = new Map(m.interventions.map((i) => [i.id, i]));
  for (const id of selection) {
    const intervention = interventionById.get(id)!;
    const list = overrides.get(intervention.target) ?? [];
    list.push({ value: intervention.value, ...resolveWindow(intervention, H) });
    overrides.set(intervention.target, list);
  }

  // Computed variables in evaluation order.
  const variableById = new Map(m.variables.map((v) => [v.id, v]));
  const computed = model.order
    .map((id) => variableById.get(id)!)
    .filter((v): v is Exclude<Variable, { type: "parameter" }> => v.type !== "parameter")
    // The error path of each expression is built once, not on every tick (hot loop).
    .map((v) => ({ v, path: `/variables/${v.id}/expr`, series: [] as number[] }));

  const initial: Record<string, number> = {};
  let previous = emptyTable<number>();
  for (const v of m.variables) {
    if (v.type === "state") {
      initial[v.id] = v.initial;
      previous[v.id] = v.initial;
    }
  }

  const seriesById = new Map<string, number[]>(parameters.map((p) => [p.id, []]));
  for (const entry of computed) seriesById.set(entry.v.id, entry.series);
  const diagnostics: Diagnostic[] = [];
  const largeMagnitudeWarned = emptyTable<boolean>();
  const boundRecords = new Map<string, { count: number }>();
  let totalBoundViolations = 0;

  for (let t = 1; t <= H; t++) {
    const current = emptyTable<number>();

    // (1) Parameters: an active override, else the base value.
    for (const p of parameters) {
      let value = base[p.id];
      const list = overrides.get(p.id);
      if (list !== undefined) {
        for (const o of list) {
          if (t >= o.start && t <= o.end) {
            value = o.value;
            break;
          }
        }
      }
      current[p.id] = value;
      seriesById.get(p.id)!.push(value);
    }

    // (2) State and derived variables in Kahn order.
    const next = emptyTable<number>();
    // One context per tick, re-pointed at each variable: allocating one per variable per tick
    // was a measurable share of a Monte Carlo study's time.
    const ctx: EvalContext = {
      current,
      previous,
      tick: t,
      variableId: "",
      path: "",
      largeMagnitudeWarned,
      warnings: diagnostics,
    };
    for (const entry of computed) {
      const v = entry.v;
      ctx.variableId = v.id;
      ctx.path = entry.path;

      let value: number;
      try {
        value = evaluate(v.expr, ctx);
      } catch (e) {
        if (e instanceof CoreFailure) return { ok: false, error: e.coreError };
        throw e; // a programming error, not a model failure (design §7)
      }

      // Bounds on computed values are diagnosed, never enforced (F7): one record per variable,
      // at the first violating tick, whose count grows with every later violating tick.
      const { min, max } = v.bounds ?? {};
      const belowMin = min !== undefined && value < min;
      if (belowMin || (max !== undefined && value > max)) {
        totalBoundViolations++;
        const record = boundRecords.get(v.id);
        if (record === undefined) {
          const details = { value, bound: belowMin ? min : max, count: 1 };
          boundRecords.set(v.id, details);
          diagnostics.push({ code: "W_BOUND_VIOLATION", variable: v.id, tick: t, details });
        } else {
          record.count++;
        }
      }

      current[v.id] = value;
      entry.series.push(value);
      if (v.type === "state") next[v.id] = value;
    }

    // (3) This tick's end-of-tick state levels become the next tick's `prev`.
    previous = next;
  }

  sortDiagnostics(diagnostics);

  // Output records are ordinary objects in declaration order (ids start with a letter, so no key
  // can collide with `__proto__`).
  const series: Record<string, readonly number[]> = {};
  for (const v of m.variables) series[v.id] = seriesById.get(v.id)!;
  const parameterValues: Record<string, number> = {};
  for (const p of parameters) parameterValues[p.id] = base[p.id];

  return ok({
    modelFingerprint: model.fingerprint,
    scenario: { selection, parameterValues },
    ticks: Array.from({ length: H }, (_, i) => i + 1),
    initial,
    series,
    diagnostics,
    boundsViolated: totalBoundViolations > 0,
    totalBoundViolations,
  });
}

/**
 * Return the nominal value of every parameter (F18): the value for `fixed`, the midpoint for
 * `uniform`, the mode for `triangular`.
 *
 * @param model - Validated model.
 * @returns A record keyed by parameter id, in declaration order.
 */
export function nominalParameterValues(model: ValidatedModel): Readonly<Record<string, number>> {
  const result: Record<string, number> = {};
  for (const v of model.model.variables) {
    if (v.type === "parameter") result[v.id] = nominalValue(v.distribution);
  }
  return result;
}
