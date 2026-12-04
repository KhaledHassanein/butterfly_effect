/**
 * Dependency graph derivation tests.
 * Coverage: hand-annotated edge set for benchmarks A and B; zero false positives/negatives;
 * MS property P12 (graph fidelity).
 */

import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { validateModel } from "../../src/core/schema.ts";
import { deriveGraph } from "../../src/core/graph.ts";
import type { Model } from "../../src/core/types.ts";

function loadModel(name: string): ReturnType<typeof validateModel> {
  const path = resolve(__dirname, "fixtures", `${name}.json`);
  const raw: Model = JSON.parse(readFileSync(path, "utf-8"));
  return validateModel(raw);
}

describe("dependency graph: Benchmark A", () => {
  it("produces all expected current edges", () => {
    // Expressions:
    //   load = prev(backlog) + ref(demand)         → current edges: demand→load; previous: backlog→load
    //   served = min(ref(load), ref(capacity))     → current edges: load→served, capacity→served
    //   backlog = ref(load) - ref(served)          → current edges: load→backlog, served→backlog
    const vm = loadModel("benchmark-a");
    expect(vm.ok).toBe(true);
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));

    const graph = deriveGraph(vm.value);

    function hasEdge(from: string, to: string, kind: "current" | "previous"): boolean {
      return graph.edges.some((e) => e.from === from && e.to === to && e.kind === kind);
    }

    // Expected current edges
    expect(hasEdge("demand", "load", "current")).toBe(true);
    expect(hasEdge("load", "served", "current")).toBe(true);
    expect(hasEdge("capacity", "served", "current")).toBe(true);
    expect(hasEdge("load", "backlog", "current")).toBe(true);
    expect(hasEdge("served", "backlog", "current")).toBe(true);

    // Expected previous edge
    expect(hasEdge("backlog", "load", "previous")).toBe(true);
  });

  it("produces no extra edges (zero false positives)", () => {
    const vm = loadModel("benchmark-a");
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const graph = deriveGraph(vm.value);

    // Exact expected set
    const expected = new Set([
      "demand:load:current",
      "backlog:load:previous",
      "load:served:current",
      "capacity:served:current",
      "load:backlog:current",
      "served:backlog:current",
    ]);

    for (const e of graph.edges) {
      const key = `${e.from}:${e.to}:${e.kind}`;
      expect(expected.has(key)).toBe(true);
    }
    expect(graph.edges.length).toBe(expected.size);
  });

  it("nodes include all five variables", () => {
    const vm = loadModel("benchmark-a");
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const graph = deriveGraph(vm.value);
    const ids = graph.nodes.map((n) => n.id).sort();
    expect(ids).toContain("demand");
    expect(ids).toContain("capacity");
    expect(ids).toContain("load");
    expect(ids).toContain("served");
    expect(ids).toContain("backlog");
  });

  it("node types are correctly assigned", () => {
    const vm = loadModel("benchmark-a");
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));
    const graph = deriveGraph(vm.value);
    const byId = Object.fromEntries(graph.nodes.map((n) => [n.id, n.type]));
    expect(byId["demand"]).toBe("parameter");
    expect(byId["capacity"]).toBe("parameter");
    expect(byId["load"]).toBe("derived");
    expect(byId["served"]).toBe("derived");
    expect(byId["backlog"]).toBe("state");
  });
});

describe("dependency graph: Benchmark B (delay chain)", () => {
  it("contains previous edges for replicas and order", () => {
    // capacity = prev(replicas) * ref(per_replica)   → prev: replicas→capacity
    // load     = prev(backlog) + ref(demand)          → prev: backlog→load
    // replicas = prev(replicas) + prev(order)         → prev: replicas→replicas, order→replicas
    // order    = max(0, (demand-capacity)/per_replica)→ current: demand→order, capacity→order, per_replica→order
    const vm = loadModel("benchmark-b");
    expect(vm.ok).toBe(true);
    if (!vm.ok) throw new Error("expected ok, got " + JSON.stringify(vm.error));

    const graph = deriveGraph(vm.value);

    function hasEdge(from: string, to: string, kind: "current" | "previous"): boolean {
      return graph.edges.some((e) => e.from === from && e.to === to && e.kind === kind);
    }

    expect(hasEdge("replicas", "capacity", "previous")).toBe(true);
    expect(hasEdge("backlog", "load", "previous")).toBe(true);
    expect(hasEdge("replicas", "replicas", "previous")).toBe(true);
    expect(hasEdge("order", "replicas", "previous")).toBe(true);
  });
});
