/**
 * Regression tests for the input-edge defects found by the independent audits:
 * docs/product/ENGINE_INTEGRATION_AUDIT.md (D1 to D13), docs/product/QA_BROWSER_REPORT.md (D-01)
 * and docs/release/RELEASE_SECURITY_PRIVACY_CHECKLIST.md (F2, F3, F4, F6).
 *
 * Every test asserts the exact error code; none can pass by returning early.
 */

import { describe, it, expect } from "vitest";
import { parseModel, validateModel } from "../../src/core/schema.ts";
import { simulate } from "../../src/core/simulate.ts";
import { compareScenarios } from "../../src/core/compare.ts";
import { canonicalJson } from "../../src/core/canonical-json.ts";
import { LIMITS } from "../../src/core/limits.ts";
import { fixture, nestedAdd, unwrap, unwrapError, validFixture } from "./helpers.ts";

/** A minimal derived variable with the given id and expression. */
function derived(id: string, expr: unknown): Record<string, unknown> {
  return { id, type: "derived", label: id, unit: "", source: { kind: "assumption", note: "" }, expr };
}

describe("D1: deeply nested input returns an error instead of throwing", () => {
  for (const depth of [33, 500, 1000, 5000, 50_000]) {
    it(`expression nested ${depth} levels -> E_LIMIT_EXCEEDED astDepth`, () => {
      const model = fixture("benchmark-a");
      model.variables[2].expr = nestedAdd(depth);
      const error = unwrapError(validateModel(model));
      expect(error.code).toBe("E_LIMIT_EXCEEDED");
      expect(error.details.limit).toBe("astDepth");
    });
  }

  it("depth 32 is still accepted", () => {
    const model = fixture("benchmark-a");
    model.variables[2].expr = nestedAdd(32);
    expect(validateModel(model).ok).toBe(true);
  });

  it("deep nesting outside an expression -> inputNesting", () => {
    let deep: unknown = "x";
    for (let i = 0; i < 2000; i++) deep = [deep];
    const model = fixture("benchmark-a");
    model.constraints = deep;
    const error = unwrapError(validateModel(model));
    expect(error.code).toBe("E_LIMIT_EXCEEDED");
    expect(error.details.limit).toBe("inputNesting");
  });

  it("JSON text nested far beyond the parser's stack is refused with a code (F4)", () => {
    const text = "[".repeat(400_000) + "]".repeat(400_000);
    const error = unwrapError(parseModel(text));
    expect(error.code).toBe("E_LIMIT_EXCEEDED");
  });

  it("a self-referencing object does not hang or throw", () => {
    const model = fixture("benchmark-a");
    model.variables[0].source.loop = model;
    expect(unwrapError(validateModel(model)).code).toBe("E_LIMIT_EXCEEDED");
  });
});

describe("D2: lone surrogates are rejected with E_SCHEMA wherever they sit", () => {
  for (const [name, text] of [
    ["in the middle", "a\ud800b"],
    ["lone low surrogate", "\udc00"],
    ["lone high surrogate at the end", "tail\ud800"],
  ] as const) {
    it(`${name}`, () => {
      const model = fixture("benchmark-a");
      model.variables[0].label = text;
      const error = unwrapError(validateModel(model));
      expect(error.code).toBe("E_SCHEMA");
      expect(error.details.reason).toBe("loneSurrogate");
      expect(error.details.path).toBe("/variables/0/label");
    });
  }

  it("a valid surrogate pair is accepted", () => {
    const model = fixture("benchmark-a");
    model.variables[0].label = "pumpkin 🎃";
    expect(validateModel(model).ok).toBe(true);
  });

  it("canonicalJson itself refuses a trailing lone high surrogate", () => {
    expect(() => canonicalJson("x\ud800")).toThrow(TypeError);
  });
});

