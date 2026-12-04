/**
 * FrontierChart: cost against objective for every feasible candidate plan.
 *
 * What: a scatter of the engine's feasible candidates at (cost in currency units,
 * objective), the engine's `frontier` joined as a step line, the engine's `selected`
 * candidate as a large amber diamond, candidate 0 labelled "Do nothing", and a dashed
 * vertical line at the budget. Under Monte Carlo mode each candidate gets a faint whisker
 * for the engine's simulated 5th to 95th percentile `spread`. Clicking a point reports its
 * candidate index.
 *
 * Why: it lets the user see the trade-off the optimiser found. The chart never decides
 * dominance or ranks anything; frontier, selection and spread are engine fields. Costs are
 * shown as cents / 100 for display only. Selection by keyboard is the caller's ranking table.
 */
import { useMemo } from 'react'
import type { OptimizationResult } from '../../app/engine/contract.ts'
import { t } from '../../app/strings.ts'
import {
  candidateIndexOf,
  candidatePoint,
  centsToCurrencyUnits,
  escapeHtml,
  feasiblePoints,
  formatNumber,
  frontierPairs,
  type CandidatePoint,
} from '../../app/view/chartModels.ts'
import { ChartLegend, type LegendItem } from './ChartLegend.tsx'
import { EChart, type ChartEventHandlers, type ChartEventParams } from './EChart.tsx'
import {
  DASH_PATTERN,
  FAINT_OPACITY,
  SERIES_LINE_WIDTH,
  readChartTheme,
  textStyle,
  tooltipStyle,
  valueAxisStyle,
} from './chartTheme.ts'

export interface FrontierChartProps {
  readonly result: OptimizationResult
  readonly objectiveLabel: string
  readonly unit: string
  readonly onSelectCandidate?: (index: number) => void
  readonly highlightedIndex?: number
  readonly describedBy?: string
}

const CHART_HEIGHT_PX = 420
const POINT_SIZE_PX = 10
const SELECTED_SIZE_PX = 20
const RING_SIZE_PX = 24
const FRONTIER_MARKER_PX = 7

interface RenderApi {
  value(dimension: number): number
  coord(point: readonly number[]): number[]
}

const toItem = (point: CandidatePoint) => ({ value: [point.cost, point.objective], candidateIndex: point.index })

/**
 * Cost-objective scatter with the engine's frontier.
 * @param props optimisation result, display text and optional selection callbacks
 * @returns the chart and legend, or null when no candidate is feasible
 */
