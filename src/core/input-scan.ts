/**
 * First line of defence for untrusted model input.
 *
 * What: walks an arbitrary value with an explicit stack (no recursion) and refuses anything that
 * later, recursive steps could not survive or represent: nesting deeper than the limit, too many
 * values, non-finite numbers, strings that are not valid Unicode, and things that are not JSON
 * (functions, symbols, class instances).
 *
 * Why: the structural schema and the expression checks are recursive. A file nested a few
 * thousand levels deep is only a few kilobytes, yet it used to overflow the stack and make
 * `validateModel` throw instead of returning an error (integration audit D1, D2). Scanning first
 * means everything after this step works on input of bounded depth.
 */

import type { Result } from "./errors.ts";
import { err, ok } from "./errors.ts";
import { LIMITS } from "./limits.ts";
import { loneSurrogateIndex } from "./text.ts";

/** One pending value on the explicit stack, linked to its parent so a path can be rebuilt. */
interface Frame {
  readonly value: unknown;
  readonly depth: number;
  readonly key: string;
  readonly parent: Frame | null;
}

/** Rebuild the JSON-pointer-like path of a frame, e.g. "/variables/3/expr/args/1". */
function pathOf(frame: Frame): string {
  const parts: string[] = [];
  for (let f: Frame | null = frame; f !== null && f.parent !== null; f = f.parent) parts.push(f.key);
  return "/" + parts.reverse().join("/");
}

/** True when the path points inside a variable's expression, so depth is an AST-depth problem. */
function isInsideExpression(path: string): boolean {
  return /^\/variables\/[^/]+\/expr(\/|$)/.test(path);
}

/**
 * Check that a value is bounded, finite, well-formed JSON data.
 *
 * @param input - Anything: the output of `JSON.parse`, or an object built in code.
 * @returns `ok` when later steps may safely recurse over the value. Failures:
 *   `E_LIMIT_EXCEEDED` with `limit: "astDepth"` (too deep inside an expression),
 *   `"inputNesting"` (too deep elsewhere) or `"inputValues"` (too many values);
 *   `E_NON_FINITE_INPUT` for NaN or an infinity; `E_SCHEMA` with `reason: "loneSurrogate"` or
 *   `"notJson"`. Every failure carries the `path` of the offending value. Never throws.
 */
export function scanInput(input: unknown): Result<void> {
  const stack: Frame[] = [{ value: input, depth: 1, key: "", parent: null }];
  let seen = 0;

  while (stack.length > 0) {
    const frame = stack.pop()!;
    const value = frame.value;

    seen++;
    if (seen > LIMITS.INPUT_VALUES) {
      return err("E_LIMIT_EXCEEDED", { limit: "inputValues", value: seen, max: LIMITS.INPUT_VALUES });
    }

    if (value === null || typeof value === "boolean") continue;

    if (typeof value === "number") {
      if (!Number.isFinite(value)) return err("E_NON_FINITE_INPUT", { path: pathOf(frame) });
      continue;
    }

    if (typeof value === "string") {
      if (loneSurrogateIndex(value) !== -1) {
        return err("E_SCHEMA", { path: pathOf(frame), reason: "loneSurrogate" });
      }
      continue;
    }

    if (typeof value !== "object") {
      // undefined at the top level, a function, a symbol or a bigint: not JSON data.
      return err("E_SCHEMA", { path: pathOf(frame), reason: "notJson" });
    }

    if (frame.depth > LIMITS.INPUT_NESTING) {
      const path = pathOf(frame);
      return isInsideExpression(path)
        ? err("E_LIMIT_EXCEEDED", { limit: "astDepth", path, max: LIMITS.AST_DEPTH })
        : err("E_LIMIT_EXCEEDED", { limit: "inputNesting", path, max: LIMITS.INPUT_NESTING });
    }

    if (Array.isArray(value)) {
      for (let i = value.length - 1; i >= 0; i--) {
        stack.push({ value: value[i], depth: frame.depth + 1, key: String(i), parent: frame });
      }
      continue;
    }

    const proto: unknown = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      // A Date, Map, class instance and so on: its content is not plain data.
      return err("E_SCHEMA", { path: pathOf(frame), reason: "notJson" });
    }

    for (const key of Object.keys(value)) {
      const child = (value as Record<string, unknown>)[key];
      // A property set to undefined is treated as absent, exactly as JSON.stringify treats it.
      if (child === undefined) continue;
      const childFrame: Frame = { value: child, depth: frame.depth + 1, key, parent: frame };
      if (loneSurrogateIndex(key) !== -1) {
        return err("E_SCHEMA", { path: pathOf(childFrame), reason: "loneSurrogate" });
      }
      stack.push(childFrame);
    }
  }

  return ok(undefined);
}
