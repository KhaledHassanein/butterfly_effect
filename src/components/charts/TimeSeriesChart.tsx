/**
 * TimeSeriesChart and BaselineSeriesChart: engine series drawn as lines over ticks.
 *
 * What: baseline (solid violet) against scenario (dashed amber with markers) for one
 * variable, with an optional panel of the engine's own `delta` series as neutral bars;
 * and a single-series version for a baseline-only run.
 *
 * Why: this is the main "what changes if I decide X" view. It reads series straight from
 * `ComparisonResult` / `SimulationResult`; the difference panel uses `comparison.delta`,
 * it is never subtracted here. Bars are neutral because whether a change is good depends
 * on the objective, which the chart does not know. If a series is missing, nothing is drawn.
 */
import { useMemo } from 'react'
import type { ComparisonResult, Id, SimulationResult } from '../../app/engine/contract.ts'
import { t } from '../../app/strings.ts'
import { alignedSeries } from '../../app/view/chartModels.ts'
import { EChart } from './EChart.tsx'
import { readChartTheme } from './chartTheme.ts'
import { buildLineOption, type LineSpec } from './lineOption.ts'

const HEIGHT_SINGLE_PANEL = 340
const HEIGHT_WITH_DELTA = 500

export interface TimeSeriesChartProps {
  readonly comparison: ComparisonResult
  readonly variableId: Id
  readonly variableLabel: string
  readonly unit: string
  readonly timeUnitLabel: string
  /** Show the engine's delta series as bars under the lines. */
  readonly showDelta?: boolean
  readonly describedBy?: string
}

/**
 * Baseline versus scenario line chart for one variable.
 * @param props engine comparison, the variable to show and its display text
 * @returns the chart, or null when either series is missing from the comparison
 */
export function TimeSeriesChart({
  comparison,
  variableId,
  variableLabel,
  unit,
  timeUnitLabel,
  showDelta = false,
  describedBy,
}: TimeSeriesChartProps) {
  const baselineValues = comparison.baseline.series[variableId]
  const scenarioValues = comparison.scenario.series[variableId]
  const deltaValues = showDelta ? comparison.delta[variableId] : undefined
  const ticks = comparison.baseline.ticks

  const option = useMemo(() => {
    if (baselineValues === undefined || scenarioValues === undefined) return null
    const baseline = alignedSeries(ticks, baselineValues)
    const scenario = alignedSeries(ticks, scenarioValues)
    const lines: LineSpec[] = [
      { name: t('chart.series.baseline'), values: baseline.values, tone: 'baseline' },
      { name: t('chart.series.scenario'), values: scenario.values, tone: 'scenario' },
    ]
    const delta = deltaValues === undefined ? undefined : alignedSeries(ticks, deltaValues).values
    return buildLineOption({
      theme: readChartTheme(),
      labels: baseline.labels,
      lines,
      ...(delta === undefined ? {} : { delta }),
      variableLabel,
      unit,
      timeUnitLabel,
    })
  }, [baselineValues, scenarioValues, deltaValues, ticks, variableLabel, unit, timeUnitLabel])

  if (option === null) return null
  const hasDelta = deltaValues !== undefined
  const ariaLabel = t(hasDelta ? 'chart.timeSeries.deltaAria' : 'chart.timeSeries.aria', {
    variable: variableLabel,
    unit,
    count: ticks.length,
  })
  return (
    <figure className="chart-figure">
      <EChart
        option={option}
        ariaLabel={ariaLabel}
        height={hasDelta ? HEIGHT_WITH_DELTA : HEIGHT_SINGLE_PANEL}
        {...(describedBy === undefined ? {} : { describedBy })}
      />
      <figcaption className="chart-note">{t('chart.note.conditional')}</figcaption>
    </figure>
  )
}

export interface BaselineSeriesChartProps {
  readonly result: SimulationResult
  readonly variableId: Id
  readonly variableLabel: string
  readonly unit: string
  readonly timeUnitLabel: string
  readonly describedBy?: string
}

/**
 * Single-series line chart for one simulated run.
 * @param props engine simulation result and display text
 * @returns the chart, or null when the variable is not in the result
 */
export function BaselineSeriesChart({
  result,
  variableId,
  variableLabel,
  unit,
  timeUnitLabel,
  describedBy,
}: BaselineSeriesChartProps) {
  const values = result.series[variableId]
  const ticks = result.ticks

  const option = useMemo(() => {
    if (values === undefined) return null
    const aligned = alignedSeries(ticks, values)
    return buildLineOption({
      theme: readChartTheme(),
      labels: aligned.labels,
      lines: [{ name: t('chart.series.baseline'), values: aligned.values, tone: 'baseline' }],
      variableLabel,
      unit,
      timeUnitLabel,
    })
  }, [values, ticks, variableLabel, unit, timeUnitLabel])

  if (option === null) return null
  return (
    <figure className="chart-figure">
      <EChart
        option={option}
        ariaLabel={t('chart.baselineSeries.aria', { variable: variableLabel, unit, count: ticks.length })}
        height={HEIGHT_SINGLE_PANEL}
        {...(describedBy === undefined ? {} : { describedBy })}
      />
      <figcaption className="chart-note">{t('chart.note.conditional')}</figcaption>
    </figure>
  )
}
