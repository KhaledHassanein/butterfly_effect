/**
 * Semantic checks on the expressions of a model: references, `prev` targets, literal size and
 * the node and depth limits of MS §9.
 *
 * Why its own file: these checks walk the expression tree and report the exact node at fault
 * (`/variables/<id>/expr/args/1`), which is more code than the other value rules need.
 * The walk is recursive, which is safe because `scanInput` has already bounded the nesting.
 */

import type { Model, Expr } from "./types.ts";
import type { Result } from "./errors.ts";
import { err, ok } from "./errors.ts";
import { LIMITS } from "./limits.ts";

/** Running totals for one expression. */
interface Tally {
  nodes: number;
  depth: number;
}

/** Check one node and its children; returns the first error found, in left-to-right order. */
function checkNode(
  expr: Expr,
  owner: string,
  path: string,
  depth: number,
  types: ReadonlyMap<string, string>,
  tally: Tally,
): Result<void> {
  tally.nodes++;
  if (depth > tally.depth) tally.depth = depth;

  if (expr.op === "lit") {
    if (Math.abs(expr.value) > LIMITS.LITERAL_MAX_MAGNITUDE) {
      return err("E_LIMIT_EXCEEDED", {
        limit: "literalMagnitude",
        path,
        value: expr.value,
        max: LIMITS.LITERAL_MAX_MAGNITUDE,
      });
    }
  } else if (expr.op === "ref" || expr.op === "prev") {
    const type = types.get(expr.id);
    if (type === undefined) return err("E_UNKNOWN_REF", { variable: owner, ref: expr.id, path });
    if (expr.op === "prev" && type !== "state") return err("E_PREV_NOT_STATE", { variable: owner, ref: expr.id, path });
  } else if (expr.op !== "time") {
    for (let i = 0; i < expr.args.length; i++) {
      const child = checkNode(expr.args[i], owner, `${path}/args/${i}`, depth + 1, types, tally);
      if (!child.ok) return child;
    }
  }
  return ok(undefined);
}

/**
 * Check every state and derived expression of a model.
 *
 * @param model - A model whose variables already passed the id and uniqueness checks.
 * @returns The total number of expression nodes in the model (leaves included; parameters add
 *   none), which feeds the work caps. Fails with `E_UNKNOWN_REF`, `E_PREV_NOT_STATE` or
 *   `E_LIMIT_EXCEEDED` (`literalMagnitude`, `astNodesPerExpr`, `astDepth`, `totalAstNodes`).
 */
export function checkExpressions(model: Model): Result<number> {
  const types = new Map<string, string>(model.variables.map((v) => [v.id, v.type]));
  let total = 0;

  for (const v of model.variables) {
    if (v.type === "parameter") continue;
    const tally: Tally = { nodes: 0, depth: 0 };
    const checked = checkNode(v.expr, v.id, `/variables/${v.id}/expr`, 1, types, tally);
    if (!checked.ok) return checked;

    if (tally.nodes > LIMITS.AST_NODES_PER_EXPR) {
      return err("E_LIMIT_EXCEEDED", {
        limit: "astNodesPerExpr",
        variable: v.id,
        value: tally.nodes,
        max: LIMITS.AST_NODES_PER_EXPR,
      });
    }
    if (tally.depth > LIMITS.AST_DEPTH) {
      return err("E_LIMIT_EXCEEDED", { limit: "astDepth", variable: v.id, value: tally.depth, max: LIMITS.AST_DEPTH });
    }
    total += tally.nodes;
  }

  if (total > LIMITS.TOTAL_AST_NODES) {
    return err("E_LIMIT_EXCEEDED", { limit: "totalAstNodes", value: total, max: LIMITS.TOTAL_AST_NODES });
  }
  return ok(total);
}
