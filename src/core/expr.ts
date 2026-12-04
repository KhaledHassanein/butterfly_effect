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
import type { Diagnostic, ErrorCode } from "./errors.ts";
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
  /** Path of the root expression, e.g. `/variables/<id>/expr`; extended to the failing node on error. */
  path: string;
  /** W_LARGE_MAGNITUDE tracker: variable -> true if already warned. */
  largeMagnitudeWarned: Record<string, boolean>;
  /** Collect warnings from evaluation. */
  warnings: Diagnostic[];
}

/**
 * Internal signal that evaluation failed at a particular node. It carries the node itself, not
 * its path: building a path string for every node on every tick was the largest avoidable cost of
 * a study, so the path is worked out only when a failure actually happens (see `evaluate`).
 */
class EvalAbort {
  readonly code: ErrorCode;
  readonly node: Expr;
  readonly extra: Readonly<Record<string, unknown>>;
  constructor(code: ErrorCode, node: Expr, extra: Readonly<Record<string, unknown>> = {}) {
    this.code = code;
    this.node = node;
    this.extra = extra;
  }
}

/** Locate `target` (by identity) inside `root` and return its path, or null if it is not there. */
function pathTo(root: Expr, target: Expr, path: string): string | null {
  if (root === target) return path;
  if ("args" in root) {
    for (let i = 0; i < root.args.length; i++) {
      const found = pathTo(root.args[i], target, `${path}/args/${i}`);
      if (found !== null) return found;
    }
  }
  return null;
}

/**
 * Safely evaluate an expression in a tick context.
 *
 * @param expr - Root expression.
 * @param ctx - Evaluation context.
 * @returns Finite numeric result.
 * @throws CoreFailure on E_DIV_ZERO, E_CLAMP_RANGE, E_NON_FINITE (and E_UNKNOWN_REF or E_SCHEMA,
 *   which validation makes unreachable). The payload names the variable, the tick and the path
 *   of the node at fault (for a division, the divisor).
 */
export function evaluate(expr: Expr, ctx: EvalContext): number {
  try {
    return evalNode(expr, ctx);
  } catch (e) {
    if (!(e instanceof EvalAbort)) throw e;
    const path = pathTo(expr, e.node, ctx.path) ?? ctx.path;
    const details =
      e.code === "E_UNKNOWN_REF" || e.code === "E_SCHEMA"
        ? { variable: ctx.variableId, ...e.extra, path }
        : { variable: ctx.variableId, tick: ctx.tick, path };
    throw new CoreFailure({ code: e.code, details });
  }
}

function evalNode(expr: Expr, ctx: EvalContext): number {
  let result: number;

  switch (expr.op) {
    case "lit":
      result = expr.value;
      break;

    case "ref": {
      const v = ctx.current[expr.id];
      // Unreachable after validation; raised, never defaulted.
      if (v === undefined) throw new EvalAbort("E_UNKNOWN_REF", expr, { ref: expr.id });
      result = v;
      break;
    }

    case "prev": {
      const v = ctx.previous[expr.id];
      if (v === undefined) throw new EvalAbort("E_UNKNOWN_REF", expr, { ref: expr.id });
      result = v;
      break;
    }

    case "time":
      result = ctx.tick;
      break;

    case "add": {
      result = evalNode(expr.args[0], ctx);
      for (let i = 1; i < expr.args.length; i++) result += evalNode(expr.args[i], ctx);
      break;
    }

    case "sub": {
      const a = evalNode(expr.args[0], ctx);
      const b = evalNode(expr.args[1], ctx);
      result = a - b;
      break;
    }

    case "mul": {
      result = evalNode(expr.args[0], ctx);
      for (let i = 1; i < expr.args.length; i++) result *= evalNode(expr.args[i], ctx);
      break;
    }

    case "div": {
      const a = evalNode(expr.args[0], ctx);
      const b = evalNode(expr.args[1], ctx);
      // `b === 0` is also true for -0.
      if (b === 0) throw new EvalAbort("E_DIV_ZERO", expr.args[1]);
      result = a / b;
      break;
    }

    case "min": {
      result = evalNode(expr.args[0], ctx);
      for (let i = 1; i < expr.args.length; i++) {
        const v = evalNode(expr.args[i], ctx);
        if (v < result) result = v;
      }
      break;
    }

    case "max": {
      result = evalNode(expr.args[0], ctx);
      for (let i = 1; i < expr.args.length; i++) {
        const v = evalNode(expr.args[i], ctx);
        if (v > result) result = v;
      }
      break;
    }

    case "clamp": {
      const lo = evalNode(expr.args[0], ctx);
      const x = evalNode(expr.args[1], ctx);
      const hi = evalNode(expr.args[2], ctx);
      if (lo > hi) throw new EvalAbort("E_CLAMP_RANGE", expr);
      result = Math.min(Math.max(x, lo), hi);
      break;
    }

    // Comparisons: both sides are always evaluated, left then right; exact IEEE-754; 1 or 0.
    case "lt": {
      const a = evalNode(expr.args[0], ctx);
      result = a < evalNode(expr.args[1], ctx) ? 1 : 0;
      break;
    }
    case "le": {
      const a = evalNode(expr.args[0], ctx);
      result = a <= evalNode(expr.args[1], ctx) ? 1 : 0;
      break;
    }
    case "gt": {
      const a = evalNode(expr.args[0], ctx);
      result = a > evalNode(expr.args[1], ctx) ? 1 : 0;
      break;
    }
    case "ge": {
      const a = evalNode(expr.args[0], ctx);
      result = a >= evalNode(expr.args[1], ctx) ? 1 : 0;
      break;
    }
    case "eq": {
      const a = evalNode(expr.args[0], ctx);
      result = a === evalNode(expr.args[1], ctx) ? 1 : 0;
      break;
    }
    case "ne": {
      const a = evalNode(expr.args[0], ctx);
      result = a !== evalNode(expr.args[1], ctx) ? 1 : 0;
      break;
    }

    case "if": {
      const cond = evalNode(expr.args[0], ctx);
      // Lazy: only the taken branch is evaluated.
      result = cond !== 0 ? evalNode(expr.args[1], ctx) : evalNode(expr.args[2], ctx);
      break;
    }

    default: {
      const unknownNode: never = expr;
      throw new EvalAbort("E_SCHEMA", unknownNode as Expr, { op: (unknownNode as Expr).op });
    }
  }

  // Check finiteness after every node.
  if (!Number.isFinite(result)) throw new EvalAbort("E_NON_FINITE", expr);

  // W_LARGE_MAGNITUDE once per variable.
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
