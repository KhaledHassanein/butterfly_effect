/**
 * TEST DOUBLE: a scripted `StudySession`.
 *
 * What: counts units one by one and returns a hand-written result at the end.
 * Why: the runner tests need a session whose behaviour is known in advance. It
 * is NOT a simulator: the "result" is a running sum of unit indexes, which is
 * independent of how the caller chunks the work. It records every call so tests
 * can check how the runner drove it.
 */
import type { CoreError, Result, SessionProgress, StudySession } from '../../../src/app/engine/contract.ts'

export interface ScriptedSession extends StudySession<{ readonly sum: number }> {
  /** Every `maxUnits` argument received, in order. */
  readonly advanceCalls: number[]
  /** Times `cancel()` was called. */
  cancelCalls: number
  /** Calls to `result()` made before the session was done or cancelled (a protocol violation). */
  earlyResultCalls: number
  /** Calls to `advance()` made after `cancel()` (a protocol violation). */
  advanceAfterCancel: number
}

export const CANCELLED_ERROR: CoreError = { code: 'E_CANCELLED', details: {} }

/**
 * @param total number of units of work
 * @returns a session whose result is `{ sum: 1 + 2 + ... + total }`, or E_CANCELLED after cancel
 */
export function createScriptedSession(total: number): ScriptedSession {
  let completed = 0
  let sum = 0
  let cancelled = false
  const session: ScriptedSession = {
    total,
    advanceCalls: [],
    cancelCalls: 0,
    earlyResultCalls: 0,
    advanceAfterCancel: 0,
    advance(maxUnits: number): SessionProgress {
      session.advanceCalls.push(maxUnits)
      if (cancelled) session.advanceAfterCancel += 1
      const step = Math.max(0, Math.min(maxUnits, total - completed))
      for (let index = 0; index < step; index += 1) sum += completed + index + 1
      completed += step
      return { completed, total, done: completed >= total }
    },
    cancel() {
      session.cancelCalls += 1
      cancelled = true
    },
    result(): Result<{ readonly sum: number }> {
      if (!cancelled && completed < total) session.earlyResultCalls += 1
      return cancelled ? { ok: false, error: CANCELLED_ERROR } : { ok: true, value: { sum } }
    },
  }
  return session
}
