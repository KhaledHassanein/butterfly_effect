/**
 * Outline counts: how many of each thing a model document lists.
 *
 * What: counts variables by type, interventions, objectives and constraints, and reads the
 * horizon and time step exactly as written.
 * Why: the validation report must say what the file contains even when the engine is absent.
 * This only counts entries in the document. It evaluates nothing and validates nothing, and it
 * tolerates a malformed document (missing or wrongly typed fields show as absent).
 */
import type { Model } from '../../app/engine/contract.ts'

export interface ModelCounts {
  readonly variables: number
  readonly parameters: number
  readonly states: number
  readonly derived: number
  readonly interventions: number
  readonly objectives: number
  readonly constraints: number
  /** Horizon in steps as written, or null when it is missing or not a number. */
  readonly horizon: number | null
  /** Time step as written, or null when it is missing or malformed. */
  readonly timeStep: { readonly value: number; readonly unit: string } | null
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Count what a document lists.
 * @param model a model as authored (not necessarily valid)
 * @returns the counts; fields that are missing in the document are null
 */
export function countModel(model: Model): ModelCounts {
  const variables = Array.isArray(model.variables) ? model.variables : []
  const ofType = (type: string) => variables.filter((variable) => variable.type === type).length
  const length = (list: unknown) => (Array.isArray(list) ? list.length : 0)
  const step: unknown = model.timeStep
  const horizon: unknown = model.horizon
  return {
    variables: variables.length,
    parameters: ofType('parameter'),
    states: ofType('state'),
    derived: ofType('derived'),
    interventions: length(model.interventions),
    objectives: length(model.objectives),
    constraints: length(model.constraints),
    horizon: typeof horizon === 'number' && Number.isFinite(horizon) ? horizon : null,
    timeStep:
      isRecord(step) && typeof step.value === 'number' && typeof step.unit === 'string'
        ? { value: step.value, unit: step.unit }
        : null,
  }
}
