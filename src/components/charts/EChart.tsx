/**
 * EChart: the chart component every chart in the studio renders through.
 *
 * What: a small shell that loads the real drawing code (EChartCanvas, which
 * carries the Apache ECharts library) only when a chart is first shown, and
 * holds the chart's space with a "loading" placeholder until then.
 *
 * Why: ECharts is the largest dependency in the app. Loading it on demand
 * keeps the landing page and the first studio screens fast. This file imports
 * only types from ECharts, so the library stays out of the main bundle. The
 * placeholder shows no data: nothing is drawn until the real chart is ready.
 */
import type { EChartsCoreOption } from 'echarts/core'
import { lazy, Suspense } from 'react'
import { t } from '../../app/strings.ts'
import './charts.css'

/** Default chart height in pixels when the caller gives none. */
export const DEFAULT_CHART_HEIGHT = 340

/** The few fields of a chart event this app reads. */
export interface ChartEventParams {
  readonly componentType?: string
  readonly seriesIndex?: number
  readonly seriesName?: string
  readonly dataIndex?: number
  readonly data?: unknown
}

/** Event name (such as "click") to handler. */
export type ChartEventHandlers = Readonly<Record<string, (params: ChartEventParams) => void>>

export interface EChartProps {
  /** Complete ECharts option built from engine output. */
  readonly option: EChartsCoreOption
  /** Text description announced by assistive technology. */
  readonly ariaLabel: string
  readonly height?: number
  readonly onEvents?: ChartEventHandlers
  /** Id of an element that describes this chart (for example the caller's text summary). */
  readonly describedBy?: string
}

const EChartCanvas = lazy(() => import('./EChartCanvas.tsx').then((module) => ({ default: module.EChartCanvas })))

/**
 * Render an ECharts option, loading the chart library on first use.
 * @param props option and accessibility text; see {@link EChartProps}
 * @returns the chart, or a same-sized placeholder while the library loads
 */
export function EChart(props: EChartProps) {
  const height = props.height ?? DEFAULT_CHART_HEIGHT
  return (
    <Suspense
      fallback={
        <div className="chart-host chart-host--loading" role="status" style={{ blockSize: height }}>
          {t('common.loading')}
        </div>
      }
    >
      <EChartCanvas {...props} height={height} />
    </Suspense>
  )
}
