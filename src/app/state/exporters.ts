/**
 * Export: turning engine results into files the user can keep.
 *
 * What: builders for JSON and CSV exports plus one browser download helper.
 * Why: a result is only reproducible with its provenance, so every export
 * carries the model fingerprint and the exact inputs (selection, seed, runs,
 * random-stream version). The builders copy engine values; they compute none.
 */
import type {
  ComparisonResult,
  Id,
  MonteCarloResult,
  OptimizationResult,
} from '../engine/contract.ts'

/** Statement attached to every export so a file read out of context is not mistaken for a forecast. */
export const EXPORT_DISCLAIMER =
  'Scenario results conditional on the assumptions written in the model. Not a prediction and not calibrated to real data.'

export interface ExportEnvelope<T> {
  readonly kind: 'comparison' | 'monteCarlo' | 'optimization'
  readonly notice: string
  readonly modelFingerprint: string
  readonly exportedAt: string
  readonly result: T
}

/**
 * Wrap an engine result with its provenance for a JSON export.
 * @param kind which analysis produced it
 * @param result the engine result, unchanged
 * @param now clock, injectable for tests
 * @returns pretty-printed JSON text
 */
export function toResultJson<T extends { readonly modelFingerprint: string }>(
  kind: ExportEnvelope<T>['kind'],
  result: T,
  now: () => Date = () => new Date(),
): string {
  const envelope: ExportEnvelope<T> = {
    kind,
    notice: EXPORT_DISCLAIMER,
    modelFingerprint: result.modelFingerprint,
    exportedAt: now().toISOString(),
    result,
  }
  return `${JSON.stringify(envelope, null, 2)}\n`
}

/** Quote a CSV cell when it contains a comma, quote or line break (RFC 4180). */
function csvCell(value: string | number): string {
  const text = String(value)
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

const csvRow = (cells: readonly (string | number)[]): string => cells.map(csvCell).join(',')

/**
 * Baseline versus scenario series as CSV: one row per tick and variable.
 * Numbers are written at full precision, exactly as the engine returned them.
 * @param comparison the engine's comparison result
 * @param variableIds which variables to include, in this order
 * @returns CSV text with a provenance header in comment lines
 */
export function comparisonToCsv(comparison: ComparisonResult, variableIds: readonly Id[]): string {
  const lines = [
    `# ${EXPORT_DISCLAIMER}`,
    `# modelFingerprint: ${comparison.modelFingerprint}`,
    `# selection: ${comparison.scenario.scenario.selection.join(' ') || '(none)'}`,
    csvRow(['tick', 'variable', 'baseline', 'scenario', 'delta']),
  ]
  for (const id of variableIds) {
    const baseline = comparison.baseline.series[id]
    const scenario = comparison.scenario.series[id]
    const delta = comparison.delta[id]
    if (!baseline || !scenario || !delta) continue
    comparison.baseline.ticks.forEach((tick, index) => {
      lines.push(csvRow([tick, id, baseline[index]!, scenario[index]!, delta[index]!]))
    })
  }
  return `${lines.join('\n')}\n`
}

/**
 * Every optimiser candidate as CSV, in the engine's index order.
 * @param result the engine's optimisation result
 * @returns CSV text with a provenance header in comment lines
 */
export function optimizationToCsv(result: OptimizationResult): string {
  const lines = [
    `# ${EXPORT_DISCLAIMER}`,
    `# modelFingerprint: ${result.modelFingerprint}`,
    `# objective: ${result.objectiveId} (${result.direction}); budgetCents: ${result.budgetCents}; mode: ${result.mode}`,
    ...(result.mode === 'monteCarlo'
      ? [`# seed: ${result.seed ?? ''}; runs: ${result.runs ?? ''}; rngVersion: ${result.rngVersion ?? ''}`]
      : []),
    '# Best among the enumerated candidates only; not a global optimum claim.',
    csvRow(['index', 'interventions', 'costCents', 'status', 'reason', 'objective']),
  ]
  for (const candidate of result.candidates) {
    lines.push(
      csvRow([
        candidate.index,
        candidate.interventionIds.join(' '),
        candidate.costCents,
        candidate.status,
        candidate.reason ?? '',
        candidate.objective ?? '',
      ]),
    )
  }
  return `${lines.join('\n')}\n`
}

/** Convenience wrapper so the Monte Carlo export reads the same as the others. */
export function monteCarloToJson(result: MonteCarloResult, now?: () => Date): string {
  return toResultJson('monteCarlo', result, now)
}

/**
 * Offer text as a file download in the browser.
 * @param fileName suggested file name
 * @param text file content
 * @param mimeType for example "application/json" or "text/csv"
 * Failure cases: does nothing outside a browser (no `document`).
 */
export function downloadText(fileName: string, text: string, mimeType: string): void {
  if (typeof document === 'undefined') return
  const url = URL.createObjectURL(new Blob([text], { type: `${mimeType};charset=utf-8` }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
