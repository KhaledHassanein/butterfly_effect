/**
 * Tests for topological order and cycle detection.
 * Coverage: Benchmark A order; cycle detection (CY); previous-step feedback accepted; order independence.
 */

import { describe, it, expect } from "vitest";
import { topologicalOrder } from "../../src/core/order.ts";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Model, Variable } from "../../src/core/types.ts";

const fixturePath = resolve(__dirname, "fixtures", "benchmark-a.json");
const benchmarkA: Model = JSON.parse(readFileSync(fixturePath, "utf-8"));

describe("topological order", () => {
  it("benchmark A order is exactly [capacity, demand, load, served, backlog]", () => {
    const result = topologicalOrder(benchmarkA.variables);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("expected ok, got " + JSON.stringify(result.error));
    expect(result.value).toEqual(["capacity", "demand", "load", "served", "backlog"]);
  });

  it("simple chain a → b → c", () => {
    const vars: Variable[] = [
      {
        id: "a",
        type: "parameter",
        label: "A",
        unit: "",
        source: { kind: "assumption", note: "" },
        distribution: { kind: "fixed", value: 1 },
      },
      {
        id: "b",
        type: "derived",
        label: "B",
        unit: "",
        source: { kind: "assumption", note: "" },
        expr: { op: "add", args: [{ op: "ref", id: "a" }, { op: "lit", value: 1 }] },
      },
      {
        id: "c",
        type: "derived",
        label: "C",
        unit: "",
        source: { kind: "assumption", note: "" },
        expr: { op: "ref", id: "b" },
      },
    ];
    const result = topologicalOrder(vars);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("expected ok, got " + JSON.stringify(result.error));
    // Order: a before b, b before c
    const order = result.value;
    expect(order.indexOf("a")).toBeLessThan(order.indexOf("b"));
    expect(order.indexOf("b")).toBeLessThan(order.indexOf("c"));
  });

  it("CY: three-node cycle a → c → b → a raises E_CYCLE with cycle starting at smallest id", () => {
    const vars: Variable[] = [
      {
        id: "a",
        type: "derived",
        label: "A",
        unit: "",
        source: { kind: "assumption", note: "" },
        expr: { op: "add", args: [{ op: "ref", id: "b" }, { op: "lit", value: 1 }] },
      },
      {
        id: "b",
        type: "derived",
        label: "B",
        unit: "",
        source: { kind: "assumption", note: "" },
        expr: { op: "ref", id: "c" },
      },
      {
        id: "c",
        type: "derived",
        label: "C",
        unit: "",
        source: { kind: "assumption", note: "" },
        expr: { op: "ref", id: "a" },
      },
    ];
    const result = topologicalOrder(vars);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected an error, got ok");
    expect(result.error.code).toBe("E_CYCLE");
    // Cycle should be ["a", "c", "b", "a"] (edges a → c → b → a, starting at smallest id "a")
    // Or equivalent rotation, but starting at "a"
    expect(result.error.details.cycle).toEqual(["a", "c", "b", "a"]);
  });

  it("self-reference x = ref(x) + 1 reports [\"x\", \"x\"]", () => {
    const vars: Variable[] = [
      {
        id: "x",
        type: "derived",
        label: "X",
        unit: "",
        source: { kind: "assumption", note: "" },
        expr: { op: "add", args: [{ op: "ref", id: "x" }, { op: "lit", value: 1 }] },
      },
    ];
    const result = topologicalOrder(vars);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected an error, got ok");
    expect(result.error.code).toBe("E_CYCLE");
    expect(result.error.details.cycle).toEqual(["x", "x"]);
  });

  it("replacing ref(x) with prev(x) on a state is accepted", () => {
    const vars: Variable[] = [
      {
        id: "x",
        type: "state",
        label: "X",
        unit: "",
        source: { kind: "assumption", note: "" },
        initial: 0,
        expr: { op: "add", args: [{ op: "prev", id: "x" }, { op: "lit", value: 1 }] },
      },
    ];
    const result = topologicalOrder(vars);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("expected ok, got " + JSON.stringify(result.error));
    // No cycle because prev doesn't create a current edge
    expect(result.value).toEqual(["x"]);
  });

  it("declaration order does not change the result", () => {
    // Reverse the order of benchmark A variables
    const reversed = [...benchmarkA.variables].reverse();
    const result = topologicalOrder(reversed);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("expected ok, got " + JSON.stringify(result.error));
    // Same order as before
    expect(result.value).toEqual(["capacity", "demand", "load", "served", "backlog"]);
  });
});
