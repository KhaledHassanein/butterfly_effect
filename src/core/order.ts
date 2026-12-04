/**
 * Evaluation order: Kahn topological sort over current-tick (ref) edges.
 *
 * Rules (MS §2.2, F-3.1.5):
 * - Only `ref` edges enter the sort; `prev` edges are ignored here (they are acyclic by definition
 *   since they go backward in time).
 * - Ties in the ready set broken by id under plain code-unit comparison (never localeCompare).
 * - A cycle yields E_CYCLE; the cycle is reported starting at its smallest id, e.g. ["a","c","b","a"].
 *
 * Graph derivation (R6): both current and previous edges are extracted for the dependency graph.
 */

import type { Variable } from "./types.ts";
import type { Result } from "./errors.ts";
import { err, ok } from "./errors.ts";
import { walkRefs } from "./expr.ts";

/** Edge kind for the dependency graph. */
export type EdgeKind = "current" | "previous";

/** A directed edge in the dependency graph. */
export interface DependencyEdge {
  readonly from: string;
  readonly to: string;
  readonly kind: EdgeKind;
}

/**
 * Build current-tick (ref) adjacency structure for Kahn sort.
 * Returns: successors map, in-degree map.
 */
function buildCurrentGraph(variables: readonly Variable[]): {
  successors: Map<string, string[]>;
  inDegree: Map<string, number>;
} {
  const allIds = variables.map((v) => v.id);
  const successors = new Map<string, string[]>(allIds.map((id) => [id, []]));
  const inDegree = new Map<string, number>(allIds.map((id) => [id, 0]));

  for (const v of variables) {
    if (v.type === "state" || v.type === "derived") {
      const seen = new Set<string>(); // deduplicate
      for (const ref of walkRefs(v.expr)) {
        if (ref.kind === "current" && !seen.has(ref.id)) {
          seen.add(ref.id);
          successors.get(ref.id)!.push(v.id);
          inDegree.set(v.id, (inDegree.get(v.id) ?? 0) + 1);
        }
      }
    }
  }

  return { successors, inDegree };
}

/**
 * Kahn topological sort with smallest-id tie-breaking.
 * @param variables - All model variables.
 * @returns Sorted id array, or E_CYCLE with the cycle named.
 */
export function topologicalOrder(variables: readonly Variable[]): Result<readonly string[]> {
  const { successors, inDegree } = buildCurrentGraph(variables);

  // Min-priority queue: a sorted array maintained by splice insertion
  const ready: string[] = [];
  for (const [id, deg] of inDegree) {
    if (deg === 0) insertSorted(ready, id);
  }

  const order: string[] = [];

  while (ready.length > 0) {
    const v = ready.shift()!; // smallest id
    order.push(v);

    // Sort successors for determinism before adding
    const succs = (successors.get(v) ?? []).slice().sort(codeUnitCompare);
    for (const w of succs) {
      const newDeg = (inDegree.get(w) ?? 0) - 1;
      inDegree.set(w, newDeg);
      if (newDeg === 0) insertSorted(ready, w);
    }
  }

  if (order.length < (inDegree.size)) {
    // Cycle detected among remaining nodes
    const placed = new Set(order);
    const remaining = new Set<string>();
    for (const [id] of inDegree) {
      if (!placed.has(id)) remaining.add(id);
    }
    const cycle = findCycle(remaining, buildPredecessorMap(variables, remaining));
    return err("E_CYCLE", { cycle });
  }

  return ok(order);
}

/**
 * Build predecessor map (current edges only) restricted to a set of nodes.
 */
function buildPredecessorMap(variables: readonly Variable[], nodes: Set<string>): Map<string, string[]> {
  const preds = new Map<string, string[]>(Array.from(nodes).map((id) => [id, []]));

  for (const v of variables) {
    if (!nodes.has(v.id)) continue;
    if (v.type === "state" || v.type === "derived") {
      const seen = new Set<string>();
      for (const ref of walkRefs(v.expr)) {
        if (ref.kind === "current" && nodes.has(ref.id) && !seen.has(ref.id)) {
          seen.add(ref.id);
          preds.get(v.id)!.push(ref.id);
        }
      }
    }
  }

  return preds;
}

/**
 * Name one cycle among the nodes Kahn's sort could not place (MS §2.2 `findCycle`).
 *
 * Every remaining node still has a predecessor among the remaining nodes (that is why it was
 * never ready), but it need not have a successor there: a variable that merely reads from a loop
 * is left over too. So the walk goes backwards along predecessors, which cannot dead-end, starting
 * at the smallest id and always taking the smallest-id predecessor. The first node met twice
 * closes a real cycle; the stretch between its two visits is reversed into edge direction and
 * rotated to start at its smallest id.
 *
 * (The earlier version walked successors and, on a dead end, reported a made-up self-loop of a
 * variable that was not in any loop; browser QA defect D-01.)
 */
function findCycle(remaining: Set<string>, preds: Map<string, string[]>): string[] {
  const start = Array.from(remaining).sort(codeUnitCompare)[0];
  const walk: string[] = [start];
  const visitedAt = new Map<string, number>([[start, 0]]);

  let current = start;
  for (;;) {
    const next = (preds.get(current) ?? []).slice().sort(codeUnitCompare)[0];
    if (next === undefined) {
      // Unreachable: a leftover node always has a leftover predecessor. Fail loudly, not quietly.
      throw new Error("order.findCycle: leftover node without a leftover predecessor: " + current);
    }
    const firstVisit = visitedAt.get(next);
    if (firstVisit !== undefined) {
      // walk[firstVisit..] lists the loop against the edge direction; reverse it, then close it.
      const ring = walk.slice(firstVisit).reverse();
      return rotateCycle([...ring, ring[0]]);
    }
    visitedAt.set(next, walk.length);
    walk.push(next);
    current = next;
  }
}

/**
 * Rotate the cycle array so it starts at the lexicographically smallest id.
 * Input: ["c", "b", "a", "c"] — Output: ["a", "c", "b", "a"]
 */
function rotateCycle(cycle: string[]): string[] {
  // Last element equals first (closing node), drop it temporarily
  const ring = cycle.slice(0, -1);
  const minId = ring.slice().sort(codeUnitCompare)[0];
  const idx = ring.indexOf(minId);
  const rotated = [...ring.slice(idx), ...ring.slice(0, idx)];
  rotated.push(rotated[0]); // close
  return rotated;
}

/**
 * Plain code-unit string comparison (not localeCompare).
 */
function codeUnitCompare(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/** Insert id into a sorted array maintaining ascending code-unit order. */
function insertSorted(arr: string[], id: string): void {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (arr[mid] < id) lo = mid + 1;
    else hi = mid;
  }
  arr.splice(lo, 0, id);
}

/**
 * Extract all dependency edges from a model's variables.
 * Both current (ref) and previous (prev) edges, deduplicated.
 */
export function extractEdges(variables: readonly Variable[]): readonly DependencyEdge[] {
  const seen = new Set<string>();
  const edges: DependencyEdge[] = [];

  for (const v of variables) {
    if (v.type === "state" || v.type === "derived") {
      for (const ref of walkRefs(v.expr)) {
        const key = `${ref.id}:${ref.kind}:${v.id}`;
        if (!seen.has(key)) {
          seen.add(key);
          edges.push({ from: ref.id, to: v.id, kind: ref.kind });
        }
      }
    }
  }

  return edges;
}
