/**
 * Error and warning code registry for the computational core.
 *
 * Every error (`E_*`) aborts validation, a scenario or a run. Every warning (`W_*`) never aborts.
 * Codes are stable identifiers for versioned API contracts. User-facing prose comes from a UI
 * message catalogue keyed by code, never from this module.
 */

/** Load-time, scenario or run-time error codes. */
export type ErrorCode =
  // Load
  | "E_SCHEMA"
  | "E_SCHEMA_VERSION"
  | "E_DUPLICATE_ID"
  | "E_INVALID_ID"
  | "E_UNKNOWN_REF"
  | "E_PREV_NOT_STATE"
  | "E_CYCLE"
  | "E_INVALID_BOUNDS"
  | "E_INVALID_DISTRIBUTION"
  | "E_NON_FINITE_INPUT"
  | "E_PARAM_OUT_OF_BOUNDS"
  | "E_LIMIT_EXCEEDED"
  | "E_INTERVENTION_TARGET"
  | "E_INTERVENTION_WINDOW"
  | "E_INTERVENTION_OUT_OF_BOUNDS"
  | "E_INVALID_COST"
  | "E_STREAM_COLLISION"
  // Scenario (selection check)
  | "E_INTERVENTION_CONFLICT"
  | "E_UNKNOWN_INTERVENTION"
  // Run
  | "E_DIV_ZERO"
  | "E_CLAMP_RANGE"
  | "E_NON_FINITE"
  | "E_CANCELLED"
  // Study (statistics)
  | "E_INVALID_SEED"
  | "E_INVALID_RUNS"
  | "E_NO_VALID_RUNS"
  // Study (optimiser)
  | "E_UNKNOWN_OBJECTIVE"
  | "E_INVALID_BUDGET"
  | "E_OBJECTIVE_SCALE";

/** Warning codes (never abort). */
export type WarningCode =
  | "W_BOUND_VIOLATION"
  | "W_LARGE_MAGNITUDE"
  | "W_UNUSED_VARIABLE";

/** Structured error result with stable code and typed payload. */
export interface CoreError {
  readonly code: ErrorCode;
  readonly details: Readonly<Record<string, unknown>>;
}

/** Runtime diagnostic (warning only). */
export interface Diagnostic {
  readonly code: WarningCode;
  readonly variable: string;
  readonly tick?: number;
  readonly details: Readonly<Record<string, unknown>>;
}

/** Discriminated result type. */
export type Result<T> = { ok: true; value: T } | { ok: false; error: CoreError };

/**
 * Metadata for every code (completeness checked in tests).
 */
export const ERROR_CODES: Readonly<
  Record<
    ErrorCode | WarningCode,
    { readonly phase: "load" | "scenario" | "run" | "study"; readonly severity: "error" | "warning" }
  >
> = {
  // Load
  E_SCHEMA: { phase: "load", severity: "error" },
  E_SCHEMA_VERSION: { phase: "load", severity: "error" },
  E_DUPLICATE_ID: { phase: "load", severity: "error" },
  E_INVALID_ID: { phase: "load", severity: "error" },
  E_UNKNOWN_REF: { phase: "load", severity: "error" },
  E_PREV_NOT_STATE: { phase: "load", severity: "error" },
  E_CYCLE: { phase: "load", severity: "error" },
  E_INVALID_BOUNDS: { phase: "load", severity: "error" },
  E_INVALID_DISTRIBUTION: { phase: "load", severity: "error" },
  E_NON_FINITE_INPUT: { phase: "load", severity: "error" },
  E_PARAM_OUT_OF_BOUNDS: { phase: "load", severity: "error" },
  E_LIMIT_EXCEEDED: { phase: "load", severity: "error" },
  E_INTERVENTION_TARGET: { phase: "load", severity: "error" },
  E_INTERVENTION_WINDOW: { phase: "load", severity: "error" },
  E_INTERVENTION_OUT_OF_BOUNDS: { phase: "load", severity: "error" },
  E_INVALID_COST: { phase: "load", severity: "error" },
  E_STREAM_COLLISION: { phase: "load", severity: "error" },
  // Scenario
  E_INTERVENTION_CONFLICT: { phase: "scenario", severity: "error" },
  E_UNKNOWN_INTERVENTION: { phase: "scenario", severity: "error" },
  // Run
  E_DIV_ZERO: { phase: "run", severity: "error" },
  E_CLAMP_RANGE: { phase: "run", severity: "error" },
  E_NON_FINITE: { phase: "run", severity: "error" },
  E_CANCELLED: { phase: "run", severity: "error" },
  // Study
  E_INVALID_SEED: { phase: "study", severity: "error" },
  E_INVALID_RUNS: { phase: "study", severity: "error" },
  E_NO_VALID_RUNS: { phase: "study", severity: "error" },
  E_UNKNOWN_OBJECTIVE: { phase: "study", severity: "error" },
  E_INVALID_BUDGET: { phase: "study", severity: "error" },
  E_OBJECTIVE_SCALE: { phase: "study", severity: "error" },
  // Warnings
  W_BOUND_VIOLATION: { phase: "run", severity: "warning" },
  W_LARGE_MAGNITUDE: { phase: "run", severity: "warning" },
  W_UNUSED_VARIABLE: { phase: "load", severity: "warning" },
};

/** Create a successful result. */
export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

/** Create a failed result. */
export function err<T>(code: ErrorCode, details: Record<string, unknown> = {}): Result<T> {
  return { ok: false, error: { code, details } };
}

/**
 * Private exception for unwinding deep evaluation stacks.
 * Never crosses module boundaries (caught at simulate boundary).
 */
export class CoreFailure extends Error {
  readonly coreError: CoreError;
  constructor(coreError: CoreError) {
    super(coreError.code);
    this.name = "CoreFailure";
    this.coreError = coreError;
  }
}
