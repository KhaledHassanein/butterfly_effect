/**
 * QA: the engine binding. The port must reflect exactly what `src/core/index.ts` exports,
 * today (file absent) and on the day the core lands.
 */
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { discoverEngine, pickEngineApi } from '../../src/app/engine/binding.ts'
import { CAPABILITY_REQUIREMENTS, ENGINE_CAPABILITIES } from '../../src/app/engine/port.ts'

const CORE_INDEX = resolve(import.meta.dirname, '../../src/core/index.ts')
const coreExists = existsSync(CORE_INDEX)

/** Same module discovery, written separately here, to compute the expected exports. */
const coreModules = import.meta.glob<Record<string, unknown>>('../../src/core/index.ts', { eager: true })

describe('discoverEngine', () => {
  it('finds the core exactly when src/core/index.ts exists', () => {
    expect(Object.keys(coreModules).length).toBe(coreExists ? 1 : 0)
  })

  it('capabilities equal what the core exports (all false while the file is absent)', () => {
    const exports = Object.values(coreModules)[0]
    const port = discoverEngine()
    for (const capability of ENGINE_CAPABILITIES) {
      const expected = exports
        ? CAPABILITY_REQUIREMENTS[capability].every((name) => typeof exports[name] === 'function')
        : false
      expect(port.capabilities[capability], capability).toBe(expected)
    }
    if (!coreExists) expect(port.status).toBe('unavailable')
  })

  it('never invents a function: every function on the port came from the core module', () => {
    const exports = Object.values(coreModules)[0] ?? {}
    for (const [name, fn] of Object.entries(discoverEngine().api)) {
      expect(fn).toBe(exports[name])
    }
  })
})

describe('pickEngineApi', () => {
  it('returns nothing for an absent module', () => {
    expect(pickEngineApi(undefined)).toEqual({})
  })

  it('keeps contract functions, drops non-functions and unknown names', () => {
    const picked = pickEngineApi({
      parseModel: () => undefined,
      validateModel: 'not a function',
      simulate: 42,
      deriveGraph: () => undefined,
      somethingElse: () => undefined,
      default: () => undefined,
    })
    expect(Object.keys(picked).sort()).toEqual(['deriveGraph', 'parseModel'])
  })
})
