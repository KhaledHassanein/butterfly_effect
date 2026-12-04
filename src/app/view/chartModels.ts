/**
 * Pure display helpers shared by the chart components.
 *
 * What: number formatting, cents-to-currency display conversion, axis labels, and
 * reshaping of engine output into the arrays the chart library draws.
 *
 * Why: the charts must only DRAW engine numbers. Everything here is formatting,
 * choosing which rows to show, sorting by an engine field, or pixel/axis mapping.
 * No function here computes a model quantity (no deltas, totals, percent changes,
 * dominance, histograms or intervals); those come from the engine. The file has no
 * DOM access so it is unit-tested in Node.
 */
import type {
  BreachEstimate,
  CandidateRecord,
  MetricSummary,
  OptimizationResult,
} from '../engine/contract.ts'

/** At most this many significant digits are shown for any number. */
export const MAX_SIGNIFICANT_DIGITS = 6

/** Shown instead of a value the formatter cannot render (a non-finite number). */
export const NOT_A_NUMBER_TEXT = '–'

const formatterCache = new Map<string, Intl.NumberFormat>()

function cachedFormatter(locale: string | undefined, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = `${locale ?? ''}|${JSON.stringify(options)}`
  let formatter = formatterCache.get(key)
  if (formatter === undefined) {
    formatter = new Intl.NumberFormat(locale, options)
    formatterCache.set(key, formatter)
  }
  return formatter
}

/**
 * Format a number with at most 6 significant digits, locale aware.
 * @param value number to show
 * @param locale optional BCP 47 tag; the runtime default is used when omitted
 * @returns text, or an en dash when the value is not finite
 */
export function formatNumber(value: number, locale?: string): string {
  if (!Number.isFinite(value)) return NOT_A_NUMBER_TEXT
  return cachedFormatter(locale, { maximumSignificantDigits: MAX_SIGNIFICANT_DIGITS }).format(value)
}

/**
 * Format a share between 0 and 1 as a percentage for display only.
 * @param share engine probability or interval bound in [0, 1]
 * @param locale optional BCP 47 tag
 * @returns text such as "12.5%", or an en dash when not finite
 */
export function formatShare(share: number, locale?: string): string {
  if (!Number.isFinite(share)) return NOT_A_NUMBER_TEXT
  return cachedFormatter(locale, { style: 'percent', maximumFractionDigits: 1 }).format(share)
}

/** Number of minor units (cents) in one displayed currency unit. */
export const CENTS_PER_CURRENCY_UNIT = 100

/**
 * Convert the engine's integer cents to currency units for an axis or label.
 * @param cents engine cost in cents
 * @returns cost in currency units (display conversion only)
 */
export function centsToCurrencyUnits(cents: number): number {
  return cents / CENTS_PER_CURRENCY_UNIT
}

/**
 * Escape text for the HTML string a chart tooltip returns (labels are user authored).
 * @param text raw text
 * @returns text safe to place inside HTML
 */
export function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

/** Aligned category labels and values for one engine series. */
export interface AlignedSeries {
  readonly labels: readonly string[]
  readonly values: readonly number[]
}

/**
 * Pair engine tick numbers with a series so both have the same length.
 * Extra entries on the longer array are ignored (the engine gives equal lengths).
 * @param ticks engine ticks (1..H)
 * @param values engine series values, index i is tick i + 1
 * @returns tick labels (as text) and values, copied unchanged
 */
export function alignedSeries(ticks: readonly number[], values: readonly number[]): AlignedSeries {
  const length = Math.min(ticks.length, values.length)
  return {
    labels: ticks.slice(0, length).map((tick) => String(tick)),
    values: values.slice(0, length),
  }
}

/** One row of the quantile interval plot, tuple order fixed for the custom series. */
export type IntervalTuple = readonly [
  row: number,
  min: number,
  p05: number,
  p50: number,
  p95: number,
  max: number,
  mean: number,
]

/**
 * Lay a metric summary out as the tuple the interval series draws.
 * @param rowIndex position of the row on the category axis
 * @param summary engine summary; every value is copied unchanged
 * @returns [row, min, p05, p50, p95, max, mean]
 */
export function intervalTuple(rowIndex: number, summary: MetricSummary): IntervalTuple {
  const { min, max, mean, quantiles } = summary
  return [rowIndex, min, quantiles.p05, quantiles.p50, quantiles.p95, max, mean]
}

/** One row of the breach plot: [row, probability, wilson lower, wilson upper]. */
export type BreachTuple = readonly [row: number, probability: number, lower: number, upper: number]

/**
 * Lay a breach estimate out as the tuple the breach series draws.
 * @param rowIndex position of the row on the category axis
 * @param estimate engine estimate; values copied unchanged
 * @returns [row, probability, lower, upper]
 */
export function breachTuple(rowIndex: number, estimate: BreachEstimate): BreachTuple {
  return [rowIndex, estimate.probability, estimate.wilson95.lower, estimate.wilson95.upper]
}

/** A feasible candidate prepared for the frontier scatter. */
export interface CandidatePoint {
  /** Candidate index in the engine's list (0 is "do nothing"). */
  readonly index: number
  /** Cost in currency units (display conversion of the engine's cents). */
  readonly cost: number
  readonly objective: number
  readonly interventionIds: readonly string[]
  /** Engine p05..p95 under Monte Carlo mode, otherwise undefined. */
  readonly spread?: { readonly low: number; readonly high: number }
}

/**
 * Turn one engine candidate into a plotted point, or null when it cannot be drawn.
 * @param candidate engine candidate record
 * @returns point, or null if it is not feasible or has no objective value
 */
export function candidatePoint(candidate: CandidateRecord): CandidatePoint | null {
  if (candidate.status !== 'feasible' || candidate.objective === undefined) return null
  if (!Number.isFinite(candidate.objective)) return null
  const base = {
    index: candidate.index,
    cost: centsToCurrencyUnits(candidate.costCents),
    objective: candidate.objective,
    interventionIds: candidate.interventionIds,
  }
  return candidate.spread === undefined
    ? base
    : { ...base, spread: { low: candidate.spread.p05, high: candidate.spread.p95 } }
}

/**
 * Choose which candidates to draw: only the engine's feasible ones.
 * @param result engine optimisation result
 * @returns plotted points in the engine's candidate order
 */
export function feasiblePoints(result: OptimizationResult): readonly CandidatePoint[] {
  const points: CandidatePoint[] = []
  for (const candidate of result.candidates) {
    const point = candidatePoint(candidate)
    if (point !== null) points.push(point)
  }
  return points
}

/**
 * The engine's frontier as plotted [cost, objective] pairs, ordered by cost for a step line.
 * @param result engine optimisation result
 * @returns pairs in currency units, sorted by the engine's costCents field
 */
export function frontierPairs(result: OptimizationResult): readonly (readonly [number, number])[] {
  return [...result.frontier]
    .sort((a, b) => a.costCents - b.costCents)
    .map((point) => [centsToCurrencyUnits(point.costCents), point.objective] as const)
}

/**
 * Read a candidate index out of a chart click payload.
 * @param params whatever the chart library passed to its event handler
 * @returns the candidate index stored on the clicked point, or null
 */
export function candidateIndexOf(params: unknown): number | null {
  if (typeof params !== 'object' || params === null) return null
  const data = (params as { data?: unknown }).data
  if (typeof data !== 'object' || data === null) return null
  const index = (data as { candidateIndex?: unknown }).candidateIndex
  return typeof index === 'number' && Number.isInteger(index) ? index : null
}
