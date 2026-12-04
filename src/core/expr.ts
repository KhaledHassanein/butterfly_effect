/**
 * Expression AST analysis and safe evaluator.
 *
 * Provides: `walkRefs` (collect reference kinds), `countNodes`/`depth` (for validation),
 * and `evaluate` (the safe tick evaluator). The evaluator raises CoreFailure for arithmetic
 * errors; callers (simulate.ts) catch these and return Result<SimulationResult>.
 *
 * Rules (MS §5.1, F-3.1.6, F-3.1.7):
 * - `if` is lazy: only the taken branch is evaluated.
 * - `div` by exactly 0 or -0 raises E_DIV_ZERO.
 * - `clamp(lo, x, hi)` with lo > hi at run time raises E_CLAMP_RANGE.
 * - Non-finite result after any node raises E_NON_FINITE.
 * - |v| > 1e15 produces W_LARGE_MAGNITUDE once per variable (tracked externally).
 * - Comparisons are exact IEEE-754 and return 1 or 0.
 * - n-ary add/mul/min/max left to right.
 */

import type { Expr } from "./types.ts";
import type { Diagnostic } from "./errors.ts";
import { CoreFailure } from "./errors.ts";
import { LIMITS } from "./limits.ts";

/** Reference kind extracted from an AST. */
export interface ExprRef {
  readonly id: string;
  readonly kind: "current" | "previous";
}

/**
 * Collect all variable references in an expression.
 * @param expr - The expression to walk.
 * @returns Array of {id, kind} pairs (may contain duplicates).
 */
export function walkRefs(expr: Expr): ExprRef[] {
  const refs: ExprRef[] = [];
  walk(expr, refs);
  return refs;
}

function walk(expr: Expr, out: ExprRef[]): void {
  if (expr.op === "ref") {
    out.push({ id: expr.id, kind: "current" });
  } else if (expr.op === "prev") {
    out.push({ id: expr.id, kind: "previous" });
  } else if ("args" in expr) {
    for (const arg of expr.args) {
      walk(arg, out);
    }
  }
}

/** AST metrics: node count and maximum depth. */
export interface AstMetrics {
  readonly nodeCount: number;
  readonly depth: number;
}

/**
 * Measure node count and maximum depth of an expression.
 * @param expr - Root expression.
 * @returns Metrics.
 */
export function astMetrics(expr: Expr): AstMetrics {
  let nodeCount = 0;
  let maxDepth = 0;

  function recurse(e: Expr, d: number): void {
    nodeCount++;
    if (d > maxDepth) maxDepth = d;
    if ("args" in e) {
      for (const arg of e.args) {
        recurse(arg, d + 1);
      }
    }
  }

  recurse(expr, 1);
  return { nodeCount, depth: maxDepth };
}

/**
 * Evaluation context for one tick.
 */
export interface EvalContext {
  /** Current-tick values for all variables (populated in Kahn order). */
  current: Readonly<Record<string, number>>;
  /** Previous-tick state values. */
  previous: Readonly<Record<string, number>>;
  /** Current tick number t (1..H). */
  tick: number;
  /** Variable being evaluated (for diagnostics). */
  variableId: string;
  /** Path into the AST for error messages. */
  path: string;
  /** W_LARGE_MAGNITUDE tracker: variable -> true if already warned. */
  largeMagnitudeWarned: Record<string, boolean>;
  /** Collect warnings from evaluation. */
  warnings: Diagnostic[];
}

/**
 * Safely evaluate an expression in a tick context.
 *
 * @param expr - Root expression.
 * @param ctx - Evaluation context.
 * @returns Finite numeric result.
 * @throws CoreFailure on E_DIV_ZERO, E_CLAMP_RANGE, E_NON_FINITE.
 */
export function evaluate(expr: Expr, ctx: EvalContext): number {
  return evalNode(expr, ctx, ctx.path);
}

