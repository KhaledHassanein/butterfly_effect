/**
 * Deterministic simulation loop.
 *
 * Tick semantics (MS §1.1, F-3.1.2):
 *   t = 0: state variables take initial values; parameters and derived have no t=0 value.
 *   t = 1..H: (1) set parameters (base or intervention override); (2) evaluate all state/derived
 *             variables in Kahn order; (3) store end-of-tick values.
 *
 * Outputs a SimulationResult with series of length H for every variable (index i <-> tick i+1),
 * plus initial (states only) and sorted diagnostics.
 *
 * Uses the CoreFailure exception protocol for run-time errors; the evaluator throws, we catch here.
 */

import type { ValidatedModel } from "./schema.ts";
import type { Diagnostic } from "./errors.ts";
import type { EvalContext } from "./expr.ts";
import { CoreFailure } from "./errors.ts";
import { err, ok } from "./errors.ts";
import type { Result } from "./errors.ts";
import { evaluate } from "./expr.ts";

/** Active intervention window for one tick. */
interface InterventionOverride {
  target: string;
  value: number;
  start: number; // resolved (default 1)
  end: number; // resolved: min(H, start + duration - 1)
}

/** Scenario configuration recorded in the result. */
export interface ScenarioConfig {
  readonly selection: readonly string[];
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
  readonly diagnostics: readonly Diagnostic[];
  readonly boundsViolated: boolean;
  /** Total count of W_BOUND_VIOLATION events across all variables and ticks. */
  readonly totalBoundViolations: number;
}

/** Options for simulate(). */
export interface SimulateOptions {
  /** Intervention ids to activate (default: none = baseline). */
  selection?: readonly string[];
  /**
   * Override base parameter values (used by Monte Carlo).
   * Keys must be valid parameter ids in the model; values must be finite numbers
   * within the parameter's declared bounds. Unknown keys and out-of-bounds values
   * are rejected with structured errors (never silently dropped).
   */
  parameterValues?: Readonly<Record<string, number>>;
}

/**
 * Run a single deterministic simulation.
 *
 * @param model - Validated model.
 * @param options - Selection and parameter overrides.
 * @returns SimulationResult or error.
 */
