/**
 * RealitiesStage: the "Parallel Realities" workspace.
 *
 * What: on the left, the interventions to switch on and off, suggested selections and
 * the clear button; on the right, the engine's comparison of the baseline with the selection.
 * Why: this is the first "what changes if I decide X" view. It reads the studio state and
 * calls actions; it never calls the engine and never calculates a model quantity. When the
 * engine is missing, the right side shows the honest unavailable state.
 */
import type { ComparisonResult, Id, Model } from '../../app/engine/contract.ts'
import { useStudio } from '../../app/state/studioContext.ts'
import { currentKeys, displayModel, isStale, validatedModel } from '../../app/state/studioState.ts'
import { t } from '../../app/strings.ts'
import { findExample } from '../../examples/index.ts'
import { AnalysisGate } from '../shared/AnalysisGate.tsx'
import { ErrorNotice } from '../shared/ErrorNotice.tsx'
import { NoDocumentState } from '../shared/NoDocumentState.tsx'
import { Badge, Button, Callout, Panel, StageHeader } from '../ui/index.ts'
import { ComparisonResults } from './ComparisonResults.tsx'
import { InterventionList } from './InterventionList.tsx'
import '../shared/shared.css'
import './realities.css'

/** Which variable to draw: the user's pick, else the first objective's, else the first with a series. */
function chosenVariable(inspected: Id | null, model: Model, comparison: ComparisonResult): Id {
  const has = (id: Id | null | undefined): id is Id => id !== null && id !== undefined && id in comparison.baseline.series
  if (has(inspected)) return inspected
  const objectiveVariable = model.objectives[0]?.variable
  if (has(objectiveVariable)) return objectiveVariable
  return Object.keys(comparison.baseline.series)[0] ?? ''
}

/** Render the Parallel Realities workspace. Takes no props: everything comes from the studio. */
export function RealitiesStage() {
  const { state, engine, actions } = useStudio()
  const model = displayModel(state)
  const valid = validatedModel(state)
  const stale = isStale(state.comparison, currentKeys(state).comparison)
  const example = state.document?.source.kind === 'example' ? findExample(state.document.source.exampleId) : undefined
  const knownIds = new Set(model?.interventions.map((entry) => entry.id))
  const featured = (example?.featuredSelections ?? []).filter((entry) =>
    entry.interventionIds.every((id) => knownIds.has(id)),
  )

  if (!model) {
    return (
      <div className="be-stack">
        <StageHeader stage="realities" />
        <NoDocumentState onGoToOracle={() => actions.openStage('oracle')} />
      </div>
    )
  }

  return (
    <div className="be-stack">
      <StageHeader stage="realities" />
      <div className="be-workspace be-workspace--split">
        <div className="be-workspace__side">
          <Panel
            title={t('realities.interventions.title')}
            subtitle={t('realities.interventions.subtitle')}
            actions={
              <Badge tone={state.selection.length > 0 ? 'amber' : 'neutral'}>
                {state.selection.length > 0
                  ? t('realities.selection.count', { count: state.selection.length })
                  : t('realities.selection.none')}
              </Badge>
            }
          >
            <div className="be-stack">
              {state.selectionError && <ErrorNotice error={state.selectionError} title={t('realities.selection.error')} />}
              <InterventionList
                model={model}
                selection={state.selection}
                onToggle={actions.toggleIntervention}
                onEdit={actions.editIntervention}
              />
              <Button variant="ghost" disabled={state.selection.length === 0} onClick={() => actions.setSelection([])}>
                {t('realities.selection.clear')}
              </Button>
            </div>
          </Panel>
          {featured.length > 0 && (
            <Panel title={t('realities.featured.title')} subtitle={t('realities.featured.hint')} tone="sunken">
              <div className="be-row">
                {featured.map((entry) => (
                  <Button key={entry.id} size="sm" onClick={() => actions.setSelection(entry.interventionIds)}>
                    {t(entry.labelKey)}
                  </Button>
                ))}
              </div>
            </Panel>
          )}
        </div>
        <div className="be-workspace__main">
          {state.selection.length === 0 && state.comparison.status === 'ready' && (
            <Callout tone="info">{t('realities.empty.selectionNote')}</Callout>
          )}
          <AnalysisGate
            capability={engine.capabilities.compare}
            hasModel={valid !== null}
            invalidError={state.validation.status === 'invalid' ? state.validation.error : null}
            slot={state.comparison}
            stale={stale}
            unavailableTitle={t('realities.unavailable.title')}
            emptyTitle={t('realities.empty.title')}
            emptyBody={t('realities.empty.body')}
            errorTitle={t('realities.error.title')}
            onRerun={() => actions.setSelection(state.selection)}
          >
            {(comparison) => (
              <ComparisonResults
                comparison={comparison}
                model={valid?.model ?? model}
                variableId={chosenVariable(state.inspectedVariableId, valid?.model ?? model, comparison)}
                onPick={actions.inspectVariable}
              />
            )}
          </AnalysisGate>
          <p className="be-prose">{t('shared.conditional')}</p>
        </div>
      </div>
    </div>
  )
}
