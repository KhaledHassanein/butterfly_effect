/**
 * TEST DOUBLE data: a tiny hand-written model document and helpers.
 *
 * What: a small `Model` literal (one parameter, one state, one derived variable,
 * three interventions, two objectives, one budget) and a fake `ValidatedModel`
 * wrapper around it.
 * Why: the state, document and view tests need a document with known ids. This is
 * synthetic input only; it is never evaluated and carries no results. It lives in
 * `tests/` and must never be imported from `src/`.
 */
import type { Model, ValidatedModel } from '../../../src/app/engine/contract.ts'

export const TINY_MODEL: Model = {
  schemaVersion: '1.0',
  id: 'tiny_model',
  name: 'Tiny test model',
  timeStep: { value: 1, unit: 'day' },
  horizon: 5,
  variables: [
    {
      id: 'demand',
      label: 'Demand',
      type: 'parameter',
      unit: 'orders/day',
      source: { kind: 'assumption', note: 'Illustrative test value' },
      distribution: { kind: 'uniform', min: 8, max: 12 },
    },
    {
      id: 'stock',
      label: 'Stock',
      type: 'state',
      unit: 'units',
      source: { kind: 'assumption', note: 'Illustrative test value' },
      initial: 100,
      expr: { op: 'sub', args: [{ op: 'prev', id: 'stock' }, { op: 'ref', id: 'sold' }] },
    },
    {
      id: 'sold',
      label: 'Sold',
      type: 'derived',
      unit: 'units/day',
      source: { kind: 'assumption', note: 'Illustrative test value' },
      expr: { op: 'min', args: [{ op: 'ref', id: 'demand' }, { op: 'prev', id: 'stock' }] },
    },
  ],
  interventions: [
    { id: 'iv_b', label: 'Second', target: 'demand', value: 20, start: 2, duration: 2, costCents: 500 },
    { id: 'iv_a', label: 'First', target: 'demand', value: 15, costCents: 0 },
    { id: 'iv_c', label: 'Third', target: 'demand', value: 9, start: 4, costCents: 1000 },
  ],
  objectives: [
    { id: 'obj_sold', variable: 'sold', aggregate: 'sum', direction: 'maximize' },
    { id: 'obj_stock', variable: 'stock', aggregate: 'final', direction: 'minimize' },
  ],
  constraints: [{ kind: 'budget', maxCents: 1500 }],
}

/**
 * Wrap a model as a `ValidatedModel` WITHOUT validating it (test double).
 * @param model the document
 * @param fingerprint any string standing in for the engine's fingerprint
 */
export function fakeValidated(model: Model = TINY_MODEL, fingerprint = 'sha256:aaaa'): ValidatedModel {
  return {
    model,
    fingerprint,
    order: model.variables.map((variable) => variable.id),
    parameterIds: model.variables.filter((variable) => variable.type === 'parameter').map((variable) => variable.id),
    stateIds: model.variables.filter((variable) => variable.type === 'state').map((variable) => variable.id),
    interventionIds: model.interventions.map((entry) => entry.id),
    streamIds: {},
    totalAstNodes: 0,
    diagnostics: [],
    __brand: 'ValidatedModel',
  }
}

/** Recursively freeze a value so any mutation attempt throws in strict mode. */
export function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value)
    for (const child of Object.values(value)) deepFreeze(child)
  }
  return value
}
