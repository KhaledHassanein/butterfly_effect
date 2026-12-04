/**
 * WeaverResults: everything shown when an optimisation is ready.
 *
 * What: the honesty note, the selected candidate with runner-up, the cost/objective frontier
 * chart, ranking and rejected tables, cap diagnostics, exports and provenance.
 * Why: groups the ready-state content so WeaverStage only chooses between states. The
 * highlighted candidate is shared by the chart and the ranking table so the two stay in step.
 */
import { useState } from 'react'
import type { Id, Model, OptimizationResult } from '../../app/engine/contract.ts'
import { downloadText, optimizationToCsv, toResultJson } from '../../app/state/exporters.ts'
import { t } from '../../app/strings.ts'
import { formatCents } from '../../app/view/format.ts'
import { FrontierChart } from '../charts/FrontierChart.tsx'
import { metricLabel, variableLabel, variableUnit } from '../shared/modelLabels.ts'
import { ProvenanceLine } from '../shared/ProvenanceLine.tsx'
import { Button, Callout, Panel } from '../ui/index.ts'
import { CapsPanel } from './CapsPanel.tsx'
import { RankingTables } from './RankingTables.tsx'
import { SelectedCandidate } from './SelectedCandidate.tsx'
import './weaver.css'

const CSV_FILE = 'butterfly-effect-candidates.csv'
const JSON_FILE = 'butterfly-effect-optimization.json'

export interface WeaverResultsProps {
  readonly result: OptimizationResult
  readonly model: Model
  readonly onApply: (ids: readonly Id[]) => void
}

/**
 * Render a ready optimisation result.
 * @param props the engine result, the model for labels and the apply handler
 * @returns the result panels
 */
export function WeaverResults({ result, model, onApply }: WeaverResultsProps) {
  const [highlighted, setHighlighted] = useState<number | undefined>(undefined)
  const objective = model.objectives.find((entry) => entry.id === result.objectiveId)
  const objectiveText = objective ? metricLabel(model, objective) : result.objectiveId
  return (
    <div className="be-stack">
      <Callout tone="assumption" title={t('weaver.honesty.title')}>
        <p>{t('weaver.honesty.body')}</p>
        <p className="be-numeric">
          {t('weaver.result.context', {
            metric: objectiveText,
            direction: t(`shared.direction.${result.direction}`),
            budget: formatCents(result.budgetCents),
            mode: t(`weaver.mode.${result.mode}`),
          })}
        </p>
      </Callout>
      <SelectedCandidate result={result} model={model} onApply={onApply} />
      <Panel title={t('weaver.frontier.title')} subtitle={t('weaver.frontier.subtitle')}>
        <FrontierChart
          result={result}
          objectiveLabel={objective ? variableLabel(model, objective.variable) : result.objectiveId}
          unit={objective ? variableUnit(model, objective.variable) : ''}
          onSelectCandidate={setHighlighted}
          {...(highlighted === undefined ? {} : { highlightedIndex: highlighted })}
        />
      </Panel>
      <RankingTables result={result} model={model} highlightedIndex={highlighted} onHighlight={setHighlighted} />
      <CapsPanel caps={result.caps} />
      <Panel title={t('common.export')} tone="sunken">
        <div className="be-stack">
          <div className="be-row">
            <Button onClick={() => downloadText(CSV_FILE, optimizationToCsv(result), 'text/csv')}>
              {t('weaver.export.csv')}
            </Button>
            <Button onClick={() => downloadText(JSON_FILE, toResultJson('optimization', result), 'application/json')}>
              {t('weaver.export.json')}
            </Button>
          </div>
          <ProvenanceLine
            fingerprint={result.modelFingerprint}
            {...(result.seed === undefined ? {} : { seed: result.seed })}
            {...(result.runs === undefined ? {} : { runs: result.runs })}
            {...(result.rngVersion === undefined ? {} : { rngVersion: result.rngVersion })}
            selection={result.selected?.interventionIds ?? []}
          />
        </div>
      </Panel>
    </div>
  )
}
