/**
 * SelectedCandidate: the best candidate among those searched, or the "none feasible" case.
 *
 * What: the engine's `selected` candidate (interventions by label, own cost, objective
 * value, spread when present), a button that applies it to the studio selection, and the
 * runner-up statement built from the engine's `runnerUp` fields.
 * Why: this is the headline of the search, so its wording is careful: it is the best among
 * the enumerated candidates for the stated seed and runs, never a global optimum. The
 * runner-up wording follows the engine's `distinguishable` flag and `interval95`; nothing is
 * recomputed here. Only the candidate's own cost is shown (no sums are made).
 */
import type { CandidateRecord, Id, Model, OptimizationResult } from '../../app/engine/contract.ts'
import { t } from '../../app/strings.ts'
import { formatCents, formatQuantity, formatSigned } from '../../app/view/format.ts'
import { variableLabel, variableUnit } from '../shared/modelLabels.ts'
import { Button, Callout, Panel, StatTile } from '../ui/index.ts'
import { interventionNames } from './optimizerRules.ts'
import './weaver.css'

export interface SelectedCandidateProps {
  readonly result: OptimizationResult
  readonly model: Model
  readonly onApply: (ids: readonly Id[]) => void
}

function RunnerUp({ result, model }: { result: OptimizationResult; model: Model }) {
  const runnerUp = result.runnerUp
  if (!runnerUp) return null
  const record: CandidateRecord | undefined = result.candidates.find((entry) => entry.index === runnerUp.index)
  const { interval95, standardError } = runnerUp
  const verdictKey =
    interval95 === null
      ? 'weaver.runnerUp.noInterval'
      : runnerUp.distinguishable
        ? 'weaver.runnerUp.distinguishable'
        : 'weaver.runnerUp.notDistinguishable'
  return (
    <section className="be-stack" aria-labelledby="be-runnerup-title">
      <h3 className="be-subhead" id="be-runnerup-title">
        {t('weaver.runnerUp.title')}
      </h3>
      <p className="be-prose">
        {t('weaver.runnerUp.candidate', { index: runnerUp.index })}
        {record ? `: ${interventionNames(model, record.interventionIds)}` : ''}
      </p>
      <p className="be-prose be-numeric">
        {interval95 !== null && standardError !== null
          ? t('weaver.runnerUp.stats', {
              mean: formatSigned(runnerUp.meanDifference),
              se: formatQuantity(standardError),
              lower: formatSigned(interval95.lower),
              upper: formatSigned(interval95.upper),
            })
          : t('weaver.runnerUp.statsNoSe', { mean: formatSigned(runnerUp.meanDifference) })}
      </p>
      <Callout tone={runnerUp.distinguishable && interval95 !== null ? 'success' : 'info'}>{t(verdictKey)}</Callout>
    </section>
  )
}

/**
 * Render the headline result of the search.
 * @param props the engine result, the model for labels and the apply handler
 * @returns the selected candidate card, or the no-feasible-candidate notice
 */
export function SelectedCandidate({ result, model, onApply }: SelectedCandidateProps) {
  const selected = result.selected
  if (selected === null) {
    return (
      <Callout tone="warning" title={t('weaver.infeasible.title')}>
        <p>{t('weaver.infeasible.body')}</p>
      </Callout>
    )
  }
  const objective = model.objectives.find((entry) => entry.id === result.objectiveId)
  const unit = objective ? variableUnit(model, objective.variable) : ''
  return (
    <Panel title={t('weaver.selected.title')} tone="raised">
      <div className="be-stack">
        <div>
          <p className="be-stat__label">{t('weaver.selected.interventions')}</p>
          <p className="be-selected__names">{interventionNames(model, selected.interventionIds)}</p>
        </div>
        <div className="be-objective__tiles">
          <StatTile label={t('weaver.selected.cost')} value={formatCents(selected.costCents)} tone="amber" />
          <StatTile
            label={t('weaver.selected.objective')}
            value={formatQuantity(selected.objective)}
            unit={unit}
            caption={objective ? variableLabel(model, objective.variable) : result.objectiveId}
          />
        </div>
        {selected.spread && (
          <p className="be-prose be-numeric">
            {t('weaver.selected.spread', {
              low: formatQuantity(selected.spread.p05),
              high: formatQuantity(selected.spread.p95),
            })}
          </p>
        )}
        <div>
          <Button variant="primary" onClick={() => onApply(selected.interventionIds)}>
            {t('weaver.selected.apply')}
          </Button>
          <p className="be-prose">{t('weaver.selected.applyHint')}</p>
        </div>
        <RunnerUp result={result} model={model} />
      </div>
    </Panel>
  )
}
