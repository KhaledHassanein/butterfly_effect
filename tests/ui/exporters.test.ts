/**
 * QA: exports. CSV quoting, provenance lines, full-precision copying, JSON envelope.
 * The result objects are hand-written (synthetic fixtures); nothing here is engine output.
 */
import { describe, expect, it } from 'vitest'
import type {
  CandidateRecord,
  ComparisonResult,
  MonteCarloResult,
  OptimizationResult,
  SimulationResult,
} from '../../src/app/engine/contract.ts'
import {
  EXPORT_DISCLAIMER,
  comparisonToCsv,
  downloadText,
  monteCarloToJson,
  optimizationToCsv,
  toResultJson,
} from '../../src/app/state/exporters.ts'

const FP = 'sha256:0123456789abcdef'
// Awkward numbers on purpose: they must survive as written, with no rounding.
const BASE_VALUES = [0.1 + 0.2, 1 / 3, 123456789.12345679, -0.000001234567890123]
const SCEN_VALUES = [1e21, 2 / 3, 5e-324, 1.7976931348623157e308]
const DELTAS = [SCEN_VALUES[0]! - BASE_VALUES[0]!, 0.3333333333333333, -1, 0]

function sim(values: number[], selection: string[]): SimulationResult {
  return {
    modelFingerprint: FP,
    scenario: { selection, parameterValues: {} },
    ticks: [1, 2, 3, 4],
    initial: {},
    series: { profit: values },
    diagnostics: [],
    boundsViolated: false,
  totalBoundViolations: 0,
  }
}

const COMPARISON: ComparisonResult = {
  modelFingerprint: FP,
  baseline: sim(BASE_VALUES, []),
  scenario: sim(SCEN_VALUES, ['iv_a', 'iv_b']),
  delta: { profit: DELTAS },
  objectives: [],
}

const candidate = (index: number, over: Partial<CandidateRecord> = {}): CandidateRecord => ({
  index,
  interventionIds: [],
  costCents: 0,
  status: 'feasible',
  ...over,
})

const OPTIMIZATION: OptimizationResult = {
  modelFingerprint: FP,
  objectiveId: 'obj_profit',
  direction: 'maximize',
  budgetCents: 300000,
  mode: 'deterministic',
  candidates: [
    candidate(0, { objective: 0.1 + 0.2 }),
    candidate(1, { interventionIds: ['iv_a', 'iv_b'], costCents: 12345, objective: 1 / 3 }),
    candidate(2, { interventionIds: ['iv_c'], costCents: 999999, status: 'rejected', reason: 'over_budget' }),
    candidate(3, { interventionIds: ['has,comma', 'has"quote'], status: 'not_evaluated' }),
  ],
  ranking: [1, 0],
  selected: null,
  rejectedCounts: { over_budget: 1 },
  frontier: [],
  caps: {
    interventionCount: 3,
    candidateCount: 4,
    candidateCap: 4096,
    evaluatedCount: 2,
    workUnits: 1,
    workCap: 50000000,
    workCapMeasured: false,
  },
}