function evalNode(expr: Expr, ctx: EvalContext, path: string): number {
  let result: number;

  switch (expr.op) {
    case "lit":
      result = expr.value;
      break;

    case "ref": {
      const v = ctx.current[expr.id];
      if (v === undefined) {
        throw new CoreFailure({
          code: "E_UNKNOWN_REF" as never, // should not reach here after validation
          details: { variable: ctx.variableId, ref: expr.id, path },
        });
      }
      result = v;
      break;
    }

    case "prev": {
      const v = ctx.previous[expr.id];
      if (v === undefined) {
        throw new CoreFailure({
          code: "E_UNKNOWN_REF" as never,
          details: { variable: ctx.variableId, ref: expr.id, path },
        });
      }
      result = v;
      break;
    }

    case "time":
      result = ctx.tick;
      break;

    case "add": {
      result = evalNode(expr.args[0], ctx, path + "/args/0");
      for (let i = 1; i < expr.args.length; i++) {
        result += evalNode(expr.args[i], ctx, `${path}/args/${i}`);
      }
      break;
    }

    case "sub": {
      const a = evalNode(expr.args[0], ctx, path + "/args/0");
      const b = evalNode(expr.args[1], ctx, path + "/args/1");
      result = a - b;
      break;
    }

    case "mul": {
      result = evalNode(expr.args[0], ctx, path + "/args/0");
      for (let i = 1; i < expr.args.length; i++) {
        result *= evalNode(expr.args[i], ctx, `${path}/args/${i}`);
      }
      break;
    }

    case "div": {
      const a = evalNode(expr.args[0], ctx, path + "/args/0");
      const b = evalNode(expr.args[1], ctx, path + "/args/1");
      if (b === 0 || Object.is(b, -0)) {
        throw new CoreFailure({
          code: "E_DIV_ZERO",
          details: { variable: ctx.variableId, tick: ctx.tick, path: path + "/args/1" },
        });
      }
      result = a / b;
      break;
    }

    case "min": {
      result = evalNode(expr.args[0], ctx, path + "/args/0");
      for (let i = 1; i < expr.args.length; i++) {
        const v = evalNode(expr.args[i], ctx, `${path}/args/${i}`);
        if (v < result) result = v;
      }
      break;
    }

    case "max": {
      result = evalNode(expr.args[0], ctx, path + "/args/0");
      for (let i = 1; i < expr.args.length; i++) {
        const v = evalNode(expr.args[i], ctx, `${path}/args/${i}`);
        if (v > result) result = v;
      }
      break;
    }

    case "clamp": {
      const lo = evalNode(expr.args[0], ctx, path + "/args/0");
      const x = evalNode(expr.args[1], ctx, path + "/args/1");
      const hi = evalNode(expr.args[2], ctx, path + "/args/2");
      if (lo > hi) {
        throw new CoreFailure({
          code: "E_CLAMP_RANGE",
          details: { variable: ctx.variableId, tick: ctx.tick, path },
        });
      }
      result = Math.min(Math.max(x, lo), hi);
      break;
    }

    case "lt":
      result = evalNode(expr.args[0], ctx, path + "/args/0") < evalNode(expr.args[1], ctx, path + "/args/1") ? 1 : 0;
      break;
    case "le":
      result = evalNode(expr.args[0], ctx, path + "/args/0") <= evalNode(expr.args[1], ctx, path + "/args/1") ? 1 : 0;
      break;
    case "gt":
      result = evalNode(expr.args[0], ctx, path + "/args/0") > evalNode(expr.args[1], ctx, path + "/args/1") ? 1 : 0;
      break;
    case "ge":
      result = evalNode(expr.args[0], ctx, path + "/args/0") >= evalNode(expr.args[1], ctx, path + "/args/1") ? 1 : 0;
      break;
    case "eq":
      result = evalNode(expr.args[0], ctx, path + "/args/0") === evalNode(expr.args[1], ctx, path + "/args/1") ? 1 : 0;
      break;
    case "ne":
      result = evalNode(expr.args[0], ctx, path + "/args/0") !== evalNode(expr.args[1], ctx, path + "/args/1") ? 1 : 0;
      break;

    case "if": {
      const cond = evalNode(expr.args[0], ctx, path + "/args/0");
      // Lazy: only evaluate the taken branch
      result = cond !== 0 ? evalNode(expr.args[1], ctx, path + "/args/1") : evalNode(expr.args[2], ctx, path + "/args/2");
      break;
    }

    default: {
      const _never: never = expr;
      throw new CoreFailure({
        code: "E_SCHEMA",
        details: { variable: ctx.variableId, op: (_never as Expr).op, path },
      });
    }
  }

  // Check finiteness after every node
  if (!Number.isFinite(result)) {
    throw new CoreFailure({
      code: "E_NON_FINITE",
      details: { variable: ctx.variableId, tick: ctx.tick, path },
    });
  }

  // W_LARGE_MAGNITUDE once per variable
  if (Math.abs(result) > LIMITS.LITERAL_MAX_MAGNITUDE && !ctx.largeMagnitudeWarned[ctx.variableId]) {
    ctx.largeMagnitudeWarned[ctx.variableId] = true;
    ctx.warnings.push({
      code: "W_LARGE_MAGNITUDE",
      variable: ctx.variableId,
      tick: ctx.tick,
      details: { value: result },
    });
  }

  return result;
}
