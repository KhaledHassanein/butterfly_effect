/**
 * QA: the studio reducer, selectors and the input keys that decide staleness.
 */
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import type { CoreError, MonteCarloResult } from '../../src/app/engine/contract.ts'
import { readDocument } from '../../src/app/state/modelDocument.ts'
import {
  DEFAULT_RUNS,
  DEFAULT_SEED,
  IDLE,
  INITIAL_STATE,
  SELECTION_SCENARIO_ID,
  buildMonteCarloConfig,
  buildOptimizationConfig,
  comparisonKey,
  currentKeys,
  displayModel,
  isStale,
  monteCarloKey,
  optimizationKey,
  sortIds,
  studioReducer,
  validatedModel,
  type AnalysisSlot,
  type LoadedDocument,
  type OptimizerSettings,
  type StudioState,
  type StudySettings,
} from '../../src/app/state/studioState.ts'
import { TINY_MODEL, deepFreeze, fakeValidated } from './fixtures/tinyModel.ts'

const STUDY: StudySettings = { seed: 7, runs: 200, thresholds: [] }
const OPTIMIZER: OptimizerSettings = { objectiveId: null, budgetCents: null, candidateIds: null, underUncertainty: false, runs: 300 }
const SOME_ERROR: CoreError = { code: 'E_INTERVENTION_CONFLICT', details: {} }
const MC_RESULT = { modelFingerprint: 'sha256:aaaa' } as unknown as MonteCarloResult

function documentFor(text: string): LoadedDocument {
  const read = readDocument(text)
  if (!read.ok) throw new Error('fixture must be JSON')
  return { source: { kind: 'import', fileName: 'x.json' }, text, syntaxError: null, outline: read.outline, edited: false }
}

const TINY_DOC = documentFor(JSON.stringify(TINY_MODEL))

/** A state with every slot filled and non-default selection and settings. */
function busyState(): StudioState {
  return {
    ...INITIAL_STATE,
    view: 'studio',
    stage: 'futures',
    document: TINY_DOC,
    validation: { status: 'valid', model: fakeValidated() },
    selection: ['iv_a', 'iv_b'],
    selectionError: SOME_ERROR,
    comparison: { status: 'error', inputsKey: 'k', error: SOME_ERROR },
    monteCarlo: { status: 'ready', inputsKey: 'k', result: MC_RESULT },
    optimization: { status: 'running', inputsKey: 'k', progress: null },
    study: STUDY,
    optimizer: { ...OPTIMIZER, budgetCents: 99, underUncertainty: true },
    inspectedVariableId: 'stock',
  }
}

const loadedAction = (document: LoadedDocument, keepWork: boolean, study?: StudySettings) =>
  ({
    type: 'document/loaded',
    document,
    validation: { status: 'unavailable' },
    graph: null,
    keepWork,
    ...(study ? { study } : {}),
  }) as const