describe("D3: parameterValues are validated", () => {
  const vm = validFixture("benchmark-a");
  it("out-of-bounds value -> E_PARAM_OUT_OF_BOUNDS", () => {
    expect(unwrapError(simulate(vm, { parameterValues: { capacity: -5 } })).code).toBe("E_PARAM_OUT_OF_BOUNDS");
  });
  it("NaN -> E_NON_FINITE_INPUT", () => {
    expect(unwrapError(simulate(vm, { parameterValues: { capacity: NaN } })).code).toBe("E_NON_FINITE_INPUT");
  });
  it("a non-number value -> E_NON_FINITE_INPUT", () => {
    const values = { capacity: "6" } as unknown as Record<string, number>;
    expect(unwrapError(simulate(vm, { parameterValues: values })).code).toBe("E_NON_FINITE_INPUT");
  });
  it("unknown key and non-parameter key -> E_UNKNOWN_REF", () => {
    expect(unwrapError(simulate(vm, { parameterValues: { ghost: 1 } })).code).toBe("E_UNKNOWN_REF");
    expect(unwrapError(simulate(vm, { parameterValues: { backlog: 1 } })).code).toBe("E_UNKNOWN_REF");
  });
  it("not an object -> E_SCHEMA", () => {
    const values = [1, 2] as unknown as Record<string, number>;
    expect(unwrapError(simulate(vm, { parameterValues: values })).code).toBe("E_SCHEMA");
  });
  it("a valid override is used and recorded (A2: capacity 10 -> backlog 0, 0, 0)", () => {
    const result = unwrap(simulate(vm, { parameterValues: { capacity: 10 } }));
    expect(result.series.backlog).toEqual([0, 0, 0]);
    expect(result.scenario.parameterValues).toEqual({ demand: 10, capacity: 10 });
  });
});

describe("D4: objectives and constraints must name real variables", () => {
  it("objective on an unknown variable -> E_UNKNOWN_REF", () => {
    const model = fixture("benchmark-a");
    model.objectives[0].variable = "ghost";
    const error = unwrapError(validateModel(model));
    expect(error.code).toBe("E_UNKNOWN_REF");
    expect(error.details.ref).toBe("ghost");
  });
  it("metricBound on an unknown variable -> E_UNKNOWN_REF", () => {
    const model = fixture("benchmark-a");
    model.constraints.push({ kind: "metricBound", variable: "ghost", aggregate: "max", max: 5 });
    expect(unwrapError(validateModel(model)).code).toBe("E_UNKNOWN_REF");
  });
  it("duplicate objective ids -> E_DUPLICATE_ID", () => {
    const model = fixture("benchmark-a");
    model.objectives.push({ ...model.objectives[0] });
    expect(unwrapError(validateModel(model)).code).toBe("E_DUPLICATE_ID");
  });
  it("metricBound with min above max -> E_INVALID_BOUNDS", () => {
    const model = fixture("benchmark-a");
    model.constraints.push({ kind: "metricBound", variable: "backlog", aggregate: "max", min: 5, max: 1 });
    expect(unwrapError(validateModel(model)).code).toBe("E_INVALID_BOUNDS");
  });
  it("a fractional budget -> E_INVALID_BUDGET", () => {
    const model = fixture("benchmark-a");
    model.constraints[0].maxCents = 99.5;
    expect(unwrapError(validateModel(model)).code).toBe("E_INVALID_BUDGET");
  });
});