export function simulate(model: ValidatedModel, options?: SimulateOptions): Result<SimulationResult> {
  const m = model.model;
  const H = m.horizon;
  const selection = (options?.selection ?? []).slice().sort();

  // Build a fast variable lookup map (avoid O(n) find() inside the tick loop)
  const varById = new Map<string, (typeof m.variables)[number]>();
  for (const v of m.variables) {
    varById.set(v.id, v);
  }

  // Build intervention overrides from selection
  const overrideMap = new Map<string, InterventionOverride[]>();
  for (const id of selection) {
    const intervention = m.interventions.find((i) => i.id === id);
    if (!intervention) {
      return err("E_UNKNOWN_INTERVENTION", { intervention: id });
    }
    const start = intervention.start ?? 1;
    const end = Math.min(H, start + (intervention.duration ?? H - start + 1) - 1);
    if (!overrideMap.has(intervention.target)) {
      overrideMap.set(intervention.target, []);
    }
    overrideMap.get(intervention.target)!.push({ target: intervention.target, value: intervention.value, start, end });
  }

  // Check for window conflicts in this selection
  for (const [target, overrides] of overrideMap) {
    // Sort by start
    const sorted = overrides.slice().sort((a, b) => a.start - b.start);
    for (let i = 0; i < sorted.length - 1; i++) {
      if (sorted[i].end >= sorted[i + 1].start) {
        return err("E_INTERVENTION_CONFLICT", {
          target,
          interventions: selection.filter((id) => {
            const iv = m.interventions.find((x) => x.id === id);
            return iv?.target === target;
          }),
        });
      }
    }
  }

  // Nominal parameter base values
  const nominals: Record<string, number> = {};
  for (const v of m.variables) {
    if (v.type === "parameter") {
      const dist = v.distribution;
      if (dist.kind === "fixed") nominals[v.id] = dist.value;
      else if (dist.kind === "uniform") nominals[v.id] = (dist.min + dist.max) / 2;
      else nominals[v.id] = dist.mode;
    }
  }

  // Validate and apply external parameter overrides
  if (options?.parameterValues) {
    for (const [id, val] of Object.entries(options.parameterValues)) {
      // Must be a known parameter
      const v = varById.get(id);
      if (!v || v.type !== "parameter") {
        return err("E_UNKNOWN_REF", { ref: id, reason: "not a parameter in this model" });
      }
      // Must be finite
      if (!Number.isFinite(val)) {
        return err("E_NON_FINITE_INPUT", { variable: id, value: val });
      }
      // Must be within declared bounds
      if (v.bounds) {
        if (v.bounds.min !== undefined && val < v.bounds.min) {
          return err("E_PARAM_OUT_OF_BOUNDS", { variable: id, value: val, bound: "min" });
        }
        if (v.bounds.max !== undefined && val > v.bounds.max) {
          return err("E_PARAM_OUT_OF_BOUNDS", { variable: id, value: val, bound: "max" });
        }
      }
    }
  }

  // Final parameter values (overridden by options.parameterValues for MC runs)
  const baseParams: Record<string, number> = { ...nominals, ...options?.parameterValues };

  // Initial state values
  const initialValues: Record<string, number> = {};
  for (const v of m.variables) {
    if (v.type === "state") {
      initialValues[v.id] = v.initial;
    }
  }

  // Series accumulator: variableId -> values by tick index (0 = tick 1)
  const seriesAcc: Record<string, number[]> = {};
  for (const v of m.variables) {
    seriesAcc[v.id] = [];
  }

  // Diagnostics accumulator
  const allDiagnostics: Diagnostic[] = [];
  const largeMagnitudeWarned: Record<string, boolean> = {};
  // Track per-variable bound violation count and total count across all variables
  const boundViolationCounts: Record<string, number> = {};
  let totalBoundViolations = 0;
  let boundsViolated = false;

  // Previous-tick state values (start with initials)
  let prevState: Record<string, number> = { ...initialValues };

  // Tick loop
  for (let t = 1; t <= H; t++) {
    // --- (1) Resolve parameters for this tick ---
    const currentValues: Record<string, number> = {};

    for (const v of m.variables) {
      if (v.type === "parameter") {
        // Check active interventions on this parameter at this tick
        const overrides = overrideMap.get(v.id);
        let overrideValue: number | undefined;
        if (overrides) {
          for (const ov of overrides) {
            if (t >= ov.start && t <= ov.end) {
              overrideValue = ov.value;
              break;
            }
          }
        }
        currentValues[v.id] = overrideValue !== undefined ? overrideValue : baseParams[v.id];
      }
    }

    // --- (2) Evaluate state/derived in Kahn order ---
    for (const id of model.order) {
      const v = varById.get(id);
      if (!v || v.type === "parameter") continue; // parameters already set

      const ctx: EvalContext = {
        current: currentValues,
        previous: prevState,
        tick: t,
        variableId: id,
        path: `/variables/${id}/expr`,
        largeMagnitudeWarned,
        warnings: allDiagnostics,
      };

      let value: number;
      try {
        value = evaluate(v.expr, ctx);
      } catch (e) {
        if (e instanceof CoreFailure) {
          return { ok: false, error: e.coreError };
        }
        throw e;
      }

      // Bounds check for computed value (diagnose only, never clamp)
      if (v.bounds) {
        const violatesMin = v.bounds.min !== undefined && value < v.bounds.min;
        const violatesMax = v.bounds.max !== undefined && value > v.bounds.max;
        if (violatesMin || violatesMax) {
          boundsViolated = true;
          const prevCount = boundViolationCounts[id] ?? 0;
          boundViolationCounts[id] = prevCount + 1;
          totalBoundViolations++;
          // Emit one diagnostic per variable per tick (not just the first ever)
          const bound = violatesMin ? v.bounds.min! : v.bounds.max!;
          allDiagnostics.push({
            code: "W_BOUND_VIOLATION",
            variable: id,
            tick: t,
            details: { value, bound, violationCount: boundViolationCounts[id] },
          });
        }
      }

      currentValues[id] = value;
    }

    // --- (3) Store series values ---
    for (const id of Object.keys(seriesAcc)) {
      if (currentValues[id] !== undefined) {
        seriesAcc[id].push(currentValues[id]);
      } else if (varById.get(id)?.type === "state") {
        // State not yet updated (should not happen in a correct model) — use previous value
        seriesAcc[id].push(prevState[id] ?? 0);
      } else {
        // Should never be reached; fail explicitly rather than silently emitting 0
        return err("E_NON_FINITE", { variable: id, tick: t, value: NaN, reason: "variable not evaluated" });
      }
    }

    // --- (4) Advance prev state ---
    const nextPrev: Record<string, number> = { ...prevState };
    for (const v of m.variables) {
      if (v.type === "state" && currentValues[v.id] !== undefined) {
        nextPrev[v.id] = currentValues[v.id];
      }
    }
    prevState = nextPrev;
  }

  // Sort diagnostics by tick, variable id, code
  allDiagnostics.sort((a, b) => {
    const ta = a.tick ?? 0;
    const tb = b.tick ?? 0;
    if (ta !== tb) return ta - tb;
    if (a.variable < b.variable) return -1;
    if (a.variable > b.variable) return 1;
    if (a.code < b.code) return -1;
    if (a.code > b.code) return 1;
    return 0;
  });

  // Freeze series
  const series: Record<string, readonly number[]> = {};
  for (const [id, arr] of Object.entries(seriesAcc)) {
    series[id] = arr;
  }

  return ok({
    modelFingerprint: model.fingerprint,
    scenario: {
      selection,
      parameterValues: { ...baseParams },
    },
    ticks: Array.from({ length: H }, (_, i) => i + 1),
    initial: { ...initialValues },
    series,
    diagnostics: allDiagnostics,
    boundsViolated,
    totalBoundViolations,
  });
}

/**
 * Return the nominal parameter values for a model.
 */
export function nominalParameterValues(model: ValidatedModel): Readonly<Record<string, number>> {
  const result: Record<string, number> = {};
  for (const v of model.model.variables) {
    if (v.type === "parameter") {
      const dist = v.distribution;
      if (dist.kind === "fixed") result[v.id] = dist.value;
      else if (dist.kind === "uniform") result[v.id] = (dist.min + dist.max) / 2;
      else result[v.id] = dist.mode;
    }
  }
  return result;
}