describe('studioReducer basics', () => {
  it('starts on the landing page with every slot idle', () => {
    expect(INITIAL_STATE.view).toBe('landing')
    expect(INITIAL_STATE.comparison).toBe(IDLE)
    expect(INITIAL_STATE.monteCarlo).toBe(IDLE)
    expect(INITIAL_STATE.optimization).toBe(IDLE)
    expect(INITIAL_STATE.study.seed).toBe(DEFAULT_SEED)
    expect(INITIAL_STATE.study.runs).toBe(DEFAULT_RUNS)
  })

  it('view/set and stage/set (opening a stage enters the studio)', () => {
    expect(studioReducer(INITIAL_STATE, { type: 'view/set', view: 'studio' }).view).toBe('studio')
    const opened = studioReducer(INITIAL_STATE, { type: 'stage/set', stage: 'weaver' })
    expect(opened.stage).toBe('weaver')
    expect(opened.view).toBe('studio')
  })

  it('does not mutate the previous state', () => {
    const before = deepFreeze(busyState())
    expect(() => studioReducer(before, { type: 'selection/set', selection: ['iv_c'], error: null })).not.toThrow()
    expect(() => studioReducer(before, loadedAction(TINY_DOC, false))).not.toThrow()
    expect(() => studioReducer(before, { type: 'study/set', study: { runs: 300 } })).not.toThrow()
  })

  it('selection/set sorts, dedupes and stores the engine verdict', () => {
    const next = studioReducer(INITIAL_STATE, { type: 'selection/set', selection: ['iv_c', 'iv_a', 'iv_c'], error: SOME_ERROR })
    expect(next.selection).toEqual(['iv_a', 'iv_c'])
    expect(next.selectionError).toBe(SOME_ERROR)
  })

  it('slot actions replace only their own slot', () => {
    const slot: AnalysisSlot<MonteCarloResult> = { status: 'ready', inputsKey: 'k', result: MC_RESULT }
    const next = studioReducer(INITIAL_STATE, { type: 'monteCarlo/set', slot })
    expect(next.monteCarlo).toBe(slot)
    expect(next.comparison).toBe(IDLE)
    expect(next.optimization).toBe(IDLE)
  })

  it('study/set and optimizer/set merge partial settings', () => {
    const study = studioReducer(busyState(), { type: 'study/set', study: { runs: 300 } }).study
    expect(study).toEqual({ ...STUDY, runs: 300 })
    const optimizer = studioReducer(busyState(), { type: 'optimizer/set', optimizer: { budgetCents: null } }).optimizer
    expect(optimizer.budgetCents).toBeNull()
    expect(optimizer.underUncertainty).toBe(true)
  })

  it('inspect/set stores the id', () => {
    expect(studioReducer(INITIAL_STATE, { type: 'inspect/set', variableId: 'stock' }).inspectedVariableId).toBe('stock')
  })

  it('document/cleared returns to an empty workspace but keeps the view', () => {
    const next = studioReducer(busyState(), { type: 'document/cleared' })
    expect(next).toEqual({ ...INITIAL_STATE, view: 'studio', stage: 'oracle' })
  })
})

describe('document/loaded', () => {
  it('clears all three result slots, always', () => {
    for (const keepWork of [true, false]) {
      const next = studioReducer(busyState(), loadedAction(TINY_DOC, keepWork))
      expect(next.comparison).toBe(IDLE)
      expect(next.monteCarlo).toBe(IDLE)
      expect(next.optimization).toBe(IDLE)
      expect(next.selectionError).toBeNull()
    }
  })

  it('keepWork false clears selection, settings and inspected variable', () => {
    const next = studioReducer(busyState(), loadedAction(TINY_DOC, false))
    expect(next.selection).toEqual([])
    expect(next.study).toEqual(INITIAL_STATE.study)
    expect(next.optimizer).toEqual(INITIAL_STATE.optimizer)
    expect(next.inspectedVariableId).toBeNull()
  })

  it('keepWork false uses the study settings supplied with the action (example defaults)', () => {
    const next = studioReducer(busyState(), loadedAction(TINY_DOC, false, { seed: 1, runs: 100, thresholds: [] }))
    expect(next.study).toEqual({ seed: 1, runs: 100, thresholds: [] })
  })

  it('keepWork true keeps settings and only the interventions that still exist', () => {
    const smaller = documentFor(
      JSON.stringify({ ...TINY_MODEL, interventions: TINY_MODEL.interventions.filter((entry) => entry.id !== 'iv_b') }),
    )
    const next = studioReducer(busyState(), loadedAction(smaller, true))
    expect(next.selection).toEqual(['iv_a'])
    expect(next.study).toEqual(STUDY)
    expect(next.optimizer.budgetCents).toBe(99)
    expect(next.inspectedVariableId).toBe('stock')
  })

  it('keepWork true drops an inspected variable that no longer exists', () => {
    const smaller = documentFor(
      JSON.stringify({ ...TINY_MODEL, variables: TINY_MODEL.variables.filter((entry) => entry.id !== 'stock') }),
    )
    expect(studioReducer(busyState(), loadedAction(smaller, true)).inspectedVariableId).toBeNull()
  })

  it('a document with no outline keeps no interventions', () => {
    const noOutline: LoadedDocument = { ...TINY_DOC, outline: null }
    expect(studioReducer(busyState(), loadedAction(noOutline, true)).selection).toEqual([])
  })

  it('property: kept selection is always a subset of the new document and of the old selection', () => {
    const ids = TINY_MODEL.interventions.map((entry) => entry.id)
    fc.assert(
      fc.property(fc.subarray(ids), fc.subarray(ids), (selected, remaining) => {
        const doc = documentFor(
          JSON.stringify({ ...TINY_MODEL, interventions: TINY_MODEL.interventions.filter((entry) => remaining.includes(entry.id)) }),
        )
        const next = studioReducer({ ...busyState(), selection: selected }, loadedAction(doc, true))
        expect(next.selection.every((id) => remaining.includes(id) && selected.includes(id))).toBe(true)
        expect(next.selection.length).toBe(selected.filter((id) => remaining.includes(id)).length)
      }),
    )
  })
})

