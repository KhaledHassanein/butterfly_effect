/**
 * RelationsList: what a variable reads and what reads it, from the engine's graph only.
 *
 * What: two lists of neighbouring variables (each a button that inspects it) taken from the
 * edges of `state.graph`. When the graph is null it says so and lists nothing.
 * Why: the studio never derives a dependency from an equation itself. "Reads" means "this
 * variable's equation refers to that variable"; the lists make no claim about cause.
 */
import type { DependencyGraph, GraphEdge, Id } from '../../app/engine/contract.ts'
import { t } from '../../app/strings.ts'
import { Callout } from '../ui/index.ts'

export interface RelationsListProps {
  readonly variableId: Id
  /** The engine's graph, or null when the engine has not provided one. */
  readonly graph: DependencyGraph | null
  readonly onInspect: (id: Id) => void
}

function NeighbourList({
  edges,
  idOf,
  labels,
  onInspect,
}: {
  readonly edges: readonly GraphEdge[]
  readonly idOf: (edge: GraphEdge) => Id
  readonly labels: ReadonlyMap<Id, string>
  readonly onInspect: (id: Id) => void
}) {
  if (edges.length === 0) return <p className="explorer-muted">{t('explorer.relations.none')}</p>
  return (
    <ul className="explorer-chips">
      {edges.map((edge) => {
        const id = idOf(edge)
        const label = labels.get(id) ?? id
        const when = t(edge.kind === 'previous' ? 'explorer.relations.previous' : 'explorer.relations.current')
        return (
          <li key={`${edge.from}>${edge.to}:${edge.kind}`}>
            <button
              type="button"
              className="explorer-neighbour"
              aria-label={t('explorer.relations.neighbour', { label, when })}
              onClick={() => onInspect(id)}
            >
              <span>{label}</span>
              <span className="explorer-neighbour__when">{when}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * Render the dependency lists for one variable.
 * @param props the variable id, the engine graph (or null) and the inspect handler
 * @returns the lists, or an "unavailable" note when there is no graph
 */
export function RelationsList({ variableId, graph, onInspect }: RelationsListProps) {
  if (!graph) return <Callout tone="info">{t('explorer.relations.unavailable')}</Callout>
  const labels = new Map(graph.nodes.map((node) => [node.id, node.label]))
  return (
    <div className="be-stack">
      <p className="explorer-muted">{t('explorer.relations.note')}</p>
      <div>
        <h5 className="explorer-label">{t('explorer.relations.reads')}</h5>
        <NeighbourList
          edges={graph.edges.filter((edge) => edge.to === variableId)}
          idOf={(edge) => edge.from}
          labels={labels}
          onInspect={onInspect}
        />
      </div>
      <div>
        <h5 className="explorer-label">{t('explorer.relations.readBy')}</h5>
        <NeighbourList
          edges={graph.edges.filter((edge) => edge.from === variableId)}
          idOf={(edge) => edge.to}
          labels={labels}
          onInspect={onInspect}
        />
      </div>
    </div>
  )
}
