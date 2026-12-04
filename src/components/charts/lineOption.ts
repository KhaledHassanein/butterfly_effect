/**
 * Builds the ECharts option for the line charts (baseline, scenario and optional delta panel).
 *
 * What: turns engine series (already aligned to ticks) into an option with a legend,
 * a crosshair tooltip and, optionally, a second grid of neutral bars for the engine's delta.
 *
 * Why: TimeSeriesChart and BaselineSeriesChart share every styling decision; keeping the
 * option builder in one place stops them drifting apart. It draws arrays it is given and
 * computes nothing.
 */
import { t } from '../../app/strings.ts'
import { escapeHtml, formatNumber } from '../../app/view/chartModels.ts'
import {
  DASH_PATTERN,
  FAINT_OPACITY,
  SERIES_LINE_WIDTH,
  categoryAxisStyle,
  textStyle,
  tooltipStyle,
  valueAxisStyle,
  type ChartTheme,
} from './chartTheme.ts'

/** Above this many ticks the point markers are hidden so the line stays readable. */
const MAX_TICKS_WITH_MARKERS = 60
const GRID_LEFT_PX = 84
const GRID_RIGHT_PX = 20
const TOP_PX = 44
const MARKER_SIZE_PX = 6

/** One line to draw. */
export interface LineSpec {
  readonly name: string
  readonly values: readonly number[]
  readonly tone: 'baseline' | 'scenario'
}

/** Everything the option builder needs; all numbers come from the engine. */
export interface LineOptionInput {
  readonly theme: ChartTheme
  readonly labels: readonly string[]
  readonly lines: readonly LineSpec[]
  /** Engine delta series; omit for no second panel. */
  readonly delta?: readonly number[]
  readonly variableLabel: string
  readonly unit: string
  readonly timeUnitLabel: string
}

interface AxisTooltipParam {
  readonly seriesName?: string
  readonly value?: unknown
  readonly axisValueLabel?: string
  readonly marker?: string
}

/**
 * Build the option.
 * @param input aligned engine series and labels
 * @returns an ECharts option object
 */
export function buildLineOption(input: LineOptionInput) {
  const { theme, labels, lines, delta, variableLabel, unit, timeUnitLabel } = input
  const showMarkers = labels.length <= MAX_TICKS_WITH_MARKERS
  const hasDelta = delta !== undefined
  const deltaName = t('chart.series.delta')

  const lineSeries = lines.map((line) => {
    const color = line.tone === 'baseline' ? theme.baseline : theme.scenario
    const dashed = line.tone === 'scenario'
    return {
      name: line.name,
      type: 'line' as const,
      data: line.values,
      xAxisIndex: 0,
      yAxisIndex: 0,
      showSymbol: dashed && showMarkers,
      symbol: 'circle',
      symbolSize: MARKER_SIZE_PX,
      lineStyle: {
        color,
        width: SERIES_LINE_WIDTH,
        type: dashed ? [...DASH_PATTERN] : 'solid',
      },
      itemStyle: { color },
    }
  })

  const deltaSeries = hasDelta
    ? [
        {
          name: deltaName,
          type: 'bar' as const,
          data: delta,
          xAxisIndex: 1,
          yAxisIndex: 1,
          itemStyle: { color: theme.textMuted, opacity: FAINT_OPACITY },
        },
      ]
    : []

  const tickAxis = (gridIndex: number, showLabels: boolean) => ({
    ...categoryAxisStyle(theme, showLabels ? t('chart.axis.tick', { timeUnit: timeUnitLabel }) : ''),
    gridIndex,
    data: labels,
    boundaryGap: true,
    axisLabel: { ...textStyle(theme), show: showLabels },
    axisTick: { show: showLabels },
  })

  return {
    textStyle: { fontFamily: theme.fontFamily },
    legend: {
      top: 0,
      data: [...lines.map((l) => l.name), ...(hasDelta ? [deltaName] : [])],
      textStyle: textStyle(theme),
    },
    grid: hasDelta
      ? [
          { left: GRID_LEFT_PX, right: GRID_RIGHT_PX, top: TOP_PX, height: '42%' },
          { left: GRID_LEFT_PX, right: GRID_RIGHT_PX, top: '64%', height: '20%' },
        ]
      : [{ left: GRID_LEFT_PX, right: GRID_RIGHT_PX, top: TOP_PX, bottom: 60 }],
    xAxis: hasDelta ? [tickAxis(0, false), tickAxis(1, true)] : [tickAxis(0, true)],
    yAxis: hasDelta
      ? [
          { ...valueAxisStyle(theme, t('chart.axis.valueWithUnit', { label: variableLabel, unit })), gridIndex: 0, nameGap: 62 },
          {
            ...valueAxisStyle(theme, t('chart.axis.delta', { unit })),
            gridIndex: 1,
            scale: false,
            nameLocation: 'end' as const,
            nameRotate: 0,
            nameGap: 8,
            nameTextStyle: { ...textStyle(theme), align: 'left' as const },
          },
        ]
      : [{ ...valueAxisStyle(theme, t('chart.axis.valueWithUnit', { label: variableLabel, unit })), nameGap: 62 }],
    axisPointer: {
      link: [{ xAxisIndex: 'all' }],
      label: { backgroundColor: theme.panelRaised, color: theme.text },
    },
    tooltip: {
      ...tooltipStyle(theme),
      trigger: 'axis' as const,
      axisPointer: { type: 'cross' as const, lineStyle: { color: theme.textSubtle }, crossStyle: { color: theme.textSubtle } },
      formatter: (params: AxisTooltipParam | readonly AxisTooltipParam[]) => {
        const items = Array.isArray(params) ? params : [params as AxisTooltipParam]
        const head = t('chart.tooltip.tick', { timeUnit: timeUnitLabel, tick: items[0]?.axisValueLabel ?? '' })
        const rows = items.map((item) => {
          const value = typeof item.value === 'number' ? formatNumber(item.value) : ''
          const text = t('chart.tooltip.value', { name: item.seriesName ?? '', value, unit })
          return `${item.marker ?? ''}${escapeHtml(text)}`
        })
        return [escapeHtml(head), ...rows].join('<br/>')
      },
    },
    series: [...lineSeries, ...deltaSeries],
  }
}
