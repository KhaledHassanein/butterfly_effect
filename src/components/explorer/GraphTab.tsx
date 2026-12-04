/**
 * GraphTab: the dependency graph, drawn only from the engine's graph.
 *
 * What: per-type show/hide toggles, the graph canvas and its text list. With no engine graph it
 * shows the unavailable state, and nothing is drawn or guessed.
 * Why: an edge is only trustworthy if the engine derived it from the equations. A selected
 * variable is shared with the inspector so both views stay in step. An arrow means "the
 * equation of the variable it points to refers to the variable it leaves", not cause.
 */
import { lazy, Suspense, useState } from 'react'
import type { VariableType } from '../../app/engine/contract.ts'
import { useStudio } from '../../app/state/studioContext.ts'
import { findExample } from '../../examples/index.ts'
import { t } from '../../app/strings.ts'
import { GraphAdjacencyList } from '../graph/GraphAdjacencyList.tsx'
import { Toggle, UnavailableState } from '../ui/index.ts'

// The graph library (Cytoscape) is large, so it is fetched only when this tab is opened.
const DependencyGraphView = lazy(() =>
  import('../graph/DependencyGraphView.tsx').then((module) => ({ default: module.DependencyGraphView })),
)

const TYPES: readonly VariableType[] = ['parameter', 'state', 'derived']

/**
 * Render the dependency graph tab.
 * @returns the graph with controls, or the unavailable state
 */
export function GraphTab() {
  const { state, actions } = useStudio()
  const source = state.document?.source
  // Start from the example's own choice of what to hide; a user's file starts with nothing hidden.
  const [hidden, setHidden] = useState<readonly VariableType[]>(() =>
    source?.kind === 'example' ? (findExample(source.exampleId)?.graphHiddenByDefault ?? []) : [],
  )

  if (!state.graph) {
    return (
      <UnavailableState
        title={t('explorer.graph.unavailableTitle')}
        reason={t(state.validation.status === 'invalid' ? 'explorer.graph.invalid' : 'explorer.graph.unavailableReason')}
        detail={t('common.unavailable.noNumbers')}
      />
    )
  }

  const toggle = (type: VariableType, shown: boolean) =>
    setHidden((current) => (shown ? current.filter((entry) => entry !== type) : [...current, type]))

  return (
    <div className="be-stack">
      <div className="be-row" role="group" aria-label={t('explorer.graph.filter')}>
        {TYPES.map((type) => (
          <Toggle
            key={type}
            id={`explorer-graph-show-${type}`}
            checked={!hidden.includes(type)}
            onChange={(shown) => toggle(type, shown)}
            label={t('explorer.graph.showType', { type: t(`explorer.type.${type}`) })}
          />
        ))}
      </div>
      <p className="explorer-muted">{t('explorer.graph.explain')}</p>
      <Suspense fallback={<p className="explorer-muted" role="status">{t('common.loading')}</p>}>
        <DependencyGraphView
          graph={state.graph}
          hiddenTypes={hidden}
          selectedId={state.inspectedVariableId}
          onSelect={actions.inspectVariable}
        />
      </Suspense>
      <GraphAdjacencyList
        graph={state.graph}
        hiddenTypes={hidden}
        selectedId={state.inspectedVariableId}
        onSelect={actions.inspectVariable}
      />
      <p className="explorer-muted">{t('explorer.graph.inspected')}</p>
    </div>
  )
}
