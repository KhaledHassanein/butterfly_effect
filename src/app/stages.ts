/**
 * The six stages of the studio and their order.
 * Kept in `src/app` (not in a component) so state, routing and components all
 * share one definition without the state layer importing UI code.
 */

export const STAGE_ORDER = ['oracle', 'web', 'realities', 'futures', 'weaver', 'method'] as const

/**
 * oracle: choose or import a model · web: explore it · realities: baseline
 * versus intervention · futures: uncertainty · weaver: budget-constrained
 * search · method: methodology and assumptions.
 */
export type StageId = (typeof STAGE_ORDER)[number]

/**
 * Type guard for a stage id read from the URL hash.
 * @param value any string
 * @returns true when it names a stage
 */
export function isStageId(value: string): value is StageId {
  return (STAGE_ORDER as readonly string[]).includes(value)
}
