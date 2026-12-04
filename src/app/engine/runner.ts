/**
 * Study runner: drives a long engine computation without freezing the page.
 *
 * What: advances an engine `StudySession` in small time-boxed slices, yielding
 * to the browser between slices, reporting progress and honouring cancellation.
 *
 * Why: the engine is synchronous by design and leaves scheduling to its caller.
 * The engine guarantees results do not depend on chunk size; this runner only
 * decides when to pause, never what is computed.
 */
import type { Result, SessionProgress, StudySession } from './contract.ts'

/** Target length of one uninterrupted slice of work, in milliseconds (about three frames). */
export const SLICE_BUDGET_MS = 48
/** Units (runs or candidates) per `advance` call; small so the time check is frequent. */
export const UNITS_PER_ADVANCE = 4

export interface StudyHandle<T> {
  /** Resolves with the engine's result; a cancelled study resolves with the engine's E_CANCELLED. */
  readonly done: Promise<Result<T>>
  /** Ask the study to stop at the next slice boundary. */
  cancel(): void
}

export interface RunStudyOptions {
  /** Called after every slice with the engine's own progress numbers. */
  readonly onProgress?: (progress: SessionProgress) => void
  /** Clock, injectable for tests. Defaults to `performance.now`. */
  readonly now?: () => number
  /** Yield primitive, injectable for tests. Defaults to a macrotask (`setTimeout 0`). */
  readonly yieldToHost?: () => Promise<void>
}

/**
 * Give the browser a chance to paint and handle input.
 * `scheduler.yield()` where it exists; otherwise a MessageChannel macrotask,
 * which is not subject to the 4 ms clamp that nested `setTimeout(0)` gets.
 */
const defaultYield = (): Promise<void> => {
  const scheduler = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler
  if (typeof scheduler?.yield === 'function') return scheduler.yield()
  return new Promise((resolve) => {
    const channel = new MessageChannel()
    channel.port1.onmessage = () => {
      channel.port1.close()
      resolve()
    }
    channel.port2.postMessage(null)
  })
}

/**
 * Run an engine session to completion in cooperative slices.
 * @param session a session from `createMonteCarloStudy` or `createOptimization`
 * @param options progress callback and injectable clock/yield for tests
 * @returns a handle with the eventual `Result` and a `cancel` function
 * Failure cases: never rejects for engine failures (they arrive as `ok: false`);
 * rejects only if the engine itself throws, which is a bug in the engine.
 */
export function runStudy<T>(session: StudySession<T>, options: RunStudyOptions = {}): StudyHandle<T> {
  const now = options.now ?? (() => performance.now())
  const yieldToHost = options.yieldToHost ?? defaultYield
  let cancelRequested = false

  const drive = async (): Promise<Result<T>> => {
    for (;;) {
      if (cancelRequested) {
        session.cancel()
        return session.result()
      }
      const sliceStart = now()
      let progress: SessionProgress
      do {
        progress = session.advance(UNITS_PER_ADVANCE)
      } while (!progress.done && now() - sliceStart < SLICE_BUDGET_MS)
      options.onProgress?.(progress)
      if (progress.done) return session.result()
      await yieldToHost()
    }
  }

  return {
    done: drive(),
    cancel: () => {
      cancelRequested = true
    },
  }
}
