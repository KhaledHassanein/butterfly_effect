/**
 * WeaverStage: the "Fate Weaver" workspace.
 *
 * What: optimiser settings, run controls, and the engine's search result (best candidate
 * among those searched, frontier, ranking, rejections, caps, provenance).
 * Why: shows which combination of interventions the search found best within a budget. It
 * reads studio state and calls actions; every number is a field of the engine's result.
 * The result is the best among the enumerated candidates, never a global optimum.
 */
import { useStudio } from '../../app/state/studioContext.ts'
import { currentKeys, displayModel, isStale, validatedModel } from '../../app/state/studioState.ts'
import { t } from '../../app/strings.ts'
import { AnalysisGate } from '../shared/AnalysisGate.tsx'
import { NoDocumentState } from '../shared/NoDocumentState.tsx'
import { RunControls } from '../shared/RunControls.tsx'
import { StageHeader } from '../ui/index.ts'
import { OptimizerSettingsPanel } from './OptimizerSettingsPanel.tsx'
import { modelBudgetCents, tickedCount } from './optimizerRules.ts'
import { WeaverResults } from './WeaverResults.tsx'
import '../shared/shared.css'
import './weaver.css'

/** Render the Fate Weaver workspace. Takes no props: everything comes from the studio. */
export function WeaverStage() {
  const { state, engine, actions } = useStudio()
  const model = displayModel(state)
  const valid = validatedModel(state)
  if (!model) {
    return (
      <div className="be-stack">
        <StageHeader stage="weaver" />
        <NoDocumentState onGoToOracle={() => actions.openStage('oracle')} />
      </div>
    )
  }

  const slot = state.optimization
  const stale = isStale(slot, currentKeys(state).optimization)
  const capability = engine.capabilities.optimize
  const budgetCents = state.optimizer.budgetCents ?? modelBudgetCents(model) ?? 0
  const disabledReason = !capability
    ? t('shared.unavailable.reason')
    : valid === null
      ? t('futures.run.disabledNoModel')
      : model.objectives.length === 0
        ? t('weaver.run.disabledNoObjective')
        : tickedCount(model, state.optimizer) === 0
          ? t('weaver.run.disabledNoCandidates')
          : !(budgetCents >= 0)
            ? t('weaver.budget.error')
            : undefined

  return (
    <div className="be-stack">
      <StageHeader stage="weaver" />
      <div className="be-workspace be-workspace--split">
        <div className="be-workspace__side">
          <OptimizerSettingsPanel
            model={model}
            optimizer={state.optimizer}
            study={state.study}
            onChange={actions.setOptimizer}
          />
          <RunControls
            status={slot.status === 'running' ? 'running' : 'idle'}
            progress={slot.status === 'running' ? slot.progress : null}
            progressLabel={t('weaver.running.label')}
            runLabel={t('weaver.run.label')}
            onRun={actions.runOptimization}
            onCancel={actions.cancelOptimization}
            disabled={disabledReason !== undefined}
            {...(disabledReason === undefined ? {} : { disabledReason })}
          />
        </div>
        <div className="be-workspace__main">
          <AnalysisGate
            capability={capability}
            hasModel={valid !== null}
            invalidError={state.validation.status === 'invalid' ? state.validation.error : null}
            slot={slot}
            stale={stale}
            unavailableTitle={t('weaver.unavailable.title')}
            emptyTitle={t('weaver.empty.title')}
            emptyBody={t('weaver.empty.body')}
            errorTitle={t('weaver.error.title')}
            runningText={t('weaver.running.label')}
            onRerun={actions.runOptimization}
            rerunLabel={t('weaver.run.label')}
            rerunDisabled={disabledReason !== undefined}
          >
            {(result) => (
              <WeaverResults
                result={result}
                model={valid?.model ?? model}
                onApply={(ids) => {
                  actions.setSelection(ids)
                  actions.openStage('realities')
                }}
              />
            )}
          </AnalysisGate>
          <p className="be-prose">{t('shared.conditional')}</p>
        </div>
      </div>
    </div>
  )
}
