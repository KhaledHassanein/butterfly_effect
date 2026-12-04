/**
 * Model document helpers: reading and editing the JSON text a user loaded.
 *
 * What: a tolerant "outline" reader that lets the studio list what a document
 * says (ids, labels, units, authored expressions) and helpers that rewrite the
 * document when the user edits a parameter or an intervention.
 *
 * Why: the document is the user's own text and can be shown as written even
 * when the engine is unavailable. An outline is NOT validation: only the
 * engine's `validateModel` decides whether a model is valid, and nothing here
 * evaluates an expression.
 */
import type { Distribution, Id, Intervention, Model, Variable } from '../engine/contract.ts'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Outcome of reading a document's text. */
export type DocumentRead =
  | { readonly ok: true; readonly json: unknown; readonly outline: Model | null }
  | { readonly ok: false; readonly syntaxError: string }

const isText = (value: unknown): value is string => typeof value === 'string'
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

/** Does a variable entry carry every field the screens read? (Shape only; values are not judged.) */
function variableIsListable(entry: unknown): boolean {
  if (!isRecord(entry) || !isText(entry.id) || !isText(entry.label) || !isText(entry.unit)) return false
  if (!isRecord(entry.source) || !isText(entry.source.kind) || !isText(entry.source.note)) return false
  if (entry.bounds !== undefined && !isRecord(entry.bounds)) return false
  if (entry.type === 'parameter') return isRecord(entry.distribution) && isText(entry.distribution.kind)
  if (entry.type === 'state') return isNumber(entry.initial) && isRecord(entry.expr)
  return entry.type === 'derived' && isRecord(entry.expr)
}

const interventionIsListable = (entry: unknown): boolean =>
  isRecord(entry) && isText(entry.id) && isText(entry.label) && isText(entry.target) && isNumber(entry.value) && isNumber(entry.costCents)

const objectiveIsListable = (entry: unknown): boolean =>
  isRecord(entry) &&
  isText(entry.id) &&
  isText(entry.variable) &&
  isText(entry.aggregate) &&
  (entry.direction === 'minimize' || entry.direction === 'maximize')

const constraintIsListable = (entry: unknown): boolean =>
  isRecord(entry) && (entry.kind === 'budget' ? isNumber(entry.maxCents) : entry.kind === 'metricBound' && isText(entry.variable))

/**
 * Read a document for display only.
 * @param input parsed JSON of unknown shape
 * @returns the document typed as a `Model` AS AUTHORED when every entry has the
 * fields the screens list (ids, labels, units, sources, an expression or a
 * distribution, and so on); otherwise null, and the studio shows no outline.
 * Missing optional lists become empty. This is a shape read so the screens can
 * list the document safely. It is not validation: values, references and
 * equations are judged only by the engine.
 */
export function readModelOutline(input: unknown): Model | null {
  if (!isRecord(input) || !Array.isArray(input.variables) || !input.variables.every(variableIsListable)) return null
  const lists = {
    interventions: input.interventions ?? [],
    objectives: input.objectives ?? [],
    constraints: input.constraints ?? [],
  }
  if (!Array.isArray(lists.interventions) || !lists.interventions.every(interventionIsListable)) return null
  if (!Array.isArray(lists.objectives) || !lists.objectives.every(objectiveIsListable)) return null
  if (!Array.isArray(lists.constraints) || !lists.constraints.every(constraintIsListable)) return null
  return { ...input, ...lists } as unknown as Model
}

/**
 * Parse document text and read its outline.
 * @param text the JSON text the user loaded
 * @returns the parsed JSON and outline, or the JSON syntax error message
 */
export function readDocument(text: string): DocumentRead {
  try {
    const json: unknown = JSON.parse(text)
    return { ok: true, json, outline: readModelOutline(json) }
  } catch (error) {
    return { ok: false, syntaxError: error instanceof Error ? error.message : String(error) }
  }
}

/** Indentation used when the studio rewrites a document. */
const DOCUMENT_INDENT = 2

/**
 * Serialise an edited model back to document text.
 * @param model the edited model
 * @returns pretty-printed JSON
 */
export function serializeModel(model: Model): string {
  return `${JSON.stringify(model, null, DOCUMENT_INDENT)}\n`
}

/**
 * Replace one parameter's distribution (the user edited an assumption).
 * @param model the current document
 * @param parameterId the parameter to change
 * @param distribution the new description of its value
 * @returns a new model; unchanged when the id is not a parameter
 */
export function withParameterDistribution(model: Model, parameterId: Id, distribution: Distribution): Model {
  const variables = model.variables.map(
    (variable): Variable =>
      variable.id === parameterId && variable.type === 'parameter' ? { ...variable, distribution } : variable,
  )
  return { ...model, variables }
}

/** Fields of an intervention the studio lets the user configure. */
export type InterventionEdit = Partial<Pick<Intervention, 'value' | 'start' | 'duration' | 'costCents'>>

/**
 * Change an intervention's value, window or cost.
 * @param model the current document
 * @param interventionId the intervention to change
 * @param edit the fields to replace; `undefined` for start or duration removes the field (engine default)
 * @returns a new model; unchanged when the id is unknown
 */
export function withInterventionEdit(model: Model, interventionId: Id, edit: InterventionEdit): Model {
  const interventions = model.interventions.map((intervention): Intervention => {
    if (intervention.id !== interventionId) return intervention
    const merged: Record<string, unknown> = { ...intervention, ...edit }
    for (const key of Object.keys(merged)) {
      if (merged[key] === undefined) delete merged[key]
    }
    return merged as unknown as Intervention
  })
  return { ...model, interventions }
}
