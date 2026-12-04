/**
 * Regression tests for the independent audit of checkpoints 1 and 2
 * (docs/ENGINE_COMPLETION_AUDIT.md, findings A1 and A3): no silent acceptance of malformed run
 * options, and no "ok" study result that carries non-finite statistics.
 */

import { describe, it, expect } from "vitest";
import { validateModel, simulate, runMonteCarlo } from "../../src/core/index.ts";
import type { SimulateOptions } from "../../src/core/index.ts";
import { fixture, unwrap, unwrapError, validFixture } from "./helpers.ts";

describe("simulate rejects malformed options instead of ignoring them (A3)", () => {
  const model = validFixture("bm-a");

  it("selection: null is an error, not the baseline", () => {
    const error = unwrapError(simulate(model, { selection: null } as unknown as SimulateOptions));
    expect(error.code).toBe("E_SCHEMA");
  });

  it("parameterValues given as a Map is an error", () => {
    const options = { parameterValues: new Map([["demand", 1]]) } as unknown as SimulateOptions;
    const error = unwrapError(simulate(model, options));
    expect(error.code).toBe("E_SCHEMA");
    expect(error.details.reason).toBe("notAPlainObject");
  });

  it("a parameter value beyond the literal magnitude limit is refused", () => {
    const error = unwrapError(simulate(model, { parameterValues: { demand: 1e300 } }));
    expect(error.code).toBe("E_LIMIT_EXCEEDED");
    expect(error.details.limit).toBe("literalMagnitude");
  });

  it("a plain record and a prototype-free record are both accepted", () => {
    const bare = Object.assign(Object.create(null) as Record<string, number>, { demand: 9 });
    expect(unwrap(simulate(model, { parameterValues: { demand: 9 } })).scenario.parameterValues.demand).toBe(9);
    expect(unwrap(simulate(model, { parameterValues: bare })).scenario.parameterValues.demand).toBe(9);
  });
});

describe("a study never returns ok with non-finite statistics (A1)", () => {
  it("fails with E_NON_FINITE when the mean overflows although every run is finite", () => {
    const raw = fixture("bm-a");
    raw.variables.push({
      id: "huge",
      type: "derived",
      label: "Huge",
      unit: "u",
      source: { kind: "assumption", note: "Synthetic fixture" },
      expr: {
        op: "mul",
        args: [...Array.from({ length: 20 }, () => ({ op: "lit", value: 1e15 })), { op: "lit", value: 1.7e8 }],
      },
    });
    const model = unwrap(validateModel(raw));
    const error = unwrapError(
      runMonteCarlo(model, { seed: 1, runs: 100, metrics: [{ variable: "huge", aggregate: "max" }] }),
    );
    expect(error.code).toBe("E_NON_FINITE");
    expect(error.details).toMatchObject({ reason: "statisticOverflow", scenario: "baseline", variable: "huge" });
  });
});
