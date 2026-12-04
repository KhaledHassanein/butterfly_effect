/**
 * Model loading: turns untrusted JSON into a `ValidatedModel`, or a coded error.
 *
 * Pipeline, each step protecting the next:
 *   1. size in UTF-8 bytes (`parseModel` only), before any parsing;
 *   2. `scanInput`: bounded nesting, finite numbers, valid Unicode, plain JSON data;
 *   3. `parseStructure`: strict shape (unknown keys refused);
 *   4. `checkSemantics`: the value rules of MS §5.2, evaluation order, stream ids;
 *   5. a frozen private copy and its fingerprint.
 *
 * Contract (design §7): these functions return a `Result` and never throw, whatever the input.
 */

import type { Model } from "./types.ts";
import type { Result, Diagnostic } from "./errors.ts";
import { err, ok } from "./errors.ts";
import { LIMITS } from "./limits.ts";
import { codeUnitCompare, utf8ByteLength } from "./text.ts";
import { scanInput } from "./input-scan.ts";
import { parseStructure } from "./structure.ts";
import { checkSemantics } from "./semantic.ts";
import { computeFingerprint } from "./fingerprint.ts";

/** Opaque, deep-frozen result of validateModel. Every other core call takes this, not raw JSON. */
export interface ValidatedModel {
  /** Private defensive copy of the model; the caller's object is never mutated or retained. */
  readonly model: Readonly<Model>;
  /** "sha256:" followed by 64 hex characters (F10). */
  readonly fingerprint: string;
  /** Evaluation order of all variables (Kahn, smallest id first; F5). */
  readonly order: readonly string[];
  readonly parameterIds: readonly string[];
  readonly stateIds: readonly string[];
  readonly interventionIds: readonly string[];
  /** Random-stream id of each parameter (`fnv1a32` of its id). */
  readonly streamIds: Readonly<Record<string, number>>;
  /** Expression nodes in the whole model; feeds the work caps (F29). */
  readonly totalAstNodes: number;
  /** Load-time warnings, for example `W_UNUSED_VARIABLE`. */
  readonly diagnostics: readonly Diagnostic[];
  readonly __brand: "ValidatedModel";
}

/**
 * Parse and validate model JSON text.
 *
 * @param jsonText - The file content. Anything that is not a string is refused.
 * @returns A `ValidatedModel`, or: `E_LIMIT_EXCEEDED` with `limit: "modelJsonBytes"` when the text
 *   is larger than 1,000,000 UTF-8 bytes (checked before parsing) or `"inputNesting"` when the
 *   parser itself runs out of stack; `E_SCHEMA` with `reason: "invalidJson"` for malformed JSON;
 *   otherwise whatever `validateModel` returns. Never throws.
 */
export function parseModel(jsonText: string): Result<ValidatedModel> {
  if (typeof jsonText !== "string") return err("E_SCHEMA", { path: "/", reason: "notText" });

  // Every character is at least one byte, so a long string is over the limit without counting.
  const bytes = jsonText.length > LIMITS.MODEL_JSON_BYTES ? jsonText.length : utf8ByteLength(jsonText);
  if (bytes > LIMITS.MODEL_JSON_BYTES) {
    return err("E_LIMIT_EXCEEDED", { limit: "modelJsonBytes", value: bytes, max: LIMITS.MODEL_JSON_BYTES });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch (e: unknown) {
    // A deeply nested file can exhaust the parser's own stack; that is a size problem, not syntax.
    if (e instanceof RangeError) {
      return err("E_LIMIT_EXCEEDED", { limit: "inputNesting", path: "/", max: LIMITS.INPUT_NESTING });
    }
    return err("E_SCHEMA", { path: "/", reason: "invalidJson" });
  }
  return validateModel(parsed);
}

/**
 * Validate a model's structure and meaning.
 *
 * @param input - Arbitrary input (from `JSON.parse`, or an object built in code). Not mutated.
 * @returns A deep-frozen `ValidatedModel` with fingerprint, evaluation order and load warnings,
 *   or the first applicable load error (see `scanInput`, `parseStructure`, `checkSemantics`).
 *   Never throws.
 */
export function validateModel(input: unknown): Result<ValidatedModel> {
  const scanned = scanInput(input);
  if (!scanned.ok) return scanned;

  const structured = parseStructure(input);
  if (!structured.ok) return structured;

  const semantic = checkSemantics(structured.value);
  if (!semantic.ok) return semantic;
  const facts = semantic.value;

  // JSON round trip: a private copy that also drops properties explicitly set to undefined, so
  // the stored model is exactly what the fingerprint hashes.
  const model = deepFreeze(JSON.parse(JSON.stringify(facts.model)) as Model);
  const idsOf = (type: string): string[] =>
    model.variables.filter((v) => v.type === type).map((v) => v.id).sort(codeUnitCompare);

  return ok(
    Object.freeze({
      model,
      fingerprint: computeFingerprint(model),
      order: Object.freeze(facts.order.slice()),
      parameterIds: Object.freeze(idsOf("parameter")),
      stateIds: Object.freeze(idsOf("state")),
      interventionIds: Object.freeze(model.interventions.map((i) => i.id).sort(codeUnitCompare)),
      streamIds: Object.freeze({ ...facts.streamIds }),
      totalAstNodes: facts.totalAstNodes,
      diagnostics: Object.freeze(facts.diagnostics.slice()),
      __brand: "ValidatedModel" as const,
    }),
  );
}

/** Freeze an object and everything it contains, so a validated model cannot drift after checks. */
function deepFreeze<T>(value: T): T {
  if (value === null || typeof value !== "object") return value;
  Object.freeze(value);
  for (const child of Object.values(value)) deepFreeze(child);
  return value;
}
