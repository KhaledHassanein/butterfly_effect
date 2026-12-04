/**
 * BreachSection: how often each breach question was answered "yes" across simulated runs.
 *
 * What: for every threshold the engine reported, a BreachChart (one bar per scenario) and a
 * table of breaches, valid runs, the share and the engine's Wilson 95% interval.
 * Why: a share is only meaningful with its sampling uncertainty, and both come from the
 * engine. "Interval" is the right word here because it describes how well the sampled runs
 * pin down the share; it says nothing about the real world.
 */
import type { BreachEstimate, BreachThreshold, Model, ScenarioStudy } from '../../app/engine/contract.ts'
import { BASELINE_SCENARIO_ID } from '../../app/state/studioState.ts'
import { t } from '../../app/strings.ts'
import { formatCount, formatQuantity, formatShare } from '../../app/view/format.ts'
import { BreachChart, type BreachRow } from '../charts/BreachChart.tsx'
import { aggregateLabel, variableLabel } from '../shared/modelLabels.ts'
import { DataTable, Panel } from '../ui/index.ts'
import { scenarioName } from './studyRules.ts'
import './futures.css'

export interface BreachSectionProps {
  readonly model: Model
  readonly scenarios: readonly ScenarioStudy[]
  /** The questions currently set; used only to word each question. */
  readonly thresholds: readonly BreachThreshold[]
}

/** Word a question, falling back to its id when it has since been removed from the settings. */
function questionText(model: Model, threshold: BreachThreshold | undefined, id: string): string {
  if (!threshold) return id
  return t('futures.thresholds.sentence', {
    variable: variableLabel(model, threshold.variable),
    aggregate: aggregateLabel(threshold.aggregate),
    operator: t(`futures.op.${threshold.op}`),
    value: formatQuantity(threshold.value),
  })
}

/**
 * Render the breach estimates.
 * @param props the model, every scenario of the study and the current questions
 * @returns the panel (with a note when no question was set)
 */
export function BreachSection({ model, scenarios, thresholds }: BreachSectionProps) {
  const ids = [...new Set(scenarios.flatMap((scenario) => scenario.breaches.map((entry) => entry.thresholdId)))]
  return (
    <Panel title={t('futures.breach.title')} subtitle={t('futures.breach.subtitle')}>
      <div className="be-stack">
        {ids.length === 0 && <p className="be-prose">{t('futures.breach.none')}</p>}
        {ids.map((id) => {
          const question = questionText(model, thresholds.find((entry) => entry.id === id), id)
          const rows = scenarios.flatMap((scenario) => {
            const estimate = scenario.breaches.find((entry) => entry.thresholdId === id)
            return estimate ? [{ scenario, estimate }] : []
          })
          const chartRows: BreachRow[] = rows.map(({ scenario, estimate }) => ({
            id: `${id}:${scenario.scenarioId}`,
            label: question,
            tone: scenario.scenarioId === BASELINE_SCENARIO_ID ? 'baseline' : 'scenario',
            estimate,
          }))
          return (
            <section key={id} className="be-stack" aria-label={question}>
              <h3 className="be-subhead">{question}</h3>
              <BreachChart rows={chartRows} />
              <DataTable
                caption={t('futures.breach.caption', { question })}
                rows={rows}
                rowKey={(row) => row.scenario.scenarioId}
                emptyText={t('common.table.empty')}
                columns={[
                  { key: 'scenario', header: t('futures.breach.row'), render: (row) => scenarioName(row.scenario.scenarioId) },
                  { key: 'breaches', header: t('futures.breach.breaches'), align: 'end', render: (row) => formatCount(row.estimate.breaches) },
                  { key: 'valid', header: t('futures.breach.validRuns'), align: 'end', render: (row) => formatCount(row.estimate.validRuns) },
                  { key: 'share', header: t('futures.breach.share'), align: 'end', render: (row) => formatShare(row.estimate.probability) },
                  { key: 'interval', header: t('futures.breach.interval'), align: 'end', render: (row) => intervalText(row.estimate) },
                ]}
              />
            </section>
          )
        })}
      </div>
    </Panel>
  )
}

function intervalText(estimate: BreachEstimate): string {
  return t('futures.breach.intervalValue', {
    lower: formatShare(estimate.wilson95.lower),
    upper: formatShare(estimate.wilson95.upper),
  })
}
