/**
 * Seeded, stateless random streams ("fmix32-chain-v1", ST section 1.3).
 *
 * Why: every Monte Carlo draw must be addressable by the key (seed, run, stream, tick), so results
 * do not depend on evaluation order, chunking or which other variables exist. There is no module
 * state: a draw is a pure function of its key. Not cryptographic. Knows nothing about models.
 *
 * Do not change a constant or the order of operations: that would change every seeded result and
 * needs a new RNG_VERSION.
 */

import { err, ok } from "./errors.ts";
import type { Result } from "./errors.ts";

/** Identifier recorded in every study result so a future generator change is detectable. */
export const RNG_VERSION = "fmix32-chain-v1";

/** 2^32 as a number; dividing a uint32 by it is exact. */
const TWO_POW_32 = 4294967296;
/** Golden-ratio constant mixed into the seed so that seed 0 does not start from key 0. */
const SEED_SALT = 0x9e3779b9;
const FNV_OFFSET_BASIS = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

/** Reused encoder: stateless, so sharing it does not make results order dependent. */
const UTF8 = new TextEncoder();

/**
 * Murmur3 32-bit finalizer, a bijection on uint32.
 * @param h any uint32 (integer in [0, 2^32-1]).
 * @returns the mixed uint32. Never throws; non-uint32 input is outside the contract.
 */
export function fmix32(h: number): number {
  let x = h | 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return x >>> 0;
}

/**
 * FNV-1a over the UTF-8 bytes of a text, used to turn a variable id into a stream id.
 * @param text any string.
 * @returns a uint32 hash. Never throws.
 */
export function fnv1a32(text: string): number {
  let h = FNV_OFFSET_BASIS;
  for (const byte of UTF8.encode(text)) {
    h ^= byte;
    h = Math.imul(h, FNV_PRIME) >>> 0;
  }
  return h >>> 0;
}

/**
 * Draw one uint32 for a key. Pure: the same key always gives the same value, in any call order.
 * @param seed study seed, uint32.
 * @param run run index, uint32.
 * @param stream stream id (see fnv1a32), uint32.
 * @param tick 0 for once-per-run draws, otherwise the tick number, uint32.
 * @returns a uint32. Arguments are not validated here (see validateSeed); hot path.
 */
export function drawU32(seed: number, run: number, stream: number, tick: number): number {
  let k = fmix32((seed ^ SEED_SALT) >>> 0);
  k = fmix32((k ^ run) >>> 0);
  k = fmix32((k ^ stream) >>> 0);
  return fmix32((k ^ tick) >>> 0);
}

/**
 * Map a uint32 to the unit interval [0, 1).
 * @param u32 a uint32.
 * @returns u32 / 2^32, exact in doubles, and never equal to 1.
 */
export function toUnit(u32: number): number {
  return u32 / TWO_POW_32;
}

/**
 * Check that a seed is an integer in [0, 2^32-1]. Floats are rejected, never truncated.
 * @param seed any value.
 * @returns ok(seed), or E_INVALID_SEED with the offending value in details.
 */
export function validateSeed(seed: unknown): Result<number> {
  if (
    typeof seed !== "number" ||
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed >= TWO_POW_32
  ) {
    return err("E_INVALID_SEED", { seed });
  }
  return ok(seed);
}
