/**
 * Tests for the engine guard (src/app/engine/guard.ts).
 *
 * What: a thrown engine exception becomes an error value; a normal result
 * passes through untouched. The last test feeds the REAL engine a document
 * nested deeper than its parser survives (audit finding D1) and checks the
 * studio still gets an error value rather than an exception.
 * Why: the studio must show an honest error, never a blank page, and the guard
 * must never invent or alter a result.
 */
import { describe, expect, it } from 'vitest'
import { discoverEngine } from '../../src/app/engine/binding.ts'
import type { Result } from '../../src/app/engine/contract.ts'
import { ENGINE_FAILURE_CODE, guardResult, guardValue } from '../../src/app/engine/guard.ts'
import { hasString } from '../../src/app/strings.ts'

/** Deep enough to overflow a recursive parser; the audit saw failures near 1,000 levels. */
const NESTING_DEPTH = 5_000

describe('guardResult', () => {
  it('passes a successful result through unchanged', () => {
    const result: Result<number> = { ok: true, value: 42 }
    expect(guardResult(() => result)).toBe(result)
  })

  it('passes an engine error through unchanged', () => {
    const result: Result<number> = { ok: false, error: { code: 'E_CYCLE', details: { cycle: ['a', 'b'] } } }
    expect(guardResult(() => result)).toBe(result)
  })

  it('turns a thrown exception into an error value carrying the message', () => {
    const guarded = guardResult<number>(() => {
      throw new RangeError('Maximum call stack size exceeded')
    })
    expect(guarded).toEqual({
      ok: false,
      error: { code: ENGINE_FAILURE_CODE, details: { message: 'Maximum call stack size exceeded' } },
    })
  })

  it('has a catalogue message for the studio-side failure code', () => {
    expect(hasString(`error.${ENGINE_FAILURE_CODE}`)).toBe(true)
  })
})

describe('guardValue', () => {
  it('returns the value, or null when the call throws', () => {
    expect(guardValue(() => 'graph')).toBe('graph')
    expect(
      guardValue(() => {
        throw new Error('boom')
      }),
    ).toBeNull()
  })
})

describe('the real engine behind the guard', () => {
  it('yields an error value, not an exception, for a deeply nested document', () => {
    const port = discoverEngine()
    const text = `${'['.repeat(NESTING_DEPTH)}${']'.repeat(NESTING_DEPTH)}`
    const guarded = guardResult(() => port.api.parseModel!(text))
    expect(guarded.ok).toBe(false)
  })
})
