/**
 * Engine guard: turns an unexpected engine exception into an error value.
 *
 * What: wraps one engine call. The engine's contract is to return a `Result`
 * and never throw, but an independent audit found inputs where the published
 * core does throw (for example a document nested about a thousand levels deep
 * overflows the stack; see docs/product/ENGINE_INTEGRATION_AUDIT.md, D1, D2).
 *
 * Why: a thrown exception would blank the studio. With the guard the person
 * sees an honest error notice and no result. The guard calculates nothing and
 * never substitutes a value: a failed call yields an error, full stop. It can
 * be removed once the core guarantees it never throws.
 */
import type { CoreError, ErrorCode, Result } from './contract.ts'

/**
 * Studio-side code shown when the engine threw instead of returning an error.
 * It is not one of the engine's codes, so it is cast at this single point; the
 * `X_` prefix keeps it visibly apart from the engine's `E_` and `W_` codes.
 */
export const ENGINE_FAILURE_CODE = 'X_ENGINE_FAILURE' as ErrorCode

function failureFrom(thrown: unknown): CoreError {
  return { code: ENGINE_FAILURE_CODE, details: { message: thrown instanceof Error ? thrown.message : String(thrown) } }
}

/**
 * Run an engine call that returns a `Result`, converting a throw into an error result.
 * @param call the engine call, as a function with no arguments
 * @returns the engine's own result, or an `X_ENGINE_FAILURE` error carrying the exception message
 */
export function guardResult<T>(call: () => Result<T>): Result<T> {
  try {
    return call()
  } catch (thrown) {
    return { ok: false, error: failureFrom(thrown) }
  }
}

/**
 * Run an engine call that returns a plain value, converting a throw into null.
 * @param call the engine call, as a function with no arguments
 * @returns the engine's value, or null when it threw (the caller shows "unavailable")
 */
export function guardValue<T>(call: () => T): T | null {
  try {
    return call()
  } catch {
    return null
  }
}
