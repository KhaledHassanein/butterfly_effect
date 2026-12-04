/**
 * optimizerRules: constants and small lookups for the Fate Weaver workspace.
 * Why: kept apart from the components so they export only components (fast refresh). These
 * helpers read the model and the settings; none computes a model quantity.
 */
import type { Id, Model } from '../../app/engine/contract.ts'
import type { OptimizerSettings } from '../../app/state/studioState.ts'
import { t } from '../../app/strings.ts'

/** Rows shown before a table is cut for display; the CSV export lists every candidate. */
export const TABLE_ROWS_SHOWN = 100

/** The engine searches at most this many interventions at once and refuses a larger set. */
export const CANDIDATE_INTERVENTION_LIMIT = 12

/** The budget limit written in the model, in cents, or undefined when it has none. */
export function modelBudgetCents(model: Model): number | undefined {
  const budget = model.constraints.find((constraint) => constraint.kind === 'budget')
  return budget?.kind === 'budget' ? budget.maxCents : undefined
}

/**
 * Number of interventions currently ticked, as the panel shows them.
 * @param model the model as displayed
 * @param optimizer current settings
 * @returns how many known interventions are in the search pool
 */
export function tickedCount(model: Model, optimizer: OptimizerSettings): number {
  const allIds = model.interventions.map((entry) => entry.id)
  return optimizer.candidateIds === null ? allIds.length : optimizer.candidateIds.filter((id) => allIds.includes(id)).length
}

/**
 * Name a set of interventions by their labels.
 * @param model the model for labels
 * @param ids intervention ids
 * @returns labels joined by commas, or the "no intervention" phrase for an empty set
 */
export function interventionNames(model: Model, ids: readonly Id[]): string {
  if (ids.length === 0) return t('weaver.selected.none')
  return ids.map((id) => model.interventions.find((entry) => entry.id === id)?.label ?? id).join(', ')
}

