/**
 * Normative model types, transcribed exactly from MS §11.
 *
 * No logic lives here. Use `op` nodes, field `expr`, `distribution.kind`, `source: {kind, note}`,
 * `timeStep: {value, unit}`, `clamp(lo, x, hi)`, comparison ops `lt le gt ge eq ne`, `if`.
 * No aliases.
 */

/** Stable variable or intervention id. Pattern: ^[a-z][a-z0-9_]{0,63}$ */
export type Id = string;

/** Safe expression tree node — the DSL. */
export type Expr =
  | { readonly op: "lit"; readonly value: number }
  | { readonly op: "ref"; readonly id: Id }
  | { readonly op: "prev"; readonly id: Id }
  | { readonly op: "time" }
  | { readonly op: "add" | "mul"; readonly args: readonly Expr[] }
  | { readonly op: "sub" | "div"; readonly args: readonly [Expr, Expr] }
  | { readonly op: "min" | "max"; readonly args: readonly Expr[] }
  | { readonly op: "clamp"; readonly args: readonly [Expr, Expr, Expr] } // (lo, x, hi)
  | { readonly op: "lt" | "le" | "gt" | "ge" | "eq" | "ne"; readonly args: readonly [Expr, Expr] }
  | { readonly op: "if"; readonly args: readonly [Expr, Expr, Expr] }; // (cond, then, else) — lazy

/** Parameter distribution kind. */
export type Distribution =
  | { readonly kind: "fixed"; readonly value: number }
  | { readonly kind: "uniform"; readonly min: number; readonly max: number }
  | {
      readonly kind: "triangular";
      readonly min: number;
      readonly mode: number;
      readonly max: number;
    };

/** Shared fields for all variable types. */
export interface VariableBase {
  readonly id: Id;
  readonly label: string;
  readonly unit: string;
  readonly description?: string;
  readonly source: { readonly kind: "assumption" | "data" | "literature" | "expert"; readonly note: string };
  readonly bounds?: { readonly min?: number; readonly max?: number };
}

/** Parameter variable — exogenous, may be stochastic, has no expression. */
export interface ParameterVar extends VariableBase {
  readonly type: "parameter";
  readonly distribution: Distribution;
}

/** State variable — has an initial value and an expression giving end-of-tick level. */
export interface StateVar extends VariableBase {
  readonly type: "state";
  readonly initial: number;
  readonly expr: Expr;
}

/** Derived variable — flow or auxiliary during the tick; no initial value. */
export interface DerivedVar extends VariableBase {
  readonly type: "derived";
  readonly expr: Expr;
}

/** Union of variable types. */
export type Variable = ParameterVar | StateVar | DerivedVar;

/** Intervention: on/off override of one parameter's value over a tick window. */
export interface Intervention {
  readonly id: Id;
  readonly label: string;
  readonly target: Id;
  readonly value: number;
  readonly start?: number; // integer >= 1; default 1
  readonly duration?: number; // integer >= 1; default to end of horizon
  readonly costCents: number; // non-negative safe integer
}

/** Metric aggregation function. */
export type Aggregate = "final" | "sum" | "max" | "mean";

/** Objective definition. */
export interface Objective {
  readonly id: Id;
  readonly variable: Id;
  readonly aggregate: Aggregate;
  readonly direction: "minimize" | "maximize";
}

/** Constraint on budget or a metric. */
export type Constraint =
  | { readonly kind: "budget"; readonly maxCents: number }
  | {
      readonly kind: "metricBound";
      readonly variable: Id;
      readonly aggregate: Aggregate;
      readonly max?: number;
      readonly min?: number;
    };

/** Top-level model document. */
export interface Model {
  readonly schemaVersion: "1.0";
  readonly id: Id;
  readonly name: string;
  readonly timeStep: {
    readonly value: number;
    readonly unit: "second" | "minute" | "hour" | "day" | "week" | "month" | "tick";
  };
  readonly horizon: number; // integer, 1..1000
  readonly variables: readonly Variable[];
  readonly interventions: readonly Intervention[];
  readonly objectives: readonly Objective[];
  readonly constraints: readonly Constraint[];
}
