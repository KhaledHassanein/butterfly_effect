/**
 * MetricSection: the simulated spread of one metric across scenarios.
 *
 * What: a QuantileRangeChart with one row per scenario, a summary table of the engine's
 * `MetricSummary` fields, and a table of the engine's paired difference from the baseline.
 * Why: the chart shows spread; the tables give exact numbers. Every figure is an engine
 * field (nothing is derived here). The range is called "simulated 5th to 95th percentile
 * range under the model's assumptions", never a confidence interval.
 */
import type { MetricSummary, Model, ScenarioStudy } from '../../app/engine/contract.ts'
import { BASELINE_SCENARIO_ID } from '../../app/state/studioState.ts'
import { t } from '../../app/strings.ts'
import { formatCount, formatQuantity, formatSigned } from '../../app/view/format.ts'
import { QuantileRangeChart, type QuantileRow } from '../charts/QuantileRangeChart.tsx'
import { metricLabel, variableUnit } from '../shared/modelLabels.ts'
import { DataTable, Panel } from '../ui/index.ts'
import { scenarioName } from './studyRules.ts'
import './futures.css'

interface Row {
  readonly scenario: ScenarioStudy
  readonly summary: MetricSummary
}

export interface MetricSectionProps {
  readonly model: Model
  readonly scenarios: readonly ScenarioStudy[]
  /** The metric, as the baseline scenario lists it. */
  readonly metric: MetricSummary['metric']
}

/**
 * Render one metric's chart and tables.
 * @param props the model for labels, every scenario of the study and the metric to show
 * @returns the panel, or null when no scenario has this metric
 */
export function MetricSection({ model, scenarios, metric }: MetricSectionProps) {
  const rows: Row[] = scenarios.flatMap((scenario) => {
    const summary = scenario.metrics.find(
      (entry) => entry.metric.variable === metric.variable && entry.metric.aggregate === metric.aggregate,
    )
    return summary ? [{ scenario, summary }] : []
  })
  if (rows.length === 0) return null
  const label = metricLabel(model, metric)
  const unit = variableUnit(model, metric.variable)
  const chartRows: QuantileRow[] = rows.map(({ scenario, summary }) => ({
    id: scenario.scenarioId,
    label,
    tone: scenario.scenarioId === BASELINE_SCENARIO_ID ? 'baseline' : 'scenario',
    summary,
  }))
  const paired = rows.filter((row) => row.summary.pairedDifference !== undefined)
  return (
    <Panel title={t('futures.metric.title', { metric: label })} subtitle={t('futures.metric.subtitle')}>
      <div className="be-stack">
        <QuantileRangeChart rows={chartRows} unit={unit} />
        <DataTable
          caption={t('futures.summary.caption', { metric: label })}
          rows={rows}
          rowKey={(row) => row.scenario.scenarioId}
          emptyText={t('common.table.empty')}
          columns={[
            { key: 'scenario', header: t('futures.summary.scenario'), render: (row) => scenarioName(row.scenario.scenarioId) },
            { key: 'valid', header: t('futures.summary.validRuns'), align: 'end', render: (row) => formatCount(row.summary.validRuns) },
            { key: 'mean', header: t('futures.summary.mean'), align: 'end', render: (row) => formatQuantity(row.summary.mean) },
            { key: 'sd', header: t('futures.summary.sd'), align: 'end', render: (row) => formatQuantity(row.summary.sd) },
            { key: 'se', header: t('futures.summary.se'), align: 'end', render: (row) => formatQuantity(row.summary.se) },
            { key: 'min', header: t('futures.summary.min'), align: 'end', render: (row) => formatQuantity(row.summary.min) },
            { key: 'p05', header: t('futures.summary.p05'), align: 'end', render: (row) => formatQuantity(row.summary.quantiles.p05) },
            { key: 'p50', header: t('futures.summary.p50'), align: 'end', render: (row) => formatQuantity(row.summary.quantiles.p50) },
            { key: 'p95', header: t('futures.summary.p95'), align: 'end', render: (row) => formatQuantity(row.summary.quantiles.p95) },
            { key: 'max', header: t('futures.summary.max'), align: 'end', render: (row) => formatQuantity(row.summary.max) },
          ]}
        />
        {paired.length > 0 && (
          <div>
            <h3 className="be-subhead">{t('futures.paired.title')}</h3>
            <DataTable
              caption={t('futures.paired.caption', { metric: label })}
              rows={paired}
              rowKey={(row) => row.scenario.scenarioId}
              emptyText={t('common.table.empty')}
              columns={[
                { key: 'scenario', header: t('futures.summary.scenario'), render: (row) => scenarioName(row.scenario.scenarioId) },
                { key: 'mean', header: t('futures.paired.mean'), align: 'end', render: (row) => formatSigned(row.summary.pairedDifference?.mean) },
                { key: 'se', header: t('futures.paired.se'), align: 'end', render: (row) => formatQuantity(row.summary.pairedDifference?.se) },
                { key: 'runs', header: t('futures.paired.runs'), align: 'end', render: (row) => formatCount(row.summary.pairedDifference?.pairedRuns ?? 0) },
              ]}
            />
          </div>
        )}
      </div>
    </Panel>
  )
}
