/**
 * Schema validation tests.
 * Coverage: benchmark A validates; rejection for each load error code; edge cases.
 */

import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { validateModel, parseModel } from "../../src/core/schema.ts";

const fixturePath = resolve(__dirname, "fixtures", "benchmark-a.json");
const benchmarkA = JSON.parse(readFileSync(fixturePath, "utf-8"));

describe("schema validation", () => {
  it("benchmark A validates", () => {
    const result = validateModel(benchmarkA);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("expected ok, got " + JSON.stringify(result.error));

    expect(result.value.model.id).toBe("queue_benchmark");
    expect(result.value.model.horizon).toBe(3);
    expect(result.value.model.variables).toHaveLength(5);
    expect(result.value.parameterIds).toEqual(["capacity", "demand"]);
    expect(result.value.stateIds).toEqual(["backlog"]);
  });

  it("parseModel rejects JSON > 1 MB", () => {
    const huge = JSON.stringify(benchmarkA) + "x".repeat(1_100_000);
    const result = parseModel(huge);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected an error, got ok");
    expect(result.error.code).toBe("E_LIMIT_EXCEEDED");
    expect(result.error.details.limit).toBe("modelJsonBytes");
  });

  it("parseModel rejects invalid JSON", () => {
    const result = parseModel("{not json");
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected an error, got ok");
    expect(result.error.code).toBe("E_SCHEMA");
  });

  it("rejects wrong schemaVersion", () => {
    const model = { ...benchmarkA, schemaVersion: "2.0" };
    const result = validateModel(model);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected an error, got ok");
    expect(result.error.code).toBe("E_SCHEMA_VERSION");
  });

  it("rejects duplicate variable id", () => {
    const model = { ...benchmarkA, variables: [...benchmarkA.variables, benchmarkA.variables[0]] };
    const result = validateModel(model);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected an error, got ok");
    expect(result.error.code).toBe("E_DUPLICATE_ID");
  });

  it("rejects invalid id pattern", () => {
    const model = JSON.parse(JSON.stringify(benchmarkA));
    model.variables[0].id = "9invalid";
    const result = validateModel(model);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected an error, got ok");
    expect(result.error.code).toBe("E_INVALID_ID");
  });

  it("rejects unknown reference", () => {
    const model = JSON.parse(JSON.stringify(benchmarkA));
    model.variables[2].expr.args[1] = { op: "ref", id: "nonexistent" };
    const result = validateModel(model);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected an error, got ok");
    expect(result.error.code).toBe("E_UNKNOWN_REF");
  });

  it("rejects prev on non-state", () => {
    const model = JSON.parse(JSON.stringify(benchmarkA));
    model.variables[2].expr.args[1] = { op: "prev", id: "demand" };
    const result = validateModel(model);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected an error, got ok");
    expect(result.error.code).toBe("E_PREV_NOT_STATE");
  });

  it("rejects invalid bounds (min > max)", () => {
    const model = JSON.parse(JSON.stringify(benchmarkA));
    model.variables[0].bounds = { min: 10, max: 5 };
    const result = validateModel(model);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected an error, got ok");
    expect(result.error.code).toBe("E_INVALID_BOUNDS");
  });

  it("rejects uniform min >= max", () => {
    const model = JSON.parse(JSON.stringify(benchmarkA));
    model.variables[0].distribution = { kind: "uniform", min: 5, max: 5 };
    const result = validateModel(model);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected an error, got ok");
    expect(result.error.code).toBe("E_INVALID_DISTRIBUTION");
  });

  it("rejects triangular mode outside [min, max]", () => {
    const model = JSON.parse(JSON.stringify(benchmarkA));
    model.variables[0].distribution = { kind: "triangular", min: 5, mode: 15, max: 10 };
    const result = validateModel(model);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected an error, got ok");
    expect(result.error.code).toBe("E_INVALID_DISTRIBUTION");
  });

  it("rejects non-finite literal", () => {
    const model = JSON.parse(JSON.stringify(benchmarkA));
    model.variables[2].expr.args[0] = { op: "lit", value: NaN };
    const result = validateModel(model);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected an error, got ok");
    expect(result.error.code).toBe("E_NON_FINITE_INPUT");
  });

  it("rejects parameter nominal value outside bounds", () => {
    const model = JSON.parse(JSON.stringify(benchmarkA));
    model.variables[0].bounds = { min: 20 }; // capacity = 6 < 20
    const result = validateModel(model);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected an error, got ok");
    expect(result.error.code).toBe("E_PARAM_OUT_OF_BOUNDS");
  });

  it("rejects > 200 variables", () => {
    const model = JSON.parse(JSON.stringify(benchmarkA));
    for (let i = 0; i < 200; i++) {
      model.variables.push({
        id: `var_${i}`,
        type: "parameter",
        label: `Var ${i}`,
        unit: "",
        source: { kind: "assumption", "note": "" },
        distribution: { kind: "fixed", value: 1 },
      });
    }
    const result = validateModel(model);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected an error, got ok");
    expect(result.error.code).toBe("E_LIMIT_EXCEEDED");
    expect(result.error.details.limit).toBe("variables");
  });

  it("rejects horizon 0", () => {
    const model = { ...benchmarkA, horizon: 0 };
    const result = validateModel(model);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected an error, got ok");
    expect(result.error.code).toBe("E_SCHEMA");
  });

  it("rejects horizon 1001", () => {
    const model = { ...benchmarkA, horizon: 1001 };
    const result = validateModel(model);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected an error, got ok");
    expect(result.error.code).toBe("E_LIMIT_EXCEEDED");
  });

  it("rejects intervention targeting non-parameter", () => {
    const model = JSON.parse(JSON.stringify(benchmarkA));
    model.interventions[0].target = "backlog";
    const result = validateModel(model);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected an error, got ok");
    expect(result.error.code).toBe("E_INTERVENTION_TARGET");
  });

  it("rejects intervention value outside bounds", () => {
    const model = JSON.parse(JSON.stringify(benchmarkA));
    model.interventions[0].value = -5;
    const result = validateModel(model);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected an error, got ok");
    expect(result.error.code).toBe("E_INTERVENTION_OUT_OF_BOUNDS");
  });

  it("rejects invalid cost: 12.5", () => {
    const model = JSON.parse(JSON.stringify(benchmarkA));
    model.interventions[0].costCents = 12.5;
    const result = validateModel(model);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected an error, got ok");
    expect(result.error.code).toBe("E_INVALID_COST"); // MS AC5.5
  });

  it("rejects invalid cost: -1", () => {
    const model = JSON.parse(JSON.stringify(benchmarkA));
    model.interventions[0].costCents = -1;
    const result = validateModel(model);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected an error, got ok");
    expect(result.error.code).toBe("E_INVALID_COST"); // MS AC5.5
  });

  it("rejects start < 1", () => {
    const model = JSON.parse(JSON.stringify(benchmarkA));
    model.interventions[0].start = 0;
    const result = validateModel(model);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected an error, got ok");
    expect(result.error.code).toBe("E_INTERVENTION_WINDOW");
  });

  it("rejects start > horizon", () => {
    const model = JSON.parse(JSON.stringify(benchmarkA));
    model.interventions[0].start = 10;
    const result = validateModel(model);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected an error, got ok");
    expect(result.error.code).toBe("E_INTERVENTION_WINDOW");
  });

  it("rejects duration < 1", () => {
    const model = JSON.parse(JSON.stringify(benchmarkA));
    model.interventions[0].duration = 0;
    const result = validateModel(model);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected an error, got ok");
    expect(result.error.code).toBe("E_INTERVENTION_WINDOW");
  });

  it("accepts two interventions on same parameter with overlapping windows (rejected per selection, not at load)", () => {
    const model = JSON.parse(JSON.stringify(benchmarkA));
    model.interventions.push({
      id: "scale_to_8",
      label: "Raise capacity to 8",
      target: "capacity",
      value: 8,
      start: 2,
      duration: 2,
      costCents: 3000,
    });
    const result = validateModel(model);
    expect(result.ok).toBe(true); // F13: accepted at load, rejected per selection
  });

  it("produces W_UNUSED_VARIABLE for a variable not used in any expression or objective", () => {
    const model = JSON.parse(JSON.stringify(benchmarkA));
    model.variables.push({
      id: "unused",
      type: "parameter",
      label: "Unused",
      unit: "",
      source: { kind: "assumption", note: "" },
      distribution: { kind: "fixed", value: 1 },
    });
    const result = validateModel(model);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("expected ok, got " + JSON.stringify(result.error));
    const warnings = result.value.diagnostics.filter((d) => d.code === "W_UNUSED_VARIABLE");
    expect(warnings).toHaveLength(1);
    expect(warnings[0].variable).toBe("unused");
  });
});
