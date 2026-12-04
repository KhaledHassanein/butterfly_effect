/**
 * Integration: the studio's engine port bound to the REAL computational core,
 * run on the Pumpkin & Co. example.
 *
 * What: checks that the build discovers the published core, that the example
 * loads through the same `parseModel` path the studio uses, and that the
 * engine reproduces the audited research benchmarks.
 *
 * Why: every figure the studio shows for this example comes from these calls.
 * The expected values below are copied from the research documents
 * (docs/research/ECOMMERCE_MODEL.md section 7 and VERIFICATION_BENCHMARKS.md),
 * at the precision printed there. They were NOT taken from engine output and
 * must never be edited to make a failing test pass: a mismatch is a finding to
 * investigate and report.
 */
import { describe, expect, it } from 'vitest'
import { discoverEngine } from '../../src/app/engine/binding.ts'
import type { ComparisonResult, ValidatedModel } from '../../src/app/engine/contract.ts'
import { EXAMPLES, PRIMARY_EXAMPLE_ID, findExample } from '../../src/examples/index.ts'

const port = discoverEngine()
const example = findExample(PRIMARY_EXAMPLE_ID)
if (!example) throw new Error('The primary example is missing from the registry')

/** Research figures are printed to the nearest cent, so allow half a cent. */
const HALF_CENT = 0.5
/** The research prints the peak backlog to one decimal place. */
const BACKLOG_TOLERANCE = 0.05

const BASELINE_PROFIT_CENTS = 626_964
const PROFIT_OBJECTIVE = 'obj_profit'
const BACKLOG_OBJECTIVE = 'obj_backlog'

function loadExample(): ValidatedModel {
  const parsed = port.api.parseModel!(example!.modelText)
  if (!parsed.ok) throw new Error(`Example failed to load: ${parsed.error.code}`)
  return parsed.value
}

function compare(model: ValidatedModel, selection: readonly string[]): ComparisonResult {
  const compared = port.api.compareScenarios!(model, selection)
  if (!compared.ok) throw new Error(`Comparison failed: ${compared.error.code}`)
  return compared.value
}

function objective(result: ComparisonResult, objectiveId: string): ComparisonResult['objectives'][number] {
  const found = result.objectives.find((entry) => entry.objectiveId === objectiveId)
  if (!found) throw new Error(`Objective ${objectiveId} is missing from the comparison`)
  return found
}

describe('engine binding', () => {
  it('finds the published deterministic core', () => {
    expect(port.capabilities.validate).toBe(true)
    expect(port.capabilities.compare).toBe(true)
    expect(port.capabilities.graph).toBe(true)
  })

  it('binds Monte Carlo and optimisation now that the core publishes them', () => {
    expect(port.capabilities.monteCarlo).toBe(true)
    expect(port.capabilities.optimize).toBe(true)
    expect(typeof port.api.createMonteCarloStudy).toBe('function')
    expect(typeof port.api.createOptimization).toBe('function')
    expect(port.status).toBe('available')
  })
})

describe('every shipped example loads through the real engine', () => {
  for (const scenario of EXAMPLES) {
    it(`${scenario.id} is a valid model`, () => {
      const parsed = port.api.parseModel!(scenario.modelText)
      expect(parsed.ok).toBe(true)
    })
  }
})

describe('Pumpkin & Co. on the real engine', () => {
  const model = loadExample()

  it('loads with a fingerprint and only the expected unused-variable warning', () => {
    expect(model.fingerprint).toMatch(/^sha256:[0-9a-f]{64}$/)
    expect(model.diagnostics.map((entry) => entry.code)).toEqual(['W_UNUSED_VARIABLE'])
  })

  it('reproduces the baseline cumulative profit exactly', () => {
    const result = compare(model, [])
    expect(objective(result, PROFIT_OBJECTIVE).baseline).toBe(BASELINE_PROFIT_CENTS)
    expect(objective(result, PROFIT_OBJECTIVE).difference).toBe(0)
    expect(result.baseline.boundsViolated).toBe(false)
    expect(result.baseline.diagnostics).toEqual([])
  })

  it.each([
    { name: 'doubled advertising for 14 days', selection: ['iv_ads_always'], profit: 487_954 },
    { name: 'discount alone', selection: ['iv_discount'], profit: 577_267 },
    { name: 'peak advertising with temporary pickers', selection: ['iv_ads_peak', 'iv_temps'], profit: 686_589.6 },
  ])('reproduces the profit for $name', ({ selection, profit }) => {
    const result = compare(model, selection)
    expect(Math.abs(objective(result, PROFIT_OBJECTIVE).scenario - profit)).toBeLessThanOrEqual(HALF_CENT)
  })

  it.each([
    { name: 'peak advertising alone', selection: ['iv_ads_peak'], difference: 3_771 },
    { name: 'temporary pickers alone', selection: ['iv_temps'], difference: -42_240 },
    { name: 'both together', selection: ['iv_ads_peak', 'iv_temps'], difference: 59_626 },
  ])('reproduces the profit difference for $name', ({ selection, difference }) => {
    const result = compare(model, selection)
    expect(Math.abs(objective(result, PROFIT_OBJECTIVE).difference - difference)).toBeLessThanOrEqual(HALF_CENT)
  })

  it('reproduces the peak backlog under the discount', () => {
    const result = compare(model, ['iv_discount'])
    expect(Math.abs(objective(result, BACKLOG_OBJECTIVE).scenario - 98.0)).toBeLessThanOrEqual(BACKLOG_TOLERANCE)
  })

  it('gives the same result whatever order the interventions are listed in', () => {
    const forward = compare(model, ['iv_ads_peak', 'iv_temps'])
    const reversed = compare(model, ['iv_temps', 'iv_ads_peak'])
    expect(reversed.scenario.series).toEqual(forward.scenario.series)
  })

  it('refuses two interventions that overlap on the same parameter', () => {
    const compared = port.api.compareScenarios!(model, ['iv_ads_peak', 'iv_ads_always'])
    expect(compared.ok).toBe(false)
    if (!compared.ok) expect(compared.error.code).toBe('E_INTERVENTION_CONFLICT')
  })

  it('refuses an intervention the model does not define', () => {
    const compared = port.api.compareScenarios!(model, ['iv_not_in_the_model'])
    expect(compared.ok).toBe(false)
    if (!compared.ok) expect(compared.error.code).toBe('E_UNKNOWN_INTERVENTION')
  })

  it('derives a dependency graph with one node per variable', () => {
    const graph = port.api.deriveGraph!(model)
    expect(graph.nodes).toHaveLength(model.model.variables.length)
    expect(graph.edges.length).toBeGreaterThan(0)
  })
})

describe('malformed documents never throw', () => {
  it.each([
    ['empty text', ''],
    ['not JSON', '{ not json'],
    ['an array', '[]'],
    ['null', 'null'],
    ['an empty object', '{}'],
  ])('%s is reported as an error value', (_name, text) => {
    const parsed = port.api.parseModel!(text)
    expect(parsed.ok).toBe(false)
  })
})
