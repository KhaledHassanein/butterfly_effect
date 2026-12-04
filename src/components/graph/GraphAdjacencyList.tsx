/**
 * GraphAdjacencyList: the dependency graph as a keyboard-reachable text list.
 *
 * What: one button per visible variable, reading "X reads: A, B (last tick: C)", built from the
 * same engine edges as the canvas. Pressing a button selects that variable.
 *
 * Why: a canvas graph cannot be read by a screen reader or reached by keyboard. This list gives
 * the same information in text. "Reads" means the variable's equation refers to the other
 * variable; it is not a statement of cause.
 */
import { useMemo } from 'react'
import type { DependencyGraph, Id, VariableType } from '../../app/engine/contract.ts'
import { t } from '../../app/strings.ts'
import { readsByNode, visibleGraph } from './layout.ts'
import './graph.css'

export interface GraphAdjacencyListProps {
  readonly graph: DependencyGraph
  readonly hiddenTypes: readonly VariableType[]
  readonly selectedId: Id | null
  readonly onSelect: (id: Id | null) => void
}

/**
 * Text list of what each visible variable reads.
 * @param props graph, type filter, selection and selection callback
 * @returns the list, or null when no variable is visible
 */
export function GraphAdjacencyList({ graph, hiddenTypes, selectedId, onSelect }: GraphAdjacencyListProps) {
  const visible = useMemo(() => visibleGraph(graph, hiddenTypes), [graph, hiddenTypes])
  // Reads come from the whole graph: a hidden input is still named, so the text
  // never says a variable "reads nothing" when it reads a hidden parameter.
  const reads = useMemo(() => readsByNode(graph), [graph])
  if (visible.nodes.length === 0) return null

  const labels = new Map(graph.nodes.map((node) => [node.id, node.label]))
  const names = (ids: readonly Id[]) => ids.map((id) => labels.get(id) ?? id).join(', ')

  return (
    <ul className="graph-list" aria-label={t('graph.list.label')}>
      {visible.nodes.map((node) => {
        const own = reads.get(node.id)
        const current = own?.current ?? []
        const previous = own?.previous ?? []
        const params = { name: node.label, current: names(current), previous: names(previous) }
        const text =
          current.length > 0 && previous.length > 0
            ? t('graph.list.readsBoth', params)
            : current.length > 0
              ? t('graph.list.reads', params)
              : previous.length > 0
                ? t('graph.list.readsPrevious', params)
                : t('graph.list.readsNothing', params)
        const selected = node.id === selectedId
        return (
          <li key={node.id} className="graph-list__item">
            <button
              type="button"
              className="graph-list__button"
              aria-pressed={selected}
              onClick={() => onSelect(selected ? null : node.id)}
            >
              {text}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