/** Minimal RFC 4180 reader used only to check what the exporter wrote. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]!
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        cell += '"'
        index += 1
      } else if (char === '"') quoted = false
      else cell += char
    } else if (char === '"') quoted = true
    else if (char === ',') {
      row.push(cell)
      cell = ''
    } else if (char === '\n') {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += char
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  return rows
}

const dataRows = (csv: string) => parseCsv(csv).filter((row) => !row[0]!.startsWith('#'))

describe('comparisonToCsv', () => {
  const csv = comparisonToCsv(COMPARISON, ['profit'])

  it('opens with provenance comment lines', () => {
    const lines = csv.split('\n')
    expect(lines[0]).toBe(`# ${EXPORT_DISCLAIMER}`)
    expect(lines[1]).toBe(`# modelFingerprint: ${FP}`)
    expect(lines[2]).toBe('# selection: iv_a iv_b')
    expect(lines[3]).toBe('tick,variable,baseline,scenario,delta')
    expect(csv.endsWith('\n')).toBe(true)
  })

  it('states "(none)" for an empty selection', () => {
    expect(comparisonToCsv({ ...COMPARISON, scenario: sim(SCEN_VALUES, []) }, ['profit'])).toContain('# selection: (none)')
  })

  it('copies every value at full precision, exactly as the engine gave it', () => {
    const rows = dataRows(csv).slice(1)
    expect(rows).toHaveLength(4)
    rows.forEach((row, index) => {
      expect(row[0]).toBe(String(index + 1))
      expect(row[1]).toBe('profit')
      expect(Number(row[2])).toBe(BASE_VALUES[index])
      expect(Number(row[3])).toBe(SCEN_VALUES[index])
      expect(Number(row[4])).toBe(DELTAS[index])
      expect(row[2]).toBe(String(BASE_VALUES[index]))
    })
  })

  it('skips variables that the result does not have, and writes variables in the order asked', () => {
    const two = {
      ...COMPARISON,
      baseline: { ...COMPARISON.baseline, series: { profit: BASE_VALUES, other: BASE_VALUES } },
      scenario: { ...COMPARISON.scenario, series: { profit: SCEN_VALUES, other: SCEN_VALUES } },
      delta: { profit: DELTAS, other: DELTAS },
    }
    const rows = dataRows(comparisonToCsv(two, ['other', 'missing', 'profit'])).slice(1)
    expect(rows.map((row) => row[1])).toEqual(['other', 'other', 'other', 'other', 'profit', 'profit', 'profit', 'profit'])
  })

  it('quotes a variable id that contains a comma, quote or newline (RFC 4180)', () => {
    const odd = 'a,b"c\nd'
    const result = {
      ...COMPARISON,
      baseline: { ...COMPARISON.baseline, series: { [odd]: BASE_VALUES } },
      scenario: { ...COMPARISON.scenario, series: { [odd]: SCEN_VALUES } },
      delta: { [odd]: DELTAS },
    }
    const text = comparisonToCsv(result, [odd])
    expect(text).toContain('"a,b""c\nd"')
    const rows = dataRows(text).slice(1)
    expect(rows).toHaveLength(4)
    expect(rows.every((row) => row.length === 5 && row[1] === odd)).toBe(true)
  })
})

describe('optimizationToCsv', () => {
  const csv = optimizationToCsv(OPTIMIZATION)

  it('carries provenance and the honest-scope line', () => {
    expect(csv).toContain(`# modelFingerprint: ${FP}`)
    expect(csv).toContain('# objective: obj_profit (maximize); budgetCents: 300000; mode: deterministic')
    expect(csv).toContain('not a global optimum claim')
    expect(csv).not.toContain('# seed:')
  })

  it('adds seed, runs and rng version in Monte Carlo mode', () => {
    const text = optimizationToCsv({ ...OPTIMIZATION, mode: 'monteCarlo', seed: 42, runs: 250, rngVersion: 'fmix32-chain-v1' })
    expect(text).toContain('# seed: 42; runs: 250; rngVersion: fmix32-chain-v1')
  })

  it('writes every candidate in index order with exact numbers and quoted ids', () => {
    const rows = dataRows(csv)
    expect(rows[0]).toEqual(['index', 'interventions', 'costCents', 'status', 'reason', 'objective'])
    expect(rows.slice(1).map((row) => row[0])).toEqual(['0', '1', '2', '3'])
    expect(Number(rows[1]![5])).toBe(0.1 + 0.2)
    expect(Number(rows[2]![5])).toBe(1 / 3)
    expect(rows[2]).toEqual(['1', 'iv_a iv_b', '12345', 'feasible', '', String(1 / 3)])
    expect(rows[3]).toEqual(['2', 'iv_c', '999999', 'rejected', 'over_budget', ''])
    expect(rows[4]![1]).toBe('has,comma has"quote')
    expect(rows.every((row) => row.length === 6)).toBe(true)
  })
})

describe('JSON export', () => {
  it('wraps the result unchanged with fingerprint, notice and a clock-injected time', () => {
    const text = toResultJson('comparison', COMPARISON, () => new Date('2026-12-04T10:00:00.000Z'))
    const envelope = JSON.parse(text)
    expect(envelope.kind).toBe('comparison')
    expect(envelope.modelFingerprint).toBe(FP)
    expect(envelope.notice).toBe(EXPORT_DISCLAIMER)
    expect(envelope.exportedAt).toBe('2026-12-04T10:00:00.000Z')
    expect(envelope.result.baseline.series.profit[0]).toBe(BASE_VALUES[0])
    expect(envelope.result.delta.profit).toEqual(DELTAS)
    expect(text.endsWith('\n')).toBe(true)
  })

  it('the notice says it is conditional and not a prediction', () => {
    expect(EXPORT_DISCLAIMER).toMatch(/conditional/i)
    expect(EXPORT_DISCLAIMER).toMatch(/not a prediction/i)
  })

  it('monteCarloToJson uses kind monteCarlo and keeps seed, runs and rng version', () => {
    const result: MonteCarloResult = { modelFingerprint: FP, rngVersion: 'fmix32-chain-v1', seed: 12345, runs: 500, scenarios: [] }
    const envelope = JSON.parse(monteCarloToJson(result))
    expect(envelope.kind).toBe('monteCarlo')
    expect(envelope.result).toEqual(result)
    expect(envelope.modelFingerprint).toBe(FP)
  })
})

describe('downloadText', () => {
  it('does nothing outside a browser', () => {
    expect(() => downloadText('x.csv', 'a', 'text/csv')).not.toThrow()
  })
})
