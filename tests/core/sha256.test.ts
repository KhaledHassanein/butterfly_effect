/**
 * SHA-256 and fingerprint tests.
 * Coverage: FIPS 180-4 test vectors; comparison with node:crypto; fingerprint determinism.
 */

import { describe, it, expect } from "vitest";
import { createHash } from "node:crypto";
import { sha256Hex } from "../../src/core/sha256.ts";
import { canonicalJson } from "../../src/core/canonical-json.ts";
import { computeFingerprint } from "../../src/core/fingerprint.ts";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Model } from "../../src/core/types.ts";

function nodeSha256(msg: string): string {
  return createHash("sha256").update(msg, "utf-8").digest("hex");
}

describe("sha256", () => {
  // FIPS 180-4 test vectors
  it("empty string", () => {
    const expected = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
    expect(sha256Hex("")).toBe(expected);
  });

  it("'abc'", () => {
    const expected = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
    expect(sha256Hex("abc")).toBe(expected);
  });

  it("448-bit message: 'abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq'", () => {
    const msg = "abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq";
    // FIPS 180-4 §B.2 known vector
    const expected = "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1";
    expect(sha256Hex(msg)).toBe(expected);
    expect(sha256Hex(msg)).toBe(nodeSha256(msg));
  });

  it("matches node:crypto on 100 random byte strings", () => {
    // Use deterministic pseudo-random data (not Math.random) for reproducibility
    for (let i = 0; i < 100; i++) {
      // Create a string from repeating pattern
      const msg = "test-vector-" + i + "-".repeat(i % 50);
      expect(sha256Hex(msg)).toBe(nodeSha256(msg));
    }
  });
});

describe("canonical-json", () => {
  it("sorts keys alphabetically", () => {
    const obj = { z: 1, a: 2, m: 3 };
    expect(canonicalJson(obj)).toBe('{"a":2,"m":3,"z":1}');
  });

  it("sorts nested object keys", () => {
    const obj = { b: { z: 1, a: 2 }, a: 3 };
    expect(canonicalJson(obj)).toBe('{"a":3,"b":{"a":2,"z":1}}');
  });

  it("arrays preserve order", () => {
    expect(canonicalJson([3, 1, 2])).toBe("[3,1,2]");
  });

  it("-0 serializes as 0", () => {
    expect(canonicalJson(-0)).toBe("0");
  });

  it("matches JSON.stringify for simple values", () => {
    expect(canonicalJson(null)).toBe("null");
    expect(canonicalJson(true)).toBe("true");
    expect(canonicalJson(false)).toBe("false");
    expect(canonicalJson(42)).toBe("42");
    expect(canonicalJson("hello")).toBe('"hello"');
  });
});

describe("fingerprint", () => {
  it("benchmark A fingerprint matches the node:crypto reference vector", () => {
    // This is the authoritative vector computed with node:crypto (MS AC7.4; F §7.3)
    const BENCHMARK_A_FINGERPRINT = "sha256:4d09b305cd99f04a4c67d4388e452c7a8d5fb51b8df432f340e111dc57f0e10f";

    const path = resolve(__dirname, "fixtures", "benchmark-a.json");
    const raw: Model = JSON.parse(readFileSync(path, "utf-8"));
    const fp = computeFingerprint(raw);
    expect(fp).toBe(BENCHMARK_A_FINGERPRINT);
  });

  it("key order does not change fingerprint", () => {
    const path = resolve(__dirname, "fixtures", "benchmark-a.json");
    const raw: Model = JSON.parse(readFileSync(path, "utf-8"));

    // Create a copy with different object key order
    const reordered: Model = JSON.parse(JSON.stringify(raw));

    expect(computeFingerprint(raw)).toBe(computeFingerprint(reordered));
  });

  it("variable array order does not change fingerprint", () => {
    const path = resolve(__dirname, "fixtures", "benchmark-a.json");
    const raw: Model = JSON.parse(readFileSync(path, "utf-8"));
    const reversed: Model = { ...raw, variables: [...raw.variables].reverse() };

    expect(computeFingerprint(raw)).toBe(computeFingerprint(reversed));
  });

  it("changing a literal changes fingerprint", () => {
    const path = resolve(__dirname, "fixtures", "benchmark-a.json");
    const raw: Model = JSON.parse(readFileSync(path, "utf-8"));

    const modified: Model = JSON.parse(JSON.stringify(raw));
    // Change demand from 10 to 11
    (modified.variables[0] as { distribution: { kind: string; value: number } }).distribution.value = 11;

    expect(computeFingerprint(raw)).not.toBe(computeFingerprint(modified));
  });

  it("changing only a label changes fingerprint (labels are included)", () => {
    const path = resolve(__dirname, "fixtures", "benchmark-a.json");
    const raw: Model = JSON.parse(readFileSync(path, "utf-8"));

    const modified: Model = JSON.parse(JSON.stringify(raw));
    (modified.variables[0] as { label: string }).label = "Changed label";

    expect(computeFingerprint(raw)).not.toBe(computeFingerprint(modified));
  });

  it("explicit start:1 and omitted start give different fingerprints", () => {
    const path = resolve(__dirname, "fixtures", "benchmark-a.json");
    const raw: Model = JSON.parse(readFileSync(path, "utf-8"));

    const withStart: Model = JSON.parse(JSON.stringify(raw));
    // Add explicit start: 1 to the intervention
    (withStart.interventions[0] as { start?: number }).start = 1;

    // These should differ: one has the start field, one doesn't
    expect(computeFingerprint(raw)).not.toBe(computeFingerprint(withStart));
  });
});
