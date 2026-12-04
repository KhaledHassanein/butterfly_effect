/**
 * studyRules: small input checks and names for the Thousand Futures workspace.
 * Why: kept apart from the components so they export only components (fast refresh), and
 * so the checks can be tested alone. Nothing here computes a model quantity.
 */
import { BASELINE_SCENARIO_ID, RUNS_MAX, RUNS_MIN, SEED_MAX } from '../../app/state/studioState.ts'
import type { BreachThreshold } from '../../app/engine/contract.ts'
import { t } from '../../app/strings.ts'

const ID_PREFIX = 'breach_'

/** Is this a usable seed (whole number from 0 to the unsigned 32-bit maximum)? Input check only. */
export function isSeedValid(seed: number): boolean {
  return Number.isInteger(seed) && seed >= 0 && seed <= SEED_MAX
}

/** Is this a usable run count (whole number within the engine's limits)? Input check only. */
export function isRunsValid(runs: number): boolean {
  return Number.isInteger(runs) && runs >= RUNS_MIN && runs <= RUNS_MAX
}

/**
 * Make an id for a new question that no existing question uses.
 * @param existing the current questions
 * @returns an id such as "breach_1" matching the engine's id pattern
 */
export function nextThresholdId(existing: readonly BreachThreshold[]): string {
  const used = new Set(existing.map((entry) => entry.id))
  let n = existing.length + 1
  while (used.has(`${ID_PREFIX}${n}`)) n += 1
  return `${ID_PREFIX}${n}`
}

/** Name of a scenario for a table row. */
export function scenarioName(scenarioId: string): string {
  return scenarioId === BASELINE_SCENARIO_ID ? t('futures.scenario.baseline') : t('futures.scenario.selection')
}

