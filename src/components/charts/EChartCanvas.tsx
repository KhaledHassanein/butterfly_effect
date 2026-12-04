/**
 * EChartCanvas: a thin React wrapper around Apache ECharts.
 *
 * Loaded on demand by EChart.tsx, so the ECharts library is fetched only when a
 * chart is first shown. Import EChart, not this file.
 *
 * What: creates a chart on a div, keeps it sized with a ResizeObserver, applies the
 * option it is given, and disposes it on unmount. Only the ECharts pieces the app
 * uses are registered, which keeps the bundle small.
 *
 * Why: every chart in the studio shares the same lifecycle and accessibility rules
 * (SVG output, ECharts aria text, no animation when the user prefers reduced motion).
 * The wrapper draws whatever option it is handed and never touches model numbers.
 */
import { BarChart, CustomChart, LineChart, ScatterChart } from 'echarts/charts'
import {
  AriaComponent,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  TooltipComponent,
} from 'echarts/components'
import * as echarts from 'echarts/core'
import type { EChartsCoreOption } from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'
import { useEffect, useMemo, useRef } from 'react'
import { DEFAULT_CHART_HEIGHT, type ChartEventParams, type EChartProps } from './EChart.tsx'
import './charts.css'

echarts.use([
  LineChart,
  BarChart,
  ScatterChart,
  CustomChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  MarkLineComponent,
  AriaComponent,
  SVGRenderer,
])

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Render an ECharts option.
 * @param props option and accessibility text; see {@link EChartProps}
 * @returns a sized div holding the chart (renders nothing visible until the option is applied)
 */
export function EChartCanvas({ option, ariaLabel, height = DEFAULT_CHART_HEIGHT, onEvents, describedBy }: EChartProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<ReturnType<typeof echarts.init> | null>(null)

  const finalOption = useMemo<EChartsCoreOption>(
    () => ({
      ...option,
      animation: !prefersReducedMotion(),
      aria: { enabled: true, decal: { show: false }, label: { description: ariaLabel } },
    }),
    [option, ariaLabel],
  )

  useEffect(() => {
    const host = hostRef.current
    if (host === null) return undefined
    const chart = echarts.init(host, undefined, { renderer: 'svg' })
    chartRef.current = chart
    const observer = new ResizeObserver(() => chart.resize())
    observer.observe(host)
    return () => {
      observer.disconnect()
      chart.dispose()
      chartRef.current = null
    }
  }, [])

  useEffect(() => {
    chartRef.current?.setOption(finalOption, { notMerge: true })
  }, [finalOption])

  useEffect(() => {
    const chart = chartRef.current
    if (chart === null || onEvents === undefined) return undefined
    const entries = Object.entries(onEvents).map(
      ([name, handler]) => [name, (...args: unknown[]) => handler(args[0] as ChartEventParams)] as const,
    )
    for (const [name, listener] of entries) chart.on(name, listener)
    return () => {
      for (const [name, listener] of entries) chart.off(name, listener)
    }
  }, [onEvents])

  return (
    <div
      ref={hostRef}
      className="chart-host"
      role="img"
      aria-label={ariaLabel}
      aria-describedby={describedBy}
      style={{ blockSize: height }}
    />
  )
}
