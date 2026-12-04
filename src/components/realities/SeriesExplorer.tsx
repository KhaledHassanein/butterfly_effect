/**
 * SeriesExplorer: pick a variable and see baseline against scenario over time.
 *
 * What: a grouped variable picker, the TimeSeriesChart with an optional difference panel,
 * and the same series as an accessible table (tick, baseline, scenario, engine delta).
 * Why: the chart is for seeing, the table is for reading exact values and for assistive
 * technology. Every number is a field of the engine's `ComparisonResult`; rows are only
 * reshaped (series index to tick), never computed.
 */
import { useState } from 'react'
import type { ComparisonResult, Id, Model, VariableType } from '../../app/engine/contract.ts'
import { t } from '../../app/strings.ts'
import { formatQuantity, formatSigned } from '../../app/view/format.ts'
import { TimeSeriesChart } from '../charts/TimeSeriesChart.tsx'
import { DataTable, Field, Panel, Toggle } from '../ui/index.ts'
import './realities.css'

const TYPE_ORDER: readonly VariableType[] = ['state', 'derived', 'parameter']

export interface SeriesExplorerProps {
  readonly comparison: ComparisonResult
  readonly model: Model
  readonly variableId: Id
  readonly onPick: (id: Id) => void
}

interface SeriesRow {
  readonly tick: number
  readonly baseline: number | undefined
  readonly scenario: number | undefined
  readonly delta: number | undefined
}

/**
 * Render the variable picker, chart and data table.
 * @param props the engine comparison, the model, the chosen variable id and a pick handler
 * @returns the panel
 */
export function SeriesExplorer({ comparison, model, variableId, onPick }: SeriesExplorerProps) {
  const [showDelta, setShowDelta] = useState(false)
  const available = new Set(Object.keys(comparison.baseline.series))
  const variable = model.variables.find((entry) => entry.id === variableId)
  const baseline = comparison.baseline.series[variableId]
  const scenario = comparison.scenario.series[variableId]
  const delta = comparison.delta[variableId]
  const hasSeries = variable !== undefined && baseline !== undefined && scenario !== undefined

  const rows: readonly SeriesRow[] = comparison.baseline.ticks.map((tick, index) => ({
    tick,
    baseline: baseline?.[index],
    scenario: scenario?.[index],
    delta: delta?.[index],
  }))

  return (
    <Panel title={t('realities.chart.title')} subtitle={t('realities.chart.subtitle')}>
      <div className="be-stack">
        <Field label={t('realities.chart.variable')} htmlFor="be-series-variable">
          <select
            id="be-series-variable"
            className="be-select"
            value={variableId}
            onChange={(event) => onPick(event.target.value)}
          >
            {TYPE_ORDER.map((type) => {
              const members = model.variables.filter((entry) => entry.type === type && available.has(entry.id))
              return members.length === 0 ? null : (
                <optgroup key={type} label={t(`shared.type.${type}`)}>
                  {members.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.label}
                    </option>
                  ))}
                </optgroup>
              )
            })}
          </select>
        </Field>
        <Toggle
          id="be-series-delta"
          checked={showDelta}
          onChange={setShowDelta}
          label={t('realities.chart.showDifference')}
        />
        {hasSeries ? (
          <TimeSeriesChart
            comparison={comparison}
            variableId={variableId}
            variableLabel={variable.label}
            unit={variable.unit}
            timeUnitLabel={model.timeStep.unit}
            showDelta={showDelta}
          />
        ) : (
          <p className="be-prose">{t('realities.chart.noVariable')}</p>
        )}
        <details className="be-details">
          <summary>{t('realities.table.summary')}</summary>
          <DataTable
            caption={t('realities.table.caption', { variable: variable?.label ?? variableId })}
            rows={rows}
            rowKey={(row) => String(row.tick)}
            emptyText={t('realities.table.empty')}
            columns={[
              { key: 'tick', header: t('realities.table.tick'), render: (row) => row.tick },
              { key: 'baseline', header: t('realities.table.baseline'), align: 'end', render: (row) => formatQuantity(row.baseline) },
              { key: 'scenario', header: t('realities.table.scenario'), align: 'end', render: (row) => formatQuantity(row.scenario) },
              { key: 'delta', header: t('realities.table.delta'), align: 'end', render: (row) => formatSigned(row.delta) },
            ]}
          />
        </details>
      </div>
    </Panel>
  )
}