describe('sortIds', () => {
  it('uses character-code order, not locale order, and removes duplicates', () => {
    expect(sortIds(['b', 'B', 'a', '_', 'Z', 'a'])).toEqual(['B', 'Z', '_', 'a', 'b'])
    expect(sortIds(['iv_10', 'iv_2', 'iv_1'])).toEqual(['iv_1', 'iv_10', 'iv_2'])
  })

  it('property: sorted, unique, same members, input untouched', () => {
    fc.assert(
      fc.property(fc.array(fc.string({ maxLength: 6 })), (ids) => {
        const copy = [...ids]
        const sorted = sortIds(ids)
        expect(ids).toEqual(copy)
        expect(new Set(sorted).size).toBe(sorted.length)
        expect(new Set(sorted)).toEqual(new Set(ids))
        for (let index = 1; index < sorted.length; index += 1) expect(sorted[index - 1]! < sorted[index]!).toBe(true)
      }),
    )
  })
})

const idsArbitrary = fc.uniqueArray(fc.constantFrom('iv_a', 'iv_b', 'iv_c', 'iv_d', 'iv_e'), { maxLength: 5 })
/** A list of ids paired with the same ids in another order. */
const idsAndShuffle = idsArbitrary.chain((ids) =>
  fc.shuffledSubarray(ids, { minLength: ids.length, maxLength: ids.length }).map((shuffled) => [ids, shuffled] as const),
)

