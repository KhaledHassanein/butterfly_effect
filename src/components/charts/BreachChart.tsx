/**
 * BreachChart: share of simulated runs that breach a threshold, with the engine's Wilson interval.
 *
 * What: one horizontal bar per row from `BreachEstimate.probability` (0 to 1), with a
 * whisker from `wilson95.lower` to `wilson95.upper`. The tooltip and a hidden data table
 * show "breaches of validRuns".
 *
 * Why: a breach share is only meaningful with its sampling uncertainty. Both come straight
 * from the engine; the chart adds no interval of its own. Scenario rows use a dashed outline
 * so the baseline/scenario difference does not rely on colour alone.
 */
import { useMemo } from 'react'
import type { BreachEstimate } from '../../app/engine/contract.ts'
import { t } from '../../app/strings.ts'
import { breachTuple, escapeHtml, formatNumber, formatShare } from '../../app/view/chartModels.ts'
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

/** One row of the chart. */
export interface BreachRow {
  readonly id: string
  readonly label: string
  readonly tone: 'baseline' | 'scenario'
  readonly estimate: BreachEstimate
}

export interface BreachChartProps {
  readonly rows: readonly BreachRow[]
  readonly describedBy?: string
}

const ROW_HEIGHT_PX = 60
const CHART_CHROME_PX = 96
const BAND_FRACTION = 0.42
const BAR_MAX_PX = 26
const CAP_FRACTION = 0.3
const BAR_FILL_OPACITY = 0.55
const SCENARIO_FILL_OPACITY = 0.28
/** The share axis always spans the full probability scale. */
const SHARE_AXIS_MIN = 0
const SHARE_AXIS_MAX = 1

interface RenderApi {
  value(dimension: number): number
  coord(point: readonly number[]): number[]
  size(point: readonly number[]): number[]
}

function rowText(row: BreachRow): string {
  return t('chart.row.label', { label: row.label, tone: t(`chart.tone.${row.tone}`) })
}

/**
 * Bar-with-whisker chart of breach shares.
 * @param props one row per scenario and threshold, from the engine
 * @returns the chart with legend and hidden data table, or null when there are no rows
 */
export function BreachChart({ rows, describedBy }: BreachChartProps) {
  const option = useMemo(() => {
    if (rows.length === 0) return null
    const theme = readChartTheme()
    const renderItem = (params: { dataIndex: number }, api: RenderApi) => {
      const row = rows[params.dataIndex]
      if (row === undefined) return { type: 'group', children: [] }
      const at = (dimension: number) => api.coord([api.value(dimension), api.value(0)])
      const yCentre = at(1)[1]
      const xZero = api.coord([SHARE_AXIS_MIN, api.value(0)])[0]
      const [xShare, xLower, xUpper] = [1, 2, 3].map((d) => at(d)[0])
      const band = api.size([0, 1])[1]
      const height = Math.min(band * BAND_FRACTION, BAR_MAX_PX)
      const cap = height * CAP_FRACTION
      const isScenario = row.tone === 'scenario'
      const accent = isScenario ? theme.scenario : theme.baseline
      const line = (x1: number, y1: number, x2: number, y2: number) => ({
        type: 'line',
        shape: { x1, y1, x2, y2 },
        style: { stroke: theme.text, lineWidth: 2 },
      })
      return {
        type: 'group',
        children: [
          {
            type: 'rect',
            shape: { x: xZero, y: yCentre - height / 2, width: xShare - xZero, height },
            style: {
              fill: accent,
              fillOpacity: isScenario ? SCENARIO_FILL_OPACITY : BAR_FILL_OPACITY,
              stroke: accent,
              lineWidth: 2,
              lineDash: isScenario ? [...DASH_PATTERN] : undefined,
            },
          },
          line(xLower, yCentre, xUpper, yCentre),
          line(xLower, yCentre - cap, xLower, yCentre + cap),
          line(xUpper, yCentre - cap, xUpper, yCentre + cap),
        ],
      }
    }
    const tooltipFormatter = (params: { dataIndex: number }) => {
      const row = rows[params.dataIndex]
      if (row === undefined) return ''
      const e = row.estimate
      return [
        `<strong>${escapeHtml(rowText(row))}</strong>`,
        escapeHtml(t('chart.breach.tooltip.runs', { breaches: e.breaches, validRuns: e.validRuns })),
        escapeHtml(t('chart.breach.tooltip.share', { value: formatShare(e.probability) })),
        escapeHtml(
          t('chart.breach.tooltip.interval', {
            lower: formatShare(e.wilson95.lower),
            upper: formatShare(e.wilson95.upper),
          }),
        ),
      ].join('<br/>')
    }
    return {
      textStyle: { fontFamily: theme.fontFamily },
      grid: { left: 16, right: 28, top: 12, bottom: 56, containLabel: true },
      xAxis: {
        ...valueAxisStyle(theme, t('chart.breach.axis')),
        scale: false,
        min: SHARE_AXIS_MIN,
        max: SHARE_AXIS_MAX,
        nameGap: 34,
        axisLabel: { ...textStyle(theme), formatter: (value: number) => formatShare(value) },
      },
      yAxis: {
        ...categoryAxisStyle(theme, ''),
        data: rows.map((r) => r.id),
        inverse: true,
        axisLabel: {
          ...textStyle(theme),
          formatter: (_value: string, index: number) => {
            const r = rows[index]
            return r === undefined ? '' : rowText(r)
          },
        },
      },
      tooltip: { ...tooltipStyle(theme), trigger: 'item' as const, formatter: tooltipFormatter },
      series: [
        {
          type: 'custom',
          renderItem,
          encode: { x: [1, 2, 3], y: 0 },
          data: rows.map((r, i) => [...breachTuple(i, r.estimate)]),
        },
      ],
    }
  }, [rows])

  if (option === null) return null

  const tones = new Set(rows.map((r) => r.tone))
  const legend: LegendItem[] = [
    ...(tones.has('baseline') ? [{ id: 'baseline', swatch: 'bar-baseline' as const, text: t('chart.tone.baseline') }] : []),
    ...(tones.has('scenario') ? [{ id: 'scenario', swatch: 'bar-scenario' as const, text: t('chart.tone.scenario') }] : []),
    { id: 'bar', swatch: 'bar-baseline', text: t('chart.breach.legend.bar') },
    { id: 'whisker', swatch: 'whisker', text: t('chart.breach.legend.whisker') },
  ]

  return (
    <figure className="chart-figure">
      <EChart
        option={option}
        ariaLabel={t('chart.breach.aria', { count: rows.length })}
        height={rows.length * ROW_HEIGHT_PX + CHART_CHROME_PX}
        {...(describedBy === undefined ? {} : { describedBy })}
      />
      <ChartLegend items={legend} />
      <table className="chart-sr-only">
        <caption>{t('chart.breach.table.caption')}</caption>
        <thead>
          <tr>
            {(['row', 'breaches', 'validRuns', 'share', 'lower', 'upper'] as const).map((key) => (
              <th key={key} scope="col">{t(`chart.breach.table.${key}`)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <th scope="row">{rowText(row)}</th>
              <td>{formatNumber(row.estimate.breaches)}</td>
              <td>{formatNumber(row.estimate.validRuns)}</td>
              <td>{formatShare(row.estimate.probability)}</td>
              <td>{formatShare(row.estimate.wilson95.lower)}</td>
              <td>{formatShare(row.estimate.wilson95.upper)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <figcaption className="chart-note">{t('chart.note.conditional')}</figcaption>
    </figure>
  )
}
