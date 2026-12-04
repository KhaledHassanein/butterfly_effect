/**
 * Pure helpers for showing the dependency graph: hiding node types and left-to-right layering.
 *
 * What: filters an engine `DependencyGraph` by hidden variable types, lists what each
 * variable reads, and places nodes in layers (longest path over same-tick edges).
 *
 * Why: layout is display only. The engine supplies every node and edge; this file never
 * adds, removes (except for the user's type filter) or reinterprets one. Edge direction
 * follows the engine: `from` is the variable referred to, `to` is the variable whose
 * equation refers to it. Keeping this logic out of the Cytoscape component makes it testable in Node.
 */
import type { DependencyGraph, GraphEdge, GraphNode, Id, VariableType } from '../../app/engine/contract.ts'

/** Horizontal distance between layers, in graph pixels. */
export const LAYER_GAP_PX = 190
/** Vertical distance between nodes within a layer, in graph pixels. */
export const NODE_GAP_PX = 84

export interface NodePosition {
  readonly x: number
  readonly y: number
  readonly layer: number
}

/**
 * Remove nodes of hidden types and any edge touching them (view only).
 * @param graph engine graph
 * @param hiddenTypes variable types the user has switched off
 * @returns the visible nodes and edges, in the engine's order
 */
export function visibleGraph(graph: DependencyGraph, hiddenTypes: readonly VariableType[]): DependencyGraph {
  const hidden = new Set<VariableType>(hiddenTypes)
  const nodes = graph.nodes.filter((node) => !hidden.has(node.type))
  const ids = new Set(nodes.map((node) => node.id))
  const edges = graph.edges.filter((edge) => ids.has(edge.from) && ids.has(edge.to))
  return { nodes, edges }
}

/**
 * Count hidden nodes per type, for the "N parameters hidden" notice.
 * @param graph engine graph
 * @param hiddenTypes types switched off
 * @returns one entry per hidden type that has at least one node
 */
export function hiddenCounts(
  graph: DependencyGraph,
  hiddenTypes: readonly VariableType[],
): readonly { readonly type: VariableType; readonly count: number }[] {
  const result: { type: VariableType; count: number }[] = []
  for (const type of new Set(hiddenTypes)) {
    const count = graph.nodes.filter((node) => node.type === type).length
    if (count > 0) result.push({ type, count })
  }
  return result
}

/** What one variable's equation reads, as node ids. */
export interface Reads {
  readonly current: readonly Id[]
  readonly previous: readonly Id[]
}

/**
 * For every node, list the variables its equation refers to.
 * @param graph graph (usually already filtered with {@link visibleGraph})
 * @returns a map from node id to the ids read this tick and from last tick
 */
export function readsByNode(graph: DependencyGraph): ReadonlyMap<Id, Reads> {
  const current = new Map<Id, Id[]>()
  const previous = new Map<Id, Id[]>()
  for (const node of graph.nodes) {
    current.set(node.id, [])
    previous.set(node.id, [])
  }
  for (const edge of graph.edges) {
    const bucket = edge.kind === 'current' ? current : previous
    bucket.get(edge.to)?.push(edge.from)
  }
  return new Map(graph.nodes.map((node) => [node.id, { current: current.get(node.id) ?? [], previous: previous.get(node.id) ?? [] }]))
}

/**
 * Assign each node a layer: 0 if it reads nothing this tick, otherwise one more than the
 * deepest variable it reads this tick. Edges that read last tick do not count, so feedback
 * through time never creates a cycle. Nodes caught in an (invalid) same-tick cycle are placed
 * one layer after the rest rather than looping.
 * @param nodes nodes to place
 * @param edges edges between them (only `current` ones are used)
 * @returns a layer number per node id
 */
export function assignLayers(nodes: readonly GraphNode[], edges: readonly GraphEdge[]): ReadonlyMap<Id, number> {
  const ids = new Set(nodes.map((node) => node.id))
  const incoming = new Map<Id, number>(nodes.map((node) => [node.id, 0]))
  const outgoing = new Map<Id, Id[]>(nodes.map((node) => [node.id, []]))
  for (const edge of edges) {
    if (edge.kind !== 'current' || !ids.has(edge.from) || !ids.has(edge.to) || edge.from === edge.to) continue
    incoming.set(edge.to, (incoming.get(edge.to) ?? 0) + 1)
    outgoing.get(edge.from)?.push(edge.to)
  }
  const layer = new Map<Id, number>()
  const queue: Id[] = []
  for (const node of nodes) {
    if (incoming.get(node.id) === 0) {
      layer.set(node.id, 0)
      queue.push(node.id)
    }
  }
  for (let head = 0; head < queue.length; head += 1) {
    const id = queue[head] as Id
    const here = layer.get(id) ?? 0
    for (const next of outgoing.get(id) ?? []) {
      layer.set(next, Math.max(layer.get(next) ?? 0, here + 1))
      incoming.set(next, (incoming.get(next) ?? 0) - 1)
      if (incoming.get(next) === 0) queue.push(next)
    }
  }
  const fallback = Math.max(-1, ...layer.values()) + 1
  for (const node of nodes) if (!layer.has(node.id)) layer.set(node.id, fallback)
  return layer
}

/**
 * Place nodes in columns by layer, each column centred vertically.
 * @param nodes nodes to place, in engine order (order within a column follows it)
 * @param edges edges between them
 * @returns x, y and layer per node id
 */
export function layoutLayers(nodes: readonly GraphNode[], edges: readonly GraphEdge[]): ReadonlyMap<Id, NodePosition> {
  const layers = assignLayers(nodes, edges)
  const columns = new Map<number, Id[]>()
  for (const node of nodes) {
    const index = layers.get(node.id) ?? 0
    const column = columns.get(index) ?? []
    column.push(node.id)
    columns.set(index, column)
  }
  const positions = new Map<Id, NodePosition>()
  for (const [index, column] of columns) {
    const top = (-(column.length - 1) * NODE_GAP_PX) / 2
    column.forEach((id, row) => {
      positions.set(id, { x: index * LAYER_GAP_PX, y: top + row * NODE_GAP_PX, layer: index })
    })
  }
  return positions
}
