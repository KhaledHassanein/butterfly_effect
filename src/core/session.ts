/**
 * Generic chunked study session (design §4): a long computation the caller advances in pieces.
 *
 * Why: the core is synchronous and never schedules anything. A Web Worker, an interface loop or a
 * command-line tool calls `advance(n)` repeatedly, updates a progress bar between calls and may
 * call `cancel()`. Because units are always processed in index order and the result is assembled
 * once at the end, the result cannot depend on the chunk sizes used (ST §4.1, OPT §2.4).
 */

import type { Result } from "./errors.ts";
import { err } from "./errors.ts";

/** Progress after an `advance` call. */
export interface SessionProgress {
  /** Units finished so far (runs for Monte Carlo, candidates for the optimiser). */
  readonly completed: number;
  readonly total: number;
  /** True when no further `advance` call will do work: all units finished, or cancelled. */
  readonly done: boolean;
}

/** A long computation advanced in chunks by its caller. */
export interface StudySession<T> {
  /** Total number of units. */
  readonly total: number;
  /**
   * Process up to `maxUnits` further units, in index order.
   * @param maxUnits - A positive number; `Infinity` runs to the end. Anything else counts as 1,
   *   so a loop around `advance` always makes progress.
   */
  advance(maxUnits: number): SessionProgress;
  /** Stop the study. Later `advance` calls do nothing; `result()` returns `E_CANCELLED`. */
  cancel(): void;
  /**
   * The study result once every unit is done.
   * @returns The value built by the study; or `E_CANCELLED` (with the completed-unit count under
   *   the study's own key, e.g. `completedRuns`) after `cancel()`, and also, with
   *   `reason: "notFinished"`, when called before the last unit. Never partial statistics.
   */
  result(): Result<T>;
}

/**
 * Build a session from a per-unit step and a final assembly function.
 *
 * @param total - Number of units (a non-negative integer).
 * @param step - Processes unit `index` (0-based). Called exactly once per unit, in order. It must
 *   record its outcome by unit index, so the final result is independent of chunking.
 * @param finish - Assembles the result after the last unit; called at most once, and cached.
 * @param completedKey - Payload key for `E_CANCELLED`, e.g. "completedRuns".
 * @param partial - Optional: extra `E_CANCELLED` details describing what was finished before the
 *   stop (the optimiser's candidate table, R10.15). Never statistics over an incomplete study.
 * @returns The session.
 */
export function createSession<T>(
  total: number,
  step: (index: number) => void,
  finish: () => Result<T>,
  completedKey: string,
  partial?: () => Readonly<Record<string, unknown>>,
): StudySession<T> {
  let completed = 0;
  let cancelled = false;
  let cached: Result<T> | undefined;

  const progress = (): SessionProgress => ({ completed, total, done: cancelled || completed >= total });

  return {
    total,
    advance(maxUnits: number): SessionProgress {
      if (cancelled) return progress();
      const budget = maxUnits >= 1 ? Math.floor(maxUnits) : 1; // NaN and non-positive count as 1
      const stop = Math.min(total, completed + budget);
      while (completed < stop) {
        step(completed);
        completed++;
      }
      return progress();
    },
    cancel(): void {
      // Cancelling a finished study changes nothing: its result already exists.
      if (completed < total) cancelled = true;
    },
    result(): Result<T> {
      if (cancelled) return err("E_CANCELLED", { ...partial?.(), [completedKey]: completed });
      if (completed < total) {
        return err("E_CANCELLED", { ...partial?.(), [completedKey]: completed, reason: "notFinished" });
      }
      cached ??= finish();
      return cached;
    },
  };
}
