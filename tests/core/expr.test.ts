/**
 * Tests for the safe expression evaluator.
 * Coverage: AC5.1 to AC5.3; lazy if; clamp semantics; comparisons; time leaf.
 */

import { describe, it, expect } from "vitest";
import { evaluate } from "../../src/core/expr.ts";
import { CoreFailure } from "../../src/core/errors.ts";
import type { EvalContext } from "../../src/core/expr.ts";
import type { Expr } from "../../src/core/types.ts";

function makeCtx(overrides?: Partial<EvalContext>): EvalContext {
  return {
    current: {},
    previous: {},
    tick: 1,
    variableId: "v",
    path: "/",
    largeMagnitudeWarned: {},
    warnings: [],
    ...overrides,
  };
}

describe("evaluator", () => {
  it("evaluates a literal", () => {
    const e: Expr = { op: "lit", value: 42 };
    expect(evaluate(e, makeCtx())).toBe(42);
  });

  it("resolves ref from current context", () => {
    const e: Expr = { op: "ref", id: "x" };
    expect(evaluate(e, makeCtx({ current: { x: 7 } }))).toBe(7);
  });

  it("resolves prev from previous context", () => {
    const e: Expr = { op: "prev", id: "s" };
    expect(evaluate(e, makeCtx({ previous: { s: 5 } }))).toBe(5);
  });

  it("time leaf returns current tick", () => {
    const e: Expr = { op: "time" };
    expect(evaluate(e, makeCtx({ tick: 3 }))).toBe(3);
  });

  it("add: left-to-right n-ary", () => {
    // 1 + 2 + 3 = 6
    const e: Expr = { op: "add", args: [{ op: "lit", value: 1 }, { op: "lit", value: 2 }, { op: "lit", value: 3 }] };
    expect(evaluate(e, makeCtx())).toBe(6);
  });

  it("sub: a - b", () => {
    const e: Expr = { op: "sub", args: [{ op: "lit", value: 10 }, { op: "lit", value: 3 }] };
    expect(evaluate(e, makeCtx())).toBe(7);
  });

  it("mul: left-to-right n-ary", () => {
    const e: Expr = { op: "mul", args: [{ op: "lit", value: 2 }, { op: "lit", value: 3 }, { op: "lit", value: 4 }] };
    expect(evaluate(e, makeCtx())).toBe(24);
  });

  it("div: a / b", () => {
    const e: Expr = { op: "div", args: [{ op: "lit", value: 10 }, { op: "lit", value: 4 }] };
    expect(evaluate(e, makeCtx())).toBe(2.5);
  });

  it("min of three values", () => {
    const e: Expr = { op: "min", args: [{ op: "lit", value: 5 }, { op: "lit", value: 3 }, { op: "lit", value: 7 }] };
    expect(evaluate(e, makeCtx())).toBe(3);
  });

  it("max of three values", () => {
    const e: Expr = { op: "max", args: [{ op: "lit", value: 5 }, { op: "lit", value: 3 }, { op: "lit", value: 7 }] };
    expect(evaluate(e, makeCtx())).toBe(7);
  });

  it("clamp(0, 15, 10) = 10", () => {
    const e: Expr = {
      op: "clamp",
      args: [{ op: "lit", value: 0 }, { op: "lit", value: 15 }, { op: "lit", value: 10 }],
    };
    expect(evaluate(e, makeCtx())).toBe(10);
  });

  it("clamp(0, 5, 10) = 5 (within range)", () => {
    const e: Expr = {
      op: "clamp",
      args: [{ op: "lit", value: 0 }, { op: "lit", value: 5 }, { op: "lit", value: 10 }],
    };
    expect(evaluate(e, makeCtx())).toBe(5);
  });

  it("clamp(0, -3, 10) = 0 (below lo)", () => {
    const e: Expr = {
      op: "clamp",
      args: [{ op: "lit", value: 0 }, { op: "lit", value: -3 }, { op: "lit", value: 10 }],
    };
    expect(evaluate(e, makeCtx())).toBe(0);
  });

  it("clamp with lo > hi raises E_CLAMP_RANGE", () => {
    const e: Expr = {
      op: "clamp",
      args: [{ op: "lit", value: 10 }, { op: "lit", value: 5 }, { op: "lit", value: 0 }],
    };
    expect(() => evaluate(e, makeCtx())).toThrow(CoreFailure);
    try {
      evaluate(e, makeCtx());
    } catch (err) {
      expect(err instanceof CoreFailure).toBe(true);
      if (err instanceof CoreFailure) {
        expect(err.coreError.code).toBe("E_CLAMP_RANGE");
      }
    }
  });

  // AC5.1: div by zero
  it("div by 0 raises E_DIV_ZERO", () => {
    const e: Expr = { op: "div", args: [{ op: "lit", value: 1 }, { op: "lit", value: 0 }] };
    expect(() => evaluate(e, makeCtx())).toThrow(CoreFailure);
    try {
      evaluate(e, makeCtx());
    } catch (err) {
      expect(err instanceof CoreFailure).toBe(true);
      if (err instanceof CoreFailure) {
        expect(err.coreError.code).toBe("E_DIV_ZERO");
        expect(err.coreError.details.tick).toBe(1);
      }
    }
  });

  // AC5.1: div by -0
  it("div by -0 raises E_DIV_ZERO", () => {
    const e: Expr = { op: "div", args: [{ op: "lit", value: 1 }, { op: "lit", value: -0 }] };
    expect(() => evaluate(e, makeCtx())).toThrow(CoreFailure);
    try {
      evaluate(e, makeCtx());
    } catch (err) {
      if (err instanceof CoreFailure) {
        expect(err.coreError.code).toBe("E_DIV_ZERO");
      }
    }
  });

  // AC5.2: lazy if guards division
  it("if(gt(b,0), div(a,b), 0) with b=0 returns 0 (lazy)", () => {
    const b: Expr = { op: "ref", id: "b" };
    const e: Expr = {
      op: "if",
      args: [
        { op: "gt", args: [b, { op: "lit", value: 0 }] },
        { op: "div", args: [{ op: "ref", id: "a" }, b] },
        { op: "lit", value: 0 },
      ],
    };
    const result = evaluate(e, makeCtx({ current: { a: 10, b: 0 } }));
    expect(result).toBe(0);
  });

  // AC5.3: overflow to E_NON_FINITE
  it("overflow raises E_NON_FINITE", () => {
    // 1e200 * 1e200 overflows
    const e: Expr = {
      op: "mul",
      args: [{ op: "lit", value: 1e200 }, { op: "lit", value: 1e200 }],
    };
    expect(() => evaluate(e, makeCtx())).toThrow(CoreFailure);
    try {
      evaluate(e, makeCtx());
    } catch (err) {
      if (err instanceof CoreFailure) {
        expect(err.coreError.code).toBe("E_NON_FINITE");
      }
    }
  });

  // Exact comparisons
  it("0.1 + 0.2 is not eq 0.3 (exact IEEE comparison)", () => {
    const e: Expr = {
      op: "eq",
      args: [
        { op: "add", args: [{ op: "lit", value: 0.1 }, { op: "lit", value: 0.2 }] },
        { op: "lit", value: 0.3 },
      ],
    };
    expect(evaluate(e, makeCtx())).toBe(0); // 0.1 + 0.2 != 0.3 exactly
  });

  it("comparisons return 1 or 0", () => {
    const lt: Expr = { op: "lt", args: [{ op: "lit", value: 1 }, { op: "lit", value: 2 }] };
    expect(evaluate(lt, makeCtx())).toBe(1);

    const ge: Expr = { op: "ge", args: [{ op: "lit", value: 2 }, { op: "lit", value: 2 }] };
    expect(evaluate(ge, makeCtx())).toBe(1);

    const ne: Expr = { op: "ne", args: [{ op: "lit", value: 1 }, { op: "lit", value: 2 }] };
    expect(evaluate(ne, makeCtx())).toBe(1);

    const eq: Expr = { op: "eq", args: [{ op: "lit", value: 5 }, { op: "lit", value: 3 }] };
    expect(evaluate(eq, makeCtx())).toBe(0);
  });

  it("W_LARGE_MAGNITUDE recorded once per variable", () => {
    const ctx = makeCtx();
    const e: Expr = { op: "lit", value: 2e15 }; // above 1e15
    evaluate(e, ctx);
    expect(ctx.warnings.length).toBe(1);
    expect(ctx.warnings[0].code).toBe("W_LARGE_MAGNITUDE");
    // second evaluation: already warned
    evaluate(e, ctx);
    expect(ctx.warnings.length).toBe(1); // still 1
  });
});
