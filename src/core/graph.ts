/**
 * Dependency graph derivation from model variable expressions.
 *
 * Nodes come from all variables. Edges come exclusively from AST ref/prev occurrences.
 * No hand-written edges, no domain-specific logic (MS §2.1, AC2.3, R6).
 *
 * Edge kinds: "current" for ref(u), "previous" for prev(s).
 * Edges are deduplicated and sorted (from, to, kind) for reproducible output.
 */

import type { ValidatedModel } from "./schema.ts";
import { extractEdges } from "./order.ts";

/** Graph node. */
export interface GraphNode {
  readonly id: string;
  readonly type: "parameter" | "state" | "derived";
  readonly label: string;
  readonly unit: string;
}

/** Typed directed edge. */
export interface GraphEdge {
  readonly from: string;
  readonly to: string;
  readonly kind: "current" | "previous";
}

/** Full dependency graph. */
export interface DependencyGraph {
  readonly nodes: readonly GraphNode[];
  readonly edges: readonly GraphEdge[];
}

/**
 * Derive the dependency graph from a validated model.
 * Nodes are all variables sorted by id. Edges come from AST references, deduplicated and sorted.
 *
 * @param model - Validated model.
 * @returns DependencyGraph with nodes and edges.
 */
export function deriveGraph(model: ValidatedModel): DependencyGraph {
  const nodes: GraphNode[] = model.model.variables
    .map((v) => ({ id: v.id, type: v.type, label: v.label, unit: v.unit }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  const rawEdges = extractEdges(model.model.variables);

  // Sort edges: by from, then to, then kind
  const edges: GraphEdge[] = rawEdges.slice().sort((a, b) => {
    if (a.from < b.from) return -1;
    if (a.from > b.from) return 1;
    if (a.to < b.to) return -1;
    if (a.to > b.to) return 1;
    if (a.kind < b.kind) return -1;
    if (a.kind > b.kind) return 1;
    return 0;
  });

  return { nodes, edges };
}