export function FrontierChart({
  result,
  objectiveLabel,
  unit,
  onSelectCandidate,
  highlightedIndex,
  describedBy,
}: FrontierChartProps) {
  const points = useMemo(() => feasiblePoints(result), [result])

  const selectedPoint = useMemo(
    () => (result.selected === null ? null : candidatePoint(result.selected)),
    [result.selected],
  )
  const highlightedPoint = useMemo(
    () => (highlightedIndex === undefined ? null : (points.find((p) => p.index === highlightedIndex) ?? null)),
    [points, highlightedIndex],
  )
  const doNothing = useMemo(() => points.find((p) => p.index === 0) ?? null, [points])
  const showSpread = result.mode === 'monteCarlo' && points.some((p) => p.spread !== undefined)

  const option = useMemo(() => {
    if (points.length === 0) return null
    const theme = readChartTheme()
    const budgetUnits = centsToCurrencyUnits(result.budgetCents)
    const byIndex = new Map(points.map((p) => [p.index, p]))

    const spreadRender = (params: { dataIndex: number }, api: RenderApi) => {
      const top = api.coord([api.value(0), api.value(2)])
      const bottom = api.coord([api.value(0), api.value(1)])
      return {
        type: 'line',
        shape: { x1: top[0], y1: top[1], x2: bottom[0], y2: bottom[1] },
        style: { stroke: theme.violet, lineWidth: 2, opacity: FAINT_OPACITY },
        dataIndex: params.dataIndex,
      }
    }
    const tooltipFormatter = (params: ChartEventParams) => {
      const index = candidateIndexOf(params)
      const point = index === null ? undefined : byIndex.get(index)
      if (point === undefined) return ''
      const ids = point.interventionIds.length === 0 ? t('chart.frontier.tooltip.none') : point.interventionIds.join(', ')
      const lines = [
        `<strong>${escapeHtml(t('chart.frontier.tooltip.candidate', { index: point.index }))}</strong>`,
        escapeHtml(t('chart.frontier.tooltip.cost', { value: formatNumber(point.cost) })),
        escapeHtml(t('chart.frontier.tooltip.objective', { label: objectiveLabel, value: formatNumber(point.objective), unit })),
        escapeHtml(t('chart.frontier.tooltip.interventions', { ids })),
      ]
      if (point.spread !== undefined) {
        lines.push(
          escapeHtml(
            t('chart.frontier.tooltip.spread', {
              low: formatNumber(point.spread.low),
              high: formatNumber(point.spread.high),
              unit,
            }),
          ),
        )
      }
      return lines.join('<br/>')
    }
    const scatter = (name: string, data: unknown[], extra: Record<string, unknown>) => ({
      name,
      type: 'scatter' as const,
      data,
      ...extra,
    })

    return {
      textStyle: { fontFamily: theme.fontFamily },
      grid: { left: 84, right: 28, top: 28, bottom: 60 },
      xAxis: {
        ...valueAxisStyle(theme, t('chart.frontier.axisCost')),
        min: 0,
        max: (range: { max: number }) => Math.max(range.max, budgetUnits),
        nameGap: 36,
      },
      yAxis: { ...valueAxisStyle(theme, t('chart.axis.valueWithUnit', { label: objectiveLabel, unit })), nameGap: 62 },
      tooltip: { ...tooltipStyle(theme), trigger: 'item' as const, formatter: tooltipFormatter },
      series: [
        ...(showSpread
          ? [
              {
                type: 'custom' as const,
                silent: true,
                renderItem: spreadRender,
                encode: { x: 0, y: [1, 2] },
                data: points.flatMap((p) => (p.spread === undefined ? [] : [[p.cost, p.spread.low, p.spread.high]])),
              },
            ]
          : []),
        {
          name: t('chart.frontier.frontier'),
          type: 'line' as const,
          silent: true,
          step: 'end' as const,
          data: frontierPairs(result),
          symbol: 'rect',
          symbolSize: FRONTIER_MARKER_PX,
          lineStyle: { color: theme.violet, width: SERIES_LINE_WIDTH },
          itemStyle: { color: theme.violet },
        },
        scatter(t('chart.frontier.candidates'), points.map(toItem), {
          symbol: 'circle',
          symbolSize: POINT_SIZE_PX,
          itemStyle: { color: theme.violet, borderColor: theme.panel, borderWidth: 1 },
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: theme.text, type: [...DASH_PATTERN], width: 1.5 },
            label: { formatter: t('chart.frontier.budget'), color: theme.text, fontFamily: theme.fontFamily },
            data: [{ xAxis: budgetUnits }],
          },
        }),
        ...(doNothing === null
          ? []
          : [
              scatter(t('chart.frontier.doNothing'), [toItem(doNothing)], {
                symbol: 'circle',
                symbolSize: POINT_SIZE_PX + 4,
                itemStyle: { color: theme.violet, borderColor: theme.text, borderWidth: 2 },
                label: { show: true, position: 'top', formatter: t('chart.frontier.doNothing'), ...textStyle(theme), color: theme.text },
              }),
            ]),
        ...(highlightedPoint === null
          ? []
          : [
              scatter(t('chart.frontier.highlighted'), [toItem(highlightedPoint)], {
                symbol: 'circle',
                symbolSize: RING_SIZE_PX,
                itemStyle: { color: 'transparent', borderColor: theme.text, borderWidth: 2, borderType: 'dashed' },
              }),
            ]),
        ...(selectedPoint === null
          ? []
          : [
              scatter(t('chart.frontier.selected'), [toItem(selectedPoint)], {
                symbol: 'diamond',
                symbolSize: SELECTED_SIZE_PX,
                z: 10,
                itemStyle: { color: theme.amber, borderColor: theme.panel, borderWidth: 2 },
              }),
            ]),
      ],
    }
  }, [points, result, objectiveLabel, unit, showSpread, doNothing, highlightedPoint, selectedPoint])

  const events = useMemo<ChartEventHandlers | undefined>(() => {
    if (onSelectCandidate === undefined) return undefined
    return {
      click: (params) => {
        if (params.componentType !== 'series') return
        const index = candidateIndexOf(params)
        if (index !== null) onSelectCandidate(index)
      },
    }
  }, [onSelectCandidate])

  if (option === null) return null

  const legend: LegendItem[] = [
    { id: 'candidates', swatch: 'circle', text: t('chart.frontier.candidates') },
    { id: 'frontier', swatch: 'step', text: t('chart.frontier.frontier') },
    ...(selectedPoint === null ? [] : [{ id: 'selected', swatch: 'diamond' as const, text: t('chart.frontier.selected') }]),
    ...(highlightedPoint === null ? [] : [{ id: 'highlighted', swatch: 'ring' as const, text: t('chart.frontier.highlighted') }]),
    { id: 'budget', swatch: 'budget', text: t('chart.frontier.budget') },
    ...(showSpread ? [{ id: 'spread', swatch: 'whisker' as const, text: t('chart.frontier.spread') }] : []),
  ]

  return (
    <figure className="chart-figure">
      <EChart
        option={option}
        ariaLabel={t('chart.frontier.aria', { count: points.length, objective: objectiveLabel })}
        height={CHART_HEIGHT_PX}
        {...(events === undefined ? {} : { onEvents: events })}
        {...(describedBy === undefined ? {} : { describedBy })}
      />
      <ChartLegend items={legend} />
      <figcaption className="chart-note">{t('chart.note.conditional')}</figcaption>
    </figure>
  )
}
