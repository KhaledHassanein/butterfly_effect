/**
 * QuantileRangeChart: a horizontal interval plot of Monte Carlo metric summaries.
 *
 * What: one row per scenario. A bar spans the simulated 5th to 95th percentile range,
 * a line marks the median, a diamond marks the mean, thin whiskers reach the lowest and
 * highest simulated value. Every mark is a field of the engine's `MetricSummary`.
 *
 * Why: it shows spread without pretending to know the shape of the distribution. The
 * engine keeps no per-run values, so nothing here is a histogram or a density. The range
 * is described as simulated under the model's assumptions, never as a confidence
 * interval or a forecast. A hidden data table gives screen-reader users the same numbers.
 */
import { useMemo } from 'react'
import type { MetricSummary } from '../../app/engine/contract.ts'
import { t } from '../../app/strings.ts'
import { escapeHtml, formatNumber, intervalTuple } from '../../app/view/chartModels.ts'
import { ChartLegend, type LegendItem } from './ChartLegend.tsx'
import { EChart } from './EChart.tsx'
import {
  DASH_PATTERN,
  categoryAxisStyle,
  readChartTheme,
  textStyle,
  tooltipStyle,
  valueAxisStyle,
} from './chartTheme.ts'

/** One row of the plot. */
export interface QuantileRow {
  readonly id: string
  readonly label: string
  readonly tone: 'baseline' | 'scenario'
  readonly summary: MetricSummary
}

export interface QuantileRangeChartProps {
  readonly rows: readonly QuantileRow[]
  readonly unit: string
  readonly describedBy?: string
}

const ROW_HEIGHT_PX = 64
const CHART_CHROME_PX = 96
const BAND_FRACTION = 0.42
const BAR_MAX_PX = 26
const MEAN_RADIUS_PX = 6
const CAP_FRACTION = 0.3
const RANGE_FILL_OPACITY = 0.5
const SCENARIO_FILL_OPACITY = 0.28

interface RenderApi {
  value(dimension: number): number
  coord(point: readonly number[]): number[]
  size(point: readonly number[]): number[]
}

function rowText(row: QuantileRow): string {
  return t('chart.row.label', { label: row.label, tone: t(`chart.tone.${row.tone}`) })
}

/**
 * Interval plot for engine metric summaries.
 * @param props rows and the unit of the metric
 * @returns the chart with legend and a hidden data table, or null when there are no rows
 */