describe('inputs keys', () => {
  it('comparisonKey: independent of selection order and duplicates', () => {
    fc.assert(
      fc.property(idsAndShuffle, ([ids, shuffled]) => {
        expect(comparisonKey('sha256:x', shuffled)).toBe(comparisonKey('sha256:x', ids))
        expect(comparisonKey('sha256:x', [...ids, ...ids])).toBe(comparisonKey('sha256:x', ids))
      }),
    )
  })

  it('comparisonKey: changes with the fingerprint or any change of the selected set', () => {
    fc.assert(
      fc.property(idsArbitrary, idsArbitrary, (a, b) => {
        fc.pre(new Set(a).size !== new Set(b).size || a.some((id) => !b.includes(id)))
        expect(comparisonKey('sha256:x', a)).not.toBe(comparisonKey('sha256:x', b))
      }),
    )
    expect(comparisonKey('sha256:x', ['iv_a'])).not.toBe(comparisonKey('sha256:y', ['iv_a']))
  })

  it('monteCarloKey: independent of selection order', () => {
    fc.assert(
      fc.property(idsAndShuffle, ([ids, shuffled]) => {
        const one = buildMonteCarloConfig(TINY_MODEL, ids, STUDY)
        const two = buildMonteCarloConfig(TINY_MODEL, shuffled, STUDY)
        expect(monteCarloKey('f', one)).toBe(monteCarloKey('f', two))
      }),
    )
  })

  it('monteCarloKey: changes when any input changes', () => {
    const base = monteCarloKey('f', buildMonteCarloConfig(TINY_MODEL, ['iv_a'], STUDY))
    const threshold = { id: 't', variable: 'stock', aggregate: 'final', op: 'lt', value: 1 } as const
    const variants = [
      monteCarloKey('g', buildMonteCarloConfig(TINY_MODEL, ['iv_a'], STUDY)),
      monteCarloKey('f', buildMonteCarloConfig(TINY_MODEL, ['iv_b'], STUDY)),
      monteCarloKey('f', buildMonteCarloConfig(TINY_MODEL, [], STUDY)),
      monteCarloKey('f', buildMonteCarloConfig(TINY_MODEL, ['iv_a'], { ...STUDY, seed: STUDY.seed + 1 })),
      monteCarloKey('f', buildMonteCarloConfig(TINY_MODEL, ['iv_a'], { ...STUDY, runs: STUDY.runs + 1 })),
      monteCarloKey('f', buildMonteCarloConfig(TINY_MODEL, ['iv_a'], { ...STUDY, thresholds: [threshold] })),
      monteCarloKey('f', buildMonteCarloConfig({ ...TINY_MODEL, objectives: [TINY_MODEL.objectives[0]!] }, ['iv_a'], STUDY)),
    ]
    for (const variant of variants) expect(variant).not.toBe(base)
    expect(new Set([base, ...variants]).size).toBe(variants.length + 1)
  })

  it('optimizationKey: independent of candidate order, changes with every input', () => {
    fc.assert(
      fc.property(idsAndShuffle, ([ids, shuffled]) => {
        const one = buildOptimizationConfig(TINY_MODEL, { ...OPTIMIZER, candidateIds: ids }, STUDY)!
        const two = buildOptimizationConfig(TINY_MODEL, { ...OPTIMIZER, candidateIds: shuffled }, STUDY)!
        expect(optimizationKey('f', one)).toBe(optimizationKey('f', two))
      }),
    )
    const key = (optimizer: OptimizerSettings, study: StudySettings = STUDY, fingerprint = 'f') =>
      optimizationKey(fingerprint, buildOptimizationConfig(TINY_MODEL, optimizer, study)!)
    const base = key(OPTIMIZER)
    const variants = [
      key(OPTIMIZER, STUDY, 'g'),
      key({ ...OPTIMIZER, objectiveId: 'obj_stock' }),
      key({ ...OPTIMIZER, budgetCents: 0 }),
      key({ ...OPTIMIZER, candidateIds: ['iv_a'] }),
      key({ ...OPTIMIZER, underUncertainty: true }),
      key({ ...OPTIMIZER, underUncertainty: true }, { ...STUDY, seed: 8 }),
    ]
    expect(new Set([base, ...variants]).size).toBe(variants.length + 1)
  })

  it('optimiser uncertainty runs come from optimizer.runs, not study.runs', () => {
    const config = buildOptimizationConfig(TINY_MODEL, { ...OPTIMIZER, underUncertainty: true, runs: 123 }, { ...STUDY, runs: 777 })!
    expect(config.uncertainty).toEqual({ seed: STUDY.seed, runs: 123 })
    const key = (runs: number) =>
      optimizationKey('f', buildOptimizationConfig(TINY_MODEL, { ...OPTIMIZER, underUncertainty: true, runs }, STUDY)!)
    expect(key(100)).not.toBe(key(101))
    // Study runs no longer affect the optimiser key.
    const withStudyRuns = (studyRuns: number) =>
      optimizationKey('f', buildOptimizationConfig(TINY_MODEL, { ...OPTIMIZER, underUncertainty: true }, { ...STUDY, runs: studyRuns })!)
    expect(withStudyRuns(100)).toBe(withStudyRuns(900))
  })

  it('optimizationKey: seed and runs do not matter when not optimising under uncertainty', () => {
    const one = buildOptimizationConfig(TINY_MODEL, OPTIMIZER, STUDY)!
    const two = buildOptimizationConfig(TINY_MODEL, OPTIMIZER, { ...STUDY, seed: 99, runs: 999 })!
    expect(optimizationKey('f', one)).toBe(optimizationKey('f', two))
  })
})

describe('isStale', () => {
  it('idle is never stale', () => {
    expect(isStale(IDLE, 'k')).toBe(false)
    expect(isStale(IDLE, null)).toBe(false)
  })

  it('running, error and ready slots are stale exactly when their key differs', () => {
    const slots: AnalysisSlot<unknown>[] = [
      { status: 'running', inputsKey: 'k', progress: null },
      { status: 'error', inputsKey: 'k', error: SOME_ERROR },
      { status: 'ready', inputsKey: 'k', result: {} },
    ]
    for (const slot of slots) {
      expect(isStale(slot, 'k')).toBe(false)
      expect(isStale(slot, 'other')).toBe(true)
      expect(isStale(slot, null)).toBe(true)
    }
  })
})

