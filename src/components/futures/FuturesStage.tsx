/**
 * FuturesStage: the "Thousand Futures" workspace.
 *
 * What: study settings (seed, runs, breach questions), run controls, and the engine's
 * Monte Carlo results with their provenance.
 * Why: shows how much the answer depends on uncertain inputs. The view reads studio state
 * and calls actions; every statistic on screen is a field of the engine's result. A spread
 * is "the simulated 5th to 95th percentile range under the model's assumptions".
 */
import { useStudio } from '../../app/state/studioContext.ts'
import { currentKeys, displayModel, isStale, validatedModel } from '../../app/state/studioState.ts'
import { t } from '../../app/strings.ts'
import { AnalysisGate } from '../shared/AnalysisGate.tsx'
import { NoDocumentState } from '../shared/NoDocumentState.tsx'
import { RunControls } from '../shared/RunControls.tsx'
import { Callout, StageHeader } from '../ui/index.ts'
import { FuturesResults } from './FuturesResults.tsx'
import { StudySettingsPanel } from './StudySettingsPanel.tsx'
import { isRunsValid, isSeedValid } from './studyRules.ts'
import { ThresholdEditor } from './ThresholdEditor.tsx'
import '../shared/shared.css'
import './futures.css'

/** Render the Thousand Futures workspace. Takes no props: everything comes from the studio. */
export function FuturesStage() {
  const { state, engine, actions } = useStudio()
  const model = displayModel(state)
  const valid = validatedModel(state)
  if (!model) {
    return (
      <div className="be-stack">
        <StageHeader stage="futures" />
        <NoDocumentState onGoToOracle={() => actions.openStage('oracle')} />
      </div>
    )
  }

  const slot = state.monteCarlo
  const stale = isStale(slot, currentKeys(state).monteCarlo)
  const capability = engine.capabilities.monteCarlo
  const disabledReason = !capability
    ? t('shared.unavailable.reason')
    : valid === null
      ? t('futures.run.disabledNoModel')
      : !isSeedValid(state.study.seed)
        ? t('futures.run.disabledSeed')
        : !isRunsValid(state.study.runs)
          ? t('futures.run.disabledRuns')
          : undefined

  return (
    <div className="be-stack">
      <StageHeader stage="futures" />
      <div className="be-workspace be-workspace--split">
        <div className="be-workspace__side">
          <StudySettingsPanel model={model} study={state.study} onChange={actions.setStudy} />
          <ThresholdEditor
            model={model}
            thresholds={state.study.thresholds}
            onChange={(thresholds) => actions.setStudy({ thresholds })}
          />
          <Callout tone="info">
            {state.selection.length > 0
              ? t('futures.scenarios.note.withSelection', { selection: state.selection.join(', ') })
              : t('futures.scenarios.note.noSelection')}
          </Callout>
          <RunControls
            status={slot.status === 'running' ? 'running' : 'idle'}
            progress={slot.status === 'running' ? slot.progress : null}
            progressLabel={t('futures.running.label')}
            runLabel={t('futures.run.label')}
            onRun={actions.runMonteCarlo}
            onCancel={actions.cancelMonteCarlo}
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
            unavailableTitle={t('futures.unavailable.title')}
            emptyTitle={t('futures.empty.title')}
            emptyBody={t('futures.empty.body')}
            errorTitle={t('futures.error.title')}
            runningText={t('futures.running.label')}
            onRerun={actions.runMonteCarlo}
            rerunLabel={t('futures.run.label')}
            rerunDisabled={disabledReason !== undefined}
          >
            {(result) => <FuturesResults result={result} model={valid?.model ?? model} thresholds={state.study.thresholds} />}
          </AnalysisGate>
          <p className="be-prose">{t('shared.conditional')}</p>
        </div>
      </div>
    </div>
  )
}