export function QuantileRangeChart({ rows, unit, describedBy }: QuantileRangeChartProps) {
  const option = useMemo(() => {
    if (rows.length === 0) return null
    const theme = readChartTheme()
    const renderItem = (params: { dataIndex: number }, api: RenderApi) => {
      const row = rows[params.dataIndex]
      if (row === undefined) return { type: 'group', children: [] }
      const at = (dimension: number) => api.coord([api.value(dimension), api.value(0)])
      const yCentre = at(1)[1]
      const band = api.size([0, 1])[1]
      const height = Math.min(band * BAND_FRACTION, BAR_MAX_PX)
      const [xMin, xP05, xMedian, xP95, xMax, xMean] = [1, 2, 3, 4, 5, 6].map((d) => at(d)[0])
      const isScenario = row.tone === 'scenario'
      const accent = isScenario ? theme.scenario : theme.baseline
      const cap = height * CAP_FRACTION
      const line = (x1: number, y1: number, x2: number, y2: number, stroke: string, lineWidth: number) => ({
        type: 'line',
        shape: { x1, y1, x2, y2 },
        style: { stroke, lineWidth },
      })
      return {
        type: 'group',
        children: [
          line(xMin, yCentre, xMax, yCentre, theme.textMuted, 1),
          line(xMin, yCentre - cap, xMin, yCentre + cap, theme.textMuted, 1),
          line(xMax, yCentre - cap, xMax, yCentre + cap, theme.textMuted, 1),
          {
            type: 'rect',
            shape: { x: xP05, y: yCentre - height / 2, width: xP95 - xP05, height },
            style: {
              fill: accent,
              fillOpacity: isScenario ? SCENARIO_FILL_OPACITY : RANGE_FILL_OPACITY,
              stroke: accent,
              lineWidth: 2,
              lineDash: isScenario ? [...DASH_PATTERN] : undefined,
            },
          },
          line(xMedian, yCentre - height / 2, xMedian, yCentre + height / 2, theme.text, 3),
          {
            type: 'polygon',
            shape: {
              points: [
                [xMean, yCentre - MEAN_RADIUS_PX],
                [xMean + MEAN_RADIUS_PX, yCentre],
                [xMean, yCentre + MEAN_RADIUS_PX],
                [xMean - MEAN_RADIUS_PX, yCentre],
              ],
            },
            style: { fill: theme.text, stroke: theme.panel, lineWidth: 1 },
          },
        ],
      }
    }
    const tooltipFormatter = (params: { dataIndex: number }) => {
      const row = rows[params.dataIndex]
      if (row === undefined) return ''
      const q = row.summary.quantiles
      const v = (key: 'min' | 'p05' | 'p50' | 'mean' | 'p95' | 'max', value: number) =>
        t(`chart.quantile.tooltip.${key}`, { value: formatNumber(value), unit })
      return [
        `<strong>${escapeHtml(rowText(row))}</strong>`,
        escapeHtml(t('chart.quantile.tooltip.runs', { count: row.summary.validRuns })),
        escapeHtml(v('min', row.summary.min)),
        escapeHtml(v('p05', q.p05)),
        escapeHtml(v('p50', q.p50)),
        escapeHtml(v('mean', row.summary.mean)),
        escapeHtml(v('p95', q.p95)),
        escapeHtml(v('max', row.summary.max)),
      ].join('<br/>')
    }
    return {
      textStyle: { fontFamily: theme.fontFamily },
      grid: { left: 16, right: 28, top: 12, bottom: 56, containLabel: true },
      xAxis: { ...valueAxisStyle(theme, t('chart.quantile.axis', { unit })), nameGap: 34 },
      yAxis: {
        ...categoryAxisStyle(theme, ''),
        data: rows.map((r) => r.id),
        inverse: true,
        axisLabel: { ...textStyle(theme), formatter: (_v: string, index: number) => { const r = rows[index]; return r === undefined ? '' : rowText(r) } },
      },
      tooltip: { ...tooltipStyle(theme), trigger: 'item' as const, formatter: tooltipFormatter },
      series: [
        {
          type: 'custom',
          renderItem,
          encode: { x: [1, 2, 3, 4, 5, 6], y: 0 },
          data: rows.map((r, i) => [...intervalTuple(i, r.summary)]),
        },
      ],
    }
  }, [rows, unit])

  if (option === null) return null

  const tones = new Set(rows.map((r) => r.tone))
  const legend: LegendItem[] = [
    ...(tones.has('baseline') ? [{ id: 'baseline', swatch: 'bar-baseline' as const, text: t('chart.tone.baseline') }] : []),
    ...(tones.has('scenario') ? [{ id: 'scenario', swatch: 'bar-scenario' as const, text: t('chart.tone.scenario') }] : []),
    { id: 'range', swatch: 'bar-baseline', text: t('chart.quantile.legend.range') },
    { id: 'median', swatch: 'median', text: t('chart.quantile.legend.median') },
    { id: 'mean', swatch: 'mean', text: t('chart.quantile.legend.mean') },
    { id: 'extremes', swatch: 'whisker', text: t('chart.quantile.legend.extremes') },
  ]

  return (
    <figure className="chart-figure">
      <EChart
        option={option}
        ariaLabel={t('chart.quantile.aria', { count: rows.length })}
        height={rows.length * ROW_HEIGHT_PX + CHART_CHROME_PX}
        {...(describedBy === undefined ? {} : { describedBy })}
      />
      <ChartLegend items={legend} />
      <table className="chart-sr-only">
        <caption>{t('chart.quantile.table.caption')}</caption>
        <thead>
          <tr>
            {(['row', 'min', 'p05', 'p50', 'mean', 'p95', 'max'] as const).map((key) => (
              <th key={key} scope="col">{t(`chart.quantile.table.${key}`)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <th scope="row">{rowText(row)}</th>
              <td>{formatNumber(row.summary.min)}</td>
              <td>{formatNumber(row.summary.quantiles.p05)}</td>
              <td>{formatNumber(row.summary.quantiles.p50)}</td>
              <td>{formatNumber(row.summary.mean)}</td>
              <td>{formatNumber(row.summary.quantiles.p95)}</td>
              <td>{formatNumber(row.summary.max)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <figcaption className="chart-note">{t('chart.note.conditional')}</figcaption>
    </figure>
  )
}