describe('buildMonteCarloConfig', () => {
  it('an empty selection adds no scenario (baseline is implicit)', () => {
    expect(buildMonteCarloConfig(TINY_MODEL, [], STUDY).scenarios).toEqual([])
  })

  it('a selection becomes one sorted scenario', () => {
    const config = buildMonteCarloConfig(TINY_MODEL, ['iv_c', 'iv_a', 'iv_c'], STUDY)
    expect(config.scenarios).toEqual([{ id: SELECTION_SCENARIO_ID, selection: ['iv_a', 'iv_c'] }])
  })

  it('metrics mirror the model objectives, in order; seed, runs and thresholds pass through', () => {
    const threshold = { id: 't', variable: 'stock', aggregate: 'final', op: 'lt', value: 1 } as const
    const config = buildMonteCarloConfig(TINY_MODEL, [], { seed: 3, runs: 150, thresholds: [threshold] })
    expect(config.metrics).toEqual([
      { variable: 'sold', aggregate: 'sum' },
      { variable: 'stock', aggregate: 'final' },
    ])
    expect(config.seed).toBe(3)
    expect(config.runs).toBe(150)
    expect(config.thresholds).toEqual([threshold])
  })

  it('a model with no objectives gives no metrics', () => {
    expect(buildMonteCarloConfig({ ...TINY_MODEL, objectives: [] }, [], STUDY).metrics).toEqual([])
  })
})

describe('buildOptimizationConfig', () => {
  it('is null when the model has no objective and none is chosen', () => {
    expect(buildOptimizationConfig({ ...TINY_MODEL, objectives: [] }, OPTIMIZER, STUDY)).toBeNull()
  })

  it('defaults to the first objective and sets no optional fields', () => {
    expect(buildOptimizationConfig(TINY_MODEL, OPTIMIZER, STUDY)).toEqual({ objectiveId: 'obj_sold' })
    expect(Object.keys(buildOptimizationConfig(TINY_MODEL, OPTIMIZER, STUDY)!)).toEqual(['objectiveId'])
  })

  it('includes each optional field only when set (a zero budget counts as set)', () => {
    const config = buildOptimizationConfig(
      TINY_MODEL,
      { objectiveId: 'obj_stock', budgetCents: 0, candidateIds: ['iv_c', 'iv_a'], underUncertainty: true, runs: 250 },
      STUDY,
    )
    expect(config).toEqual({
      objectiveId: 'obj_stock',
      budgetCents: 0,
      candidateIds: ['iv_a', 'iv_c'],
      uncertainty: { seed: STUDY.seed, runs: 250 },
    })
  })
})

describe('selectors', () => {
  it('currentKeys is null for all three without a validated model', () => {
    expect(currentKeys(INITIAL_STATE)).toEqual({ comparison: null, monteCarlo: null, optimization: null })
    expect(currentKeys({ ...busyState(), validation: { status: 'unavailable' } })).toEqual({
      comparison: null,
      monteCarlo: null,
      optimization: null,
    })
    expect(validatedModel({ ...busyState(), validation: { status: 'invalid', error: SOME_ERROR } })).toBeNull()
  })

  it('currentKeys matches the keys a run would store', () => {
    const state = busyState()
    const keys = currentKeys(state)
    expect(keys.comparison).toBe(comparisonKey('sha256:aaaa', state.selection))
    expect(keys.monteCarlo).toBe(monteCarloKey('sha256:aaaa', buildMonteCarloConfig(TINY_MODEL, state.selection, state.study)))
    expect(keys.optimization).toBe(
      optimizationKey('sha256:aaaa', buildOptimizationConfig(TINY_MODEL, state.optimizer, state.study)!),
    )
  })

  it('currentKeys optimisation key is null when the model has no objective', () => {
    const model = { ...TINY_MODEL, objectives: [] }
    const state = { ...busyState(), validation: { status: 'valid', model: fakeValidated(model) } } as StudioState
    expect(currentKeys(state).optimization).toBeNull()
  })

  it('displayModel prefers the validated copy, then the document outline, then null', () => {
    const other = { ...TINY_MODEL, name: 'validated copy' }
    const validated: StudioState = { ...busyState(), validation: { status: 'valid', model: fakeValidated(other) } }
    expect(displayModel(validated)?.name).toBe('validated copy')
    expect(displayModel({ ...busyState(), validation: { status: 'unavailable' } })?.name).toBe(TINY_MODEL.name)
    expect(displayModel(INITIAL_STATE)).toBeNull()
  })
})
