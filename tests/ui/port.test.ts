/**
 * QA: the engine port. A capability may be on only when ALL its engine functions exist.
 */
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import type { EngineApi } from '../../src/app/engine/contract.ts'
import {
  CAPABILITY_REQUIREMENTS,
  ENGINE_CAPABILITIES,
  UNAVAILABLE_ENGINE,
  createEnginePort,
  engineFor,
  type EngineCapability,
} from '../../src/app/engine/port.ts'

/** Written out independently of the source so a silent change to the table is caught. */
const EXPECTED_REQUIREMENTS: Record<EngineCapability, string[]> = {
  validate: ['parseModel', 'validateModel'],
  selection: ['checkSelection'],
  // computeMetric was dropped from this capability on 4 Dec 2026 (browser QA D-05): the studio never calls it,
  // and requiring it made the Ledger say "Simulation: not available" while comparisons were running.
  simulate: ['simulate', 'nominalParameterValues'],
  compare: ['compareScenarios'],
  graph: ['deriveGraph'],
  monteCarlo: ['createMonteCarloStudy'],
  optimize: ['createOptimization'],
}

const ALL_NAMES: (keyof EngineApi)[] = [
  'parseModel',
  'validateModel',
  'checkSelection',
  'simulate',
  'computeMetric',
  'compareScenarios',
  'nominalParameterValues',
  'deriveGraph',
  'createMonteCarloStudy',
  'createOptimization',
]

/** Build an api object whose listed members are (inert) functions. Never called. */
function apiWith(names: readonly string[]): Partial<EngineApi> {
  const api: Record<string, unknown> = {}
  for (const name of names) api[name] = () => undefined
  return api as Partial<EngineApi>
}

describe('createEnginePort', () => {
  it('with no functions: every capability is off and the status is unavailable', () => {
    const port = createEnginePort({})
    for (const capability of ENGINE_CAPABILITIES) expect(port.capabilities[capability]).toBe(false)
    expect(port.status).toBe('unavailable')
    expect(UNAVAILABLE_ENGINE.status).toBe('unavailable')
  })

  it('the requirement table matches the contract', () => {
    expect(Object.keys(CAPABILITY_REQUIREMENTS).sort()).toEqual(Object.keys(EXPECTED_REQUIREMENTS).sort())
    for (const capability of ENGINE_CAPABILITIES) {
      expect([...CAPABILITY_REQUIREMENTS[capability]].sort()).toEqual([...EXPECTED_REQUIREMENTS[capability]].sort())
    }
  })

  it('property: a capability is on exactly when every required function is present', () => {
    fc.assert(
      fc.property(fc.subarray(ALL_NAMES), (present) => {
        const port = createEnginePort(apiWith(present))
        for (const capability of ENGINE_CAPABILITIES) {
          const expected = EXPECTED_REQUIREMENTS[capability].every((name) => present.includes(name as keyof EngineApi))
          expect(port.capabilities[capability]).toBe(expected)
        }
      }),
      { numRuns: 300 },
    )
  })

  it('property: status follows the number of capabilities that are on', () => {
    fc.assert(
      fc.property(fc.subarray(ALL_NAMES), (present) => {
        const port = createEnginePort(apiWith(present))
        const on = ENGINE_CAPABILITIES.filter((capability) => port.capabilities[capability]).length
        const expected = on === 0 ? 'unavailable' : on === ENGINE_CAPABILITIES.length ? 'available' : 'partial'
        expect(port.status).toBe(expected)
      }),
      { numRuns: 300 },
    )
  })

  it('all functions: available; a missing half of one capability: partial, that capability off', () => {
    expect(createEnginePort(apiWith(ALL_NAMES)).status).toBe('available')
    const withoutMetric = ALL_NAMES.filter((name) => name !== 'nominalParameterValues')
    const port = createEnginePort(apiWith(withoutMetric))
    expect(port.status).toBe('partial')
    expect(port.capabilities.simulate).toBe(false)
    expect(port.capabilities.compare).toBe(true)
  })

  it('a member that is not a function does not count', () => {
    const api = { parseModel: 1, validateModel: () => undefined, checkSelection: 'yes' } as unknown as Partial<EngineApi>
    const port = createEnginePort(api)
    expect(port.capabilities.validate).toBe(false)
    expect(port.capabilities.selection).toBe(false)
  })

  it('the port is frozen', () => {
    const port = createEnginePort(apiWith(ALL_NAMES))
    expect(Object.isFrozen(port)).toBe(true)
    expect(Object.isFrozen(port.capabilities)).toBe(true)
    expect(Object.isFrozen(port.api)).toBe(true)
  })
})

describe('engineFor', () => {
  it('returns null for every capability when the engine is off', () => {
    for (const capability of ENGINE_CAPABILITIES) expect(engineFor(UNAVAILABLE_ENGINE, capability)).toBeNull()
  })

  it('returns the api only for capabilities that are on', () => {
    const port = createEnginePort(apiWith(['checkSelection', 'compareScenarios']))
    expect(engineFor(port, 'selection')).not.toBeNull()
    expect(engineFor(port, 'compare')).not.toBeNull()
    expect(engineFor(port, 'monteCarlo')).toBeNull()
    expect(engineFor(port, 'validate')).toBeNull()
  })
})