describe("D5: unknown keys are refused, never silently dropped", () => {
  const cases: readonly (readonly [string, (m: Record<string, any>) => void, string])[] = [
    ["top level", (m) => (m.extra = 1), "/"],
    ["variable", (m) => (m.variables[0].colour = "red"), "/variables/0"],
    ["misspelt intervention field `duraton`", (m) => (m.interventions[0].duraton = 1), "/interventions/0"],
    ["expression node", (m) => (m.variables[2].expr.args[1].note = "x"), "/variables/2/expr/args/1"],
    ["a `resample` field (not in the P0 schema)", (m) => (m.variables[0].distribution.resample = "tick"), "/variables/0/distribution"],
  ];
  for (const [name, mutate, path] of cases) {
    it(name, () => {
      const model = fixture("benchmark-a");
      mutate(model);
      const error = unwrapError(validateModel(model));
      expect(error.code).toBe("E_SCHEMA");
      expect(error.details.reason).toBe("unrecognized_keys");
      expect(error.details.path).toBe(path);
    });
  }

  it("a `__proto__` key in JSON text is refused and pollutes nothing (checklist I2)", () => {
    const text = JSON.stringify(fixture("benchmark-a")).replace('{"schemaVersion"', '{"__proto__":{"polluted":1},"schemaVersion"');
    expect(unwrapError(parseModel(text)).code).toBe("E_SCHEMA");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("D6: W_BOUND_VIOLATION is reported once per variable with the total count", () => {
  it("s = 1..5 with max 2 violates on ticks 3, 4, 5", () => {
    const model = fixture("benchmark-a");
    model.horizon = 5;
    model.variables.push({
      id: "s",
      type: "state",
      label: "s",
      unit: "",
      source: { kind: "assumption", note: "" },
      bounds: { max: 2 },
      initial: 0,
      expr: { op: "add", args: [{ op: "prev", id: "s" }, { op: "lit", value: 1 }] },
    });
    const result = unwrap(simulate(unwrap(validateModel(model))));
    expect(result.series.s).toEqual([1, 2, 3, 4, 5]); // never clamped (F7)
    const warnings = result.diagnostics.filter((d) => d.code === "W_BOUND_VIOLATION" && d.variable === "s");
    expect(warnings).toHaveLength(1);
    expect(warnings[0].tick).toBe(3);
    expect(warnings[0].details).toEqual({ value: 3, bound: 2, count: 3 });
    // Benchmark A1's backlog never goes below its minimum, so `s` is the only violator.
    expect(result.totalBoundViolations).toBe(3);
    expect(result.boundsViolated).toBe(true);
  });

  it("a run inside its bounds reports none", () => {
    const result = unwrap(simulate(validFixture("benchmark-a")));
    expect(result.boundsViolated).toBe(false);
    expect(result.totalBoundViolations).toBe(0);
  });
});

describe("D7 and D8: specific codes, and no prose in error details", () => {
  it("literal above 1e15 -> E_LIMIT_EXCEEDED literalMagnitude", () => {
    const model = fixture("benchmark-a");
    model.variables[2].expr.args[1] = { op: "lit", value: 1e16 };
    const error = unwrapError(validateModel(model));
    expect(error.code).toBe("E_LIMIT_EXCEEDED");
    expect(error.details.limit).toBe("literalMagnitude");
  });
  it("cost of 2^53 -> E_INVALID_COST", () => {
    const model = fixture("benchmark-a");
    model.interventions[0].costCents = 2 ** 53;
    expect(unwrapError(validateModel(model)).code).toBe("E_INVALID_COST");
  });
  it("fractional start -> E_INTERVENTION_WINDOW", () => {
    const model = fixture("benchmark-a");
    model.interventions[0].start = 1.5;
    expect(unwrapError(validateModel(model)).code).toBe("E_INTERVENTION_WINDOW");
  });
  it("E_SCHEMA_VERSION carries the version found", () => {
    const model = fixture("benchmark-a");
    model.schemaVersion = "2.0";
    expect(unwrapError(validateModel(model))).toEqual({ code: "E_SCHEMA_VERSION", details: { found: "2.0" } });
  });
  it("structural and JSON errors carry a reason key and no message", () => {
    const wrongType = fixture("benchmark-a");
    wrongType.horizon = "three";
    const structural = unwrapError(validateModel(wrongType));
    expect(structural.code).toBe("E_SCHEMA");
    expect(structural.details).toEqual({ path: "/horizon", reason: "invalid_type", expected: "number" });

    const syntax = unwrapError(parseModel("{ not json"));
    expect(syntax).toEqual({ code: "E_SCHEMA", details: { path: "/", reason: "invalidJson" } });
  });
  it("E_UNKNOWN_REF names the node at fault (D13)", () => {
    const model = fixture("benchmark-a");
    model.variables[2].expr.args[1] = { op: "ref", id: "ghost" };
    expect(unwrapError(validateModel(model)).details).toEqual({
      variable: "load",
      ref: "ghost",
      path: "/variables/load/expr/args/1",
    });
  });
});

describe("D9: the 1 MB limit counts UTF-8 bytes", () => {
  it("600,000 two-byte characters (1.2 MB) are refused before parsing", () => {
    const error = unwrapError(parseModel('"' + "é".repeat(600_000) + '"'));
    expect(error.code).toBe("E_LIMIT_EXCEEDED");
    expect(error.details.limit).toBe("modelJsonBytes");
    expect(error.details.value).toBe(1_200_002);
  });
  it("exactly the limit in ASCII is parsed (and then fails the schema, not the size)", () => {
    const text = '"' + "a".repeat(LIMITS.MODEL_JSON_BYTES - 2) + '"';
    expect(unwrapError(parseModel(text)).code).toBe("E_SCHEMA");
  });
  it("non-string input is refused, not thrown on", () => {
    expect(unwrapError(parseModel(undefined as unknown as string)).code).toBe("E_SCHEMA");
  });
});

describe("D11: malformed selections", () => {
  const vm = validFixture("benchmark-a");
  it("a string instead of an array -> E_SCHEMA", () => {
    const selection = "scale_to_10" as unknown as string[];
    expect(unwrapError(simulate(vm, { selection })).code).toBe("E_SCHEMA");
    expect(unwrapError(compareScenarios(vm, selection)).code).toBe("E_SCHEMA");
  });
  it("a non-string element -> E_SCHEMA with its position", () => {
    const selection = ["scale_to_10", 7] as unknown as string[];
    expect(unwrapError(simulate(vm, { selection })).details.path).toBe("/selection/1");
  });
  it("a duplicated id counts once and is not a conflict with itself", () => {
    const result = unwrap(simulate(vm, { selection: ["scale_to_10", "scale_to_10"] }));
    expect(result.scenario.selection).toEqual(["scale_to_10"]);
    expect(result.series.backlog).toEqual([0, 0, 0]);
  });
  it("an absurdly long selection is refused", () => {
    const selection = new Array<string>(LIMITS.SELECTION_LENGTH + 1).fill("scale_to_10");
    expect(unwrapError(simulate(vm, { selection })).details.limit).toBe("selectionLength");
  });
});

describe("D-01: E_CYCLE names the real loop, not a bystander", () => {
  it("a variable that only reads from the loop is not reported", () => {
    const model = fixture("benchmark-a");
    // Loop: season -> visits -> season. `accepted` (smaller id) merely reads from it.
    model.variables.push(
      derived("season", { op: "ref", id: "visits" }),
      derived("visits", { op: "ref", id: "season" }),
      derived("accepted", { op: "ref", id: "visits" }),
    );
    expect(unwrapError(validateModel(model))).toEqual({
      code: "E_CYCLE",
      details: { cycle: ["season", "visits", "season"] },
    });
  });
  it("a self-loop is reported as [x, x]", () => {
    const model = fixture("benchmark-a");
    model.variables.push(derived("x", { op: "add", args: [{ op: "ref", id: "x" }, { op: "lit", value: 1 }] }));
    expect(unwrapError(validateModel(model)).details.cycle).toEqual(["x", "x"]);
  });
});

describe("F2: ids that collide with built-in object members behave like any other id", () => {
  for (const id of ["constructor", "tostring", "valueof", "hasownproperty", "prototype"]) {
    it(`a state called "${id}"`, () => {
      const model = fixture("benchmark-a");
      const text = JSON.stringify(model).replaceAll('"backlog"', JSON.stringify(id));
      const vm = unwrap(parseModel(text));
      const result = unwrap(simulate(vm));
      expect(result.series[id]).toEqual([4, 8, 12]); // benchmark A1
      expect(unwrap(compareScenarios(vm, ["scale_to_10"])).objectives[0].scenario).toBe(0);
    });
  }
  it("`constructor` is not accepted as a parameter override unless it is a parameter", () => {
    const vm = validFixture("benchmark-a");
    expect(unwrapError(simulate(vm, { parameterValues: { constructor: 1 } })).code).toBe("E_UNKNOWN_REF");
  });
});

describe("F6: free text has limits and no control characters", () => {
  it("a label longer than the limit -> E_LIMIT_EXCEEDED textLength", () => {
    const model = fixture("benchmark-a");
    model.variables[0].label = "x".repeat(LIMITS.LABEL_MAX_LENGTH + 1);
    const error = unwrapError(validateModel(model));
    expect(error.code).toBe("E_LIMIT_EXCEEDED");
    expect(error.details.limit).toBe("textLength");
  });
  it("a control character in a unit -> E_SCHEMA", () => {
    const model = fixture("benchmark-a");
    model.variables[0].unit = "req\u0007";
    expect(unwrapError(validateModel(model)).details.reason).toBe("controlCharacter");
  });
  it("a line break is allowed in a note but not in a label", () => {
    const note = fixture("benchmark-a");
    note.variables[0].source.note = "line one\nline two";
    expect(validateModel(note).ok).toBe(true);
    const label = fixture("benchmark-a");
    label.variables[0].label = "line one\nline two";
    expect(unwrapError(validateModel(label)).code).toBe("E_SCHEMA");
  });
  it("markup in a label is plain data to the core: accepted unchanged, never interpreted", () => {
    const model = fixture("benchmark-a");
    model.variables[0].label = "<img src=x onerror=alert(1)>";
    expect(unwrap(validateModel(model)).model.variables[0].label).toBe("<img src=x onerror=alert(1)>");
  });
});

describe("validated models are private and immutable", () => {
  it("the caller's object is neither mutated nor retained", () => {
    const model = fixture("benchmark-a");
    const before = JSON.stringify(model);
    const vm = unwrap(validateModel(model));
    expect(JSON.stringify(model)).toBe(before);
    model.horizon = 99;
    expect(vm.model.horizon).toBe(3);
    expect(Object.isFrozen(vm)).toBe(true);
    expect(Object.isFrozen(vm.model.variables[0])).toBe(true);
  });
  it("a property set to undefined is treated as absent and does not change the fingerprint", () => {
    const withUndefined = fixture("benchmark-a");
    withUndefined.interventions[0].duration = undefined;
    expect(unwrap(validateModel(withUndefined)).fingerprint).toBe(validFixture("benchmark-a").fingerprint);
  });
});
