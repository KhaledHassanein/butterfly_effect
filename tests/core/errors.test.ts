/**
 * Tests for the error registry.
 * Verifies: every E_* and W_* code is in ERROR_CODES; phases and severities are consistent.
 */

import { describe, it, expect } from "vitest";
import { ERROR_CODES } from "../../src/core/errors.ts";

describe("error registry", () => {
  it("contains all E_* codes with phase and severity=error", () => {
    const errorCodes = Object.entries(ERROR_CODES).filter(([, v]) => v.severity === "error");
    expect(errorCodes.length).toBeGreaterThan(0);
    for (const [code, meta] of errorCodes) {
      expect(code).toMatch(/^E_/);
      expect(["load", "scenario", "run", "study"]).toContain(meta.phase);
    }
  });

  it("contains all W_* codes with severity=warning", () => {
    const warnCodes = Object.entries(ERROR_CODES).filter(([, v]) => v.severity === "warning");
    expect(warnCodes.length).toBeGreaterThan(0);
    for (const [code, meta] of warnCodes) {
      expect(code).toMatch(/^W_/);
      expect(["load", "scenario", "run", "study"]).toContain(meta.phase);
    }
  });

  it("includes expected codes", () => {
    expect(ERROR_CODES["E_SCHEMA"]).toBeDefined();
    expect(ERROR_CODES["E_CYCLE"]).toBeDefined();
    expect(ERROR_CODES["E_NO_VALID_RUNS"]).toBeDefined();
    expect(ERROR_CODES["E_INTERVENTION_CONFLICT"]).toBeDefined();
    expect(ERROR_CODES["E_OBJECTIVE_SCALE"]).toBeDefined();
    expect(ERROR_CODES["W_BOUND_VIOLATION"]).toBeDefined();
    expect(ERROR_CODES["W_UNUSED_VARIABLE"]).toBeDefined();
  });

  it("every code key matches its prefix", () => {
    for (const [code, meta] of Object.entries(ERROR_CODES)) {
      if (code.startsWith("E_")) {
        expect(meta.severity).toBe("error");
      } else if (code.startsWith("W_")) {
        expect(meta.severity).toBe("warning");
      }
    }
  });
});
