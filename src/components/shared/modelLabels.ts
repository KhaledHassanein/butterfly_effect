/**
 * Model label helpers: turning ids into the words the model's author wrote.
 *
 * What: variable lookup, metric labels ("Orders (final value)"), and a safe window phrase.
 * Why: three workspaces name metrics the same way, so that wording lives in one place.
 * These helpers only look things up and format; they derive no model quantity.
 */
import type { Aggregate, Id, Intervention, Model, Variable } from '../../app/engine/contract.ts'
import { t } from '../../app/strings.ts'

/**
 * Find a variable in the model.
 * @param model the model as displayed, or null
 * @param id variable id
 * @returns the variable, or undefined when the id is not in the model
 */
export function findVariable(model: Model | null, id: Id): Variable | undefined {
  return model?.variables.find((variable) => variable.id === id)
}

/** The author's label for a variable, or its id when the model does not list it. */
export function variableLabel(model: Model | null, id: Id): string {
  return findVariable(model, id)?.label ?? id
}

/** The unit text of a variable, or an empty string when unknown. */
export function variableUnit(model: Model | null, id: Id): string {
  return findVariable(model, id)?.unit ?? ''
}

/** Plain-words name of an aggregate, for example "final value". */
export function aggregateLabel(aggregate: Aggregate): string {
  return t(`shared.aggregate.${aggregate}`)
}

/**
 * Name a metric (a variable plus how it is summarised over the horizon).
 * @param model the model as displayed
 * @param metric variable id and aggregate
 * @returns for example "Backlog (highest value)"
 */
export function metricLabel(model: Model | null, metric: { readonly variable: Id; readonly aggregate: Aggregate }): string {
  return t('shared.metric.label', {
    variable: variableLabel(model, metric.variable),
    aggregate: aggregateLabel(metric.aggregate),
  })
}

/**
 * Describe the window of an intervention as the model's rules define it.
 * The foundation defines the window as start <= t <= min(horizon, start + duration - 1),
 * with start defaulting to 1 and duration to the horizon. Writing "ticks a to b" needs that
 * end tick; it restates the documented window and is not a model result.
 * @param intervention the intervention as written
 * @param horizon the model's horizon in ticks
 * @returns for example "time steps 5 to 18" or "the whole horizon"
 */
export function windowText(intervention: Intervention, horizon: number): string {
  const { start, duration } = intervention
  if (start === undefined && duration === undefined) return t('realities.intervention.windowWhole')
  const from = start ?? 1
  const end = duration === undefined ? horizon : Math.min(horizon, from + duration - 1)
  return t('realities.intervention.window', { start: from, end })
}
