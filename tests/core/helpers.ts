/**
 * Shared test helpers for the core suites.
 *
 * Why: a test that writes `if (!result.ok) return;` passes silently when the call fails, which is
 * a false positive. These helpers make the unexpected branch throw, so it cannot be missed.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { CoreError, Result } from "../../src/core/errors.ts";
import { validateModel } from "../../src/core/schema.ts";
import type { ValidatedModel } from "../../src/core/schema.ts";

/** Return the value of a successful result; throw (failing the test) on an error. */
export function unwrap<T>(result: Result<T>): T {
  if (!result.ok) throw new Error("expected ok, got " + JSON.stringify(result.error));
  return result.value;
}

/** Return the error of a failed result; throw (failing the test) when it succeeded. */
export function unwrapError<T>(result: Result<T>): CoreError {
  if (result.ok) throw new Error("expected an error, got ok");
  return result.error;
}

/** Load a benchmark fixture as a fresh, mutable JSON object (each call re-reads the file). */
export function fixture(name: string): Record<string, any> {
  return JSON.parse(readFileSync(resolve(__dirname, "fixtures", name + ".json"), "utf-8"));
}

/** Load and validate a benchmark fixture. */
export function validFixture(name: string): ValidatedModel {
  return unwrap(validateModel(fixture(name)));
}

/** Float identity tolerance of F32: |a − b| ≤ 1e-9 × max(1, Σ|inputs|). */
export function nearlyEqual(a: number, b: number, scale = 1): boolean {
  return Math.abs(a - b) <= 1e-9 * Math.max(1, scale);
}

/** Build an expression nested `depth` levels deep: add(add(...(1, 1)..., 1), 1). */
export function nestedAdd(depth: number): unknown {
  let node: unknown = { op: "lit", value: 1 };
  for (let i = 1; i < depth; i++) node = { op: "add", args: [node, { op: "lit", value: 1 }] };
  return node;
}
