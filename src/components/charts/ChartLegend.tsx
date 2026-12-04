/**
 * ChartLegend: a text legend with small CSS shape swatches.
 *
 * What: a list of "shape + sentence" entries shown under a chart.
 *
 * Why: the interval, breach and frontier charts use custom marks that the chart library's
 * own legend cannot describe. Each entry pairs a shape with words, so colour is never the
 * only signal and the exact wording (for example "simulated 5th to 95th percentile range")
 * is controlled by the string catalogue.
 */

/** Which swatch shape to draw; styled in charts.css. */
export type SwatchKind =
  | 'bar-baseline'
  | 'bar-scenario'
  | 'median'
  | 'mean'
  | 'whisker'
  | 'circle'
  | 'step'
  | 'diamond'
  | 'ring'
  | 'budget'

export interface LegendItem {
  readonly id: string
  readonly swatch: SwatchKind
  readonly text: string
}

export interface ChartLegendProps {
  readonly items: readonly LegendItem[]
}

/**
 * Render legend entries.
 * @param props entries in display order
 * @returns a list, or null when there are no entries
 */
export function ChartLegend({ items }: ChartLegendProps) {
  if (items.length === 0) return null
  return (
    <ul className="chart-legend">
      {items.map((item) => (
        <li key={item.id} className="chart-legend__item">
          <span className={`chart-swatch chart-swatch--${item.swatch}`} aria-hidden="true" />
          <span>{item.text}</span>
        </li>
      ))}
    </ul>
  )
}
