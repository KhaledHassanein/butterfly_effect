/**
 * Model fingerprint: "sha256:" + 64-hex SHA-256 of RFC 8785 canonical JSON.
 *
 * Rules (F-3.1.10, MS §7.3):
 * - Variables and interventions are sorted by id before hashing.
 * - All fields including labels are included (a label change IS a version change).
 * - Defaults are not filled in; authored as-is.
 * - Object key order does not affect the fingerprint (canonical JSON sorts keys).
 */

import type { Model } from "./types.ts";
import { canonicalJson } from "./canonical-json.ts";
import { sha256Hex } from "./sha256.ts";

/**
 * Compute the model fingerprint.
 *
 * @param model - The model to hash (labels included, authored as-is).
 * @returns "sha256:" + 64 lowercase hex characters.
 */
export function computeFingerprint(model: Model): string {
  const modelForHash = sortForHash(model);
  const canonical = canonicalJson(modelForHash);
  const hex = sha256Hex(canonical);
  return "sha256:" + hex;
}

/**
 * Produce a copy of the model with variables and interventions sorted by id.
 * Does not modify the input.
 */
function sortForHash(model: Model): unknown {
  // Cast to mutable-ish for the sort; underlying arrays are readonly but structuredClone copies
  const copy = JSON.parse(JSON.stringify(model)) as {
    variables: Array<{ id: string }>;
    interventions: Array<{ id: string }>;
  };
  copy.variables.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  copy.interventions.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return copy;
}
