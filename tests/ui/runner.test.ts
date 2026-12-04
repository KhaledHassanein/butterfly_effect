/**
 * QA: the study runner, driven with a scripted session and an injected clock.
 */
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import type { SessionProgress } from '../../src/app/engine/contract.ts'
import { SLICE_BUDGET_MS, UNITS_PER_ADVANCE, runStudy } from '../../src/app/engine/runner.ts'
import { CANCELLED_ERROR, createScriptedSession } from './fixtures/scriptedSession.ts'

const noYield = (): Promise<void> => Promise.resolve()

/** A clock that moves forward by `step` milliseconds on every reading. */
function steppingClock(steps: readonly number[]): () => number {
  let time = 0
  let index = 0
  return () => {
    time += steps[index % steps.length]!
    index += 1
    return time
  }
}

const triangular = (n: number): number => (n * (n + 1)) / 2

describe('runStudy', () => {
  it('completes and returns the session result', async () => {
    const session = createScriptedSession(37)
    const handle = runStudy(session, { now: steppingClock([1]), yieldToHost: noYield })
    expect(await handle.done).toEqual({ ok: true, value: { sum: triangular(37) } })
    expect(session.earlyResultCalls).toBe(0)
    expect(session.cancelCalls).toBe(0)
  })

  it('reports monotonic progress and ends with done', async () => {
    const session = createScriptedSession(50)
    const seen: SessionProgress[] = []
    // 100 ms per reading: exactly one advance per slice, so many slices.
    await runStudy(session, { now: steppingClock([100]), yieldToHost: noYield, onProgress: (p) => seen.push(p) }).done
    expect(seen.length).toBeGreaterThan(5)
    for (let index = 1; index < seen.length; index += 1) {
      expect(seen[index]!.completed).toBeGreaterThanOrEqual(seen[index - 1]!.completed)
    }
    expect(seen.at(-1)).toEqual({ completed: 50, total: 50, done: true })
    expect(seen.slice(0, -1).every((progress) => !progress.done)).toBe(true)
  })

  it('advance always receives a whole number of at least one', async () => {
    const session = createScriptedSession(23)
    await runStudy(session, { now: steppingClock([7]), yieldToHost: noYield }).done
    expect(session.advanceCalls.length).toBeGreaterThan(0)
    for (const units of session.advanceCalls) {
      expect(Number.isInteger(units)).toBe(true)
      expect(units).toBeGreaterThanOrEqual(1)
    }
    expect(UNITS_PER_ADVANCE).toBeGreaterThanOrEqual(1)
  })

  it('a zero-unit session still finishes', async () => {
    const session = createScriptedSession(0)
    expect(await runStudy(session, { now: steppingClock([1]), yieldToHost: noYield }).done).toEqual({
      ok: true,
      value: { sum: 0 },
    })
  })

  it('yields to the host between slices when slices are slow', async () => {
    const session = createScriptedSession(40)
    let yields = 0
    await runStudy(session, {
      now: steppingClock([SLICE_BUDGET_MS + 1]),
      yieldToHost: () => {
        yields += 1
        return Promise.resolve()
      },
    }).done
    expect(yields).toBeGreaterThan(0)
  })

  it('cancel() reaches the session and the cancelled result is returned', async () => {
    const session = createScriptedSession(1000)
    const handle = runStudy(session, { now: steppingClock([SLICE_BUDGET_MS + 1]), yieldToHost: noYield })
    handle.cancel()
    const result = await handle.done
    expect(result).toEqual({ ok: false, error: CANCELLED_ERROR })
    expect(session.cancelCalls).toBe(1)
    expect(session.advanceAfterCancel).toBe(0)
    expect(session.earlyResultCalls).toBe(0)
  })

  it('cancel after completion changes nothing', async () => {
    const session = createScriptedSession(5)
    const handle = runStudy(session, { now: steppingClock([1]), yieldToHost: noYield })
    const result = await handle.done
    handle.cancel()
    expect(result.ok).toBe(true)
    expect(session.cancelCalls).toBe(0)
  })

  it('property: the final result does not depend on the clock', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: 120 }),
        fc.array(fc.integer({ min: 0, max: 200 }), { minLength: 1, maxLength: 12 }),
        async (total, steps) => {
          const session = createScriptedSession(total)
          const result = await runStudy(session, { now: steppingClock(steps), yieldToHost: noYield }).done
          expect(result).toEqual({ ok: true, value: { sum: triangular(total) } })
          expect(session.earlyResultCalls).toBe(0)
          expect(session.advanceCalls.every((units) => Number.isInteger(units) && units >= 1)).toBe(true)
        },
      ),
      { numRuns: 100 },
    )
  })

  it('property: cancelling at a random point never calls result() early or advances after cancel', async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 1, max: 200 }), fc.integer({ min: 0, max: 6 }), async (total, yieldsBeforeCancel) => {
        const session = createScriptedSession(total)
        let yields = 0
        // Handle is assigned before the first yield resolves.
        const holder: { cancel?: () => void } = {}
        const handle = runStudy(session, {
          now: steppingClock([SLICE_BUDGET_MS + 1]),
          yieldToHost: () => {
            yields += 1
            if (yields === yieldsBeforeCancel) holder.cancel?.()
            return Promise.resolve()
          },
        })
        holder.cancel = handle.cancel
        const result = await handle.done
        expect(session.earlyResultCalls).toBe(0)
        expect(session.advanceAfterCancel).toBe(0)
        if (!result.ok) expect(result.error.code).toBe('E_CANCELLED')
        else expect(result.value.sum).toBe(triangular(total))
      }),
      { numRuns: 100 },
    )
  })
})
