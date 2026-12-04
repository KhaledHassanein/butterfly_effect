/**
 * Studio provider: connects the pure state to the engine port and the browser.
 *
 * What: a React context exposing the studio state, the engine port and the
 * actions a view may trigger (load a document, change the selection, run or
 * cancel a study, save, restore).
 * Why: every engine call in the application happens in this file. Views read
 * state and call actions; they never call the engine and never compute a
 * result. When a capability is missing the action does nothing and the view
 * shows the unavailable state.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, type ReactNode } from 'react'
import type { CoreError, Id, Result, StudySession } from '../engine/contract.ts'
import { guardResult, guardValue } from '../engine/guard.ts'
import { engineFor, type EnginePort } from '../engine/port.ts'
import { runStudy, type StudyHandle } from '../engine/runner.ts'
import { StudioContext, type StudioActions, type StudioContextValue } from './studioContext.ts'
import { findExample } from '../../examples/index.ts'
import {
  readDocument,
  serializeModel,
  withInterventionEdit,
  withParameterDistribution,
} from './modelDocument.ts'
import {
  clearSession,
  deleteSavedDocument,
  listSavedDocuments,
  saveDocument,
  saveSession,
  type KeyValueStore,
} from './persistence.ts'
import {
  buildMonteCarloConfig,
  buildOptimizationConfig,
  comparisonKey,
  IDLE,
  INITIAL_STATE,
  monteCarloKey,
  optimizationKey,
  sortIds,
  studioReducer,
  validatedModel,
  type DocumentSource,
  type LoadedDocument,
  type OptimizerSettings,
  type StudioAction,
  type StudioState,
  type StudySettings,
  type ValidationState,
} from './studioState.ts'

export interface StudioProviderProps {
  readonly engine: EnginePort
  readonly store: KeyValueStore
  /** Starting state; tests use it to render a view in a chosen situation. */
  readonly initialState?: StudioState
  readonly children: ReactNode
}

/** Human-readable name of where a document came from, for the session snapshot. */
function sourceLabel(source: DocumentSource): string {
  return source.kind === 'example' ? source.exampleId : source.kind === 'import' ? source.fileName : source.name
}

/** Provides state, engine and actions to the studio. */
export function StudioProvider({ engine, store, initialState, children }: StudioProviderProps) {
  const [state, dispatch] = useReducer(studioReducer, initialState ?? INITIAL_STATE)
  // Latest state for actions invoked from event handlers after several dispatches.
  const stateRef = useRef(state)
  useLayoutEffect(() => {
    stateRef.current = state
  }, [state])
  const studies = useRef<{ monteCarlo: StudyHandle<unknown> | null; optimization: StudyHandle<unknown> | null }>({
    monteCarlo: null,
    optimization: null,
  })
  // Generation tokens: a study that finishes after its inputs changed is ignored.
  const generation = useRef({ monteCarlo: 0, optimization: 0 })

  const cancelStudies = useCallback(() => {
    studies.current.monteCarlo?.cancel()
    studies.current.optimization?.cancel()
    studies.current = { monteCarlo: null, optimization: null }
    generation.current.monteCarlo += 1
    generation.current.optimization += 1
  }, [])

  /** Ask the engine about a selection and, when it can, compare it with the baseline. */
  const evaluateSelection = useCallback(
    (current: StudioState, selection: readonly Id[]) => {
      const sorted = sortIds(selection)
      const valid = validatedModel(current)
      let selectionError: CoreError | null = null
      const checker = engineFor(engine, 'selection')
      if (valid && checker) {
        const checked = guardResult(() => checker.checkSelection(valid, sorted))
        if (!checked.ok) selectionError = checked.error
      }
      dispatch({ type: 'selection/set', selection: sorted, error: selectionError })

      const comparer = engineFor(engine, 'compare')
      if (!valid || !comparer) {
        dispatch({ type: 'comparison/set', slot: IDLE })
        return
      }
      const inputsKey = comparisonKey(valid.fingerprint, sorted)
      const compared = guardResult(() => comparer.compareScenarios(valid, sorted))
      dispatch({
        type: 'comparison/set',
        slot: compared.ok
          ? { status: 'ready', inputsKey, result: compared.value }
          : { status: 'error', inputsKey, error: compared.error },
      })
    },
    [engine],
  )

  /** Validate text with the engine (when present) and put the document in state. */
  const installDocument = useCallback(
    (text: string, source: DocumentSource, options: { keepWork: boolean; edited: boolean; study?: StudySettings; optimizer?: OptimizerSettings }) => {
      cancelStudies()
      const read = readDocument(text)
      let validation: ValidationState = { status: 'unavailable' }
      let graph: StudioState['graph'] = null
      const validator = engineFor(engine, 'validate')
      if (validator) {
        const parsed = guardResult(() => validator.parseModel(text))
        validation = parsed.ok ? { status: 'valid', model: parsed.value } : { status: 'invalid', error: parsed.error }
        const grapher = engineFor(engine, 'graph')
        if (parsed.ok && grapher) graph = guardValue(() => grapher.deriveGraph(parsed.value))
      }
      const document: LoadedDocument = {
        source,
        text,
        syntaxError: read.ok ? null : read.syntaxError,
        outline: validation.status === 'valid' ? validation.model.model : read.ok ? read.outline : null,
        edited: options.edited,
      }
      dispatch({ type: 'document/loaded', document, validation, graph, keepWork: options.keepWork, study: options.study, optimizer: options.optimizer })
      const selection = options.keepWork ? stateRef.current.selection : []
      const next: StudioState = { ...stateRef.current, document, validation, graph }
      evaluateSelection(next, selection)
    },
    [cancelStudies, engine, evaluateSelection],
  )

  // Remember the session's INPUTS whenever any of them changes (model text, chosen
  // interventions, study settings, stage), so a reload restores the work. Results are
  // never stored: they are recomputed by the engine after a restore.
  const { document: loadedDocument, selection, study, optimizer, stage } = state
  useEffect(() => {
    if (!loadedDocument) return
    saveSession(store, {
      text: loadedDocument.text,
      sourceLabel: sourceLabel(loadedDocument.source),
      exampleId: loadedDocument.source.kind === 'example' ? loadedDocument.source.exampleId : null,
      selection,
      study,
      optimizer,
      stage,
    })
  }, [store, loadedDocument, selection, study, optimizer, stage])

  /** Shared driver for the two chunked studies. */
  const startStudy = useCallback(
    <T,>(
      kind: 'monteCarlo' | 'optimization',
      inputsKey: string,
      created: Result<StudySession<T>>,
    ) => {
      const actionType = kind === 'monteCarlo' ? 'monteCarlo/set' : 'optimization/set'
      const set = (slot: unknown) => dispatch({ type: actionType, slot } as StudioAction)
      studies.current[kind]?.cancel()
      const token = (generation.current[kind] += 1)
      if (!created.ok) {
        set({ status: 'error', inputsKey, error: created.error })
        return
      }
      set({ status: 'running', inputsKey, progress: null })
      const handle = runStudy(created.value, {
        onProgress: (progress) => {
          if (generation.current[kind] === token) set({ status: 'running', inputsKey, progress })
        },
      })
      studies.current[kind] = handle as StudyHandle<unknown>
      void handle.done.then((result) => {
        if (generation.current[kind] !== token) return
        studies.current[kind] = null
        if (result.ok) set({ status: 'ready', inputsKey, result: result.value })
        // A cancelled study shows no partial statistics: back to idle.
        else if (result.error.code === 'E_CANCELLED') set(IDLE)
        else set({ status: 'error', inputsKey, error: result.error })
      })
    },
    [],
  )

  const actions = useMemo<StudioActions>(() => {
    const editDocument = (edit: (model: NonNullable<LoadedDocument['outline']>) => NonNullable<LoadedDocument['outline']>) => {
      const document = stateRef.current.document
      if (!document?.outline) return
      installDocument(serializeModel(edit(document.outline)), document.source, { keepWork: true, edited: true })
    }
    const cancel = (kind: 'monteCarlo' | 'optimization') => {
      studies.current[kind]?.cancel()
    }
    return {
      goHome: () => dispatch({ type: 'view/set', view: 'landing' }),
      openStage: (stage) => dispatch({ type: 'stage/set', stage }),
      loadExample: (exampleId) => {
        const example = findExample(exampleId)
        if (!example) return
        installDocument(example.modelText, { kind: 'example', exampleId }, {
          keepWork: false,
          edited: false,
          study: { seed: example.defaultSeed, runs: example.defaultRuns, thresholds: example.thresholds },
          optimizer: { ...INITIAL_STATE.optimizer, runs: example.optimizerRuns },
        })
      },
      loadText: (text, source) => installDocument(text, source, { keepWork: false, edited: false }),
      closeDocument: () => {
        cancelStudies()
        clearSession(store)
        dispatch({ type: 'document/cleared' })
      },
      editParameter: (parameterId, distribution) =>
        editDocument((model) => withParameterDistribution(model, parameterId, distribution)),
      editIntervention: (interventionId, edit) =>
        editDocument((model) => withInterventionEdit(model, interventionId, edit)),
      setSelection: (selection) => evaluateSelection(stateRef.current, selection),
      toggleIntervention: (interventionId) => {
        const current = stateRef.current.selection
        evaluateSelection(
          stateRef.current,
          current.includes(interventionId) ? current.filter((id) => id !== interventionId) : [...current, interventionId],
        )
      },
      setStudy: (study) => dispatch({ type: 'study/set', study }),
      setOptimizer: (optimizer) => dispatch({ type: 'optimizer/set', optimizer }),
      inspectVariable: (variableId) => dispatch({ type: 'inspect/set', variableId }),
      runMonteCarlo: () => {
        const current = stateRef.current
        const valid = validatedModel(current)
        const api = engineFor(engine, 'monteCarlo')
        if (!valid || !api) return
        const config = buildMonteCarloConfig(valid.model, current.selection, current.study)
        startStudy('monteCarlo', monteCarloKey(valid.fingerprint, config), guardResult(() => api.createMonteCarloStudy(valid, config)))
      },
      cancelMonteCarlo: () => cancel('monteCarlo'),
      runOptimization: () => {
        const current = stateRef.current
        const valid = validatedModel(current)
        const api = engineFor(engine, 'optimize')
        if (!valid || !api) return
        const config = buildOptimizationConfig(valid.model, current.optimizer, current.study)
        if (!config) return
        startStudy('optimization', optimizationKey(valid.fingerprint, config), guardResult(() => api.createOptimization(valid, config)))
      },
      cancelOptimization: () => cancel('optimization'),
      saveCurrentDocument: (name) => {
        const document = stateRef.current.document
        return document ? saveDocument(store, name, document.text) !== null : false
      },
      listSaved: () => listSavedDocuments(store),
      deleteSaved: (id) => void deleteSavedDocument(store, id),
    }
  }, [cancelStudies, engine, evaluateSelection, installDocument, startStudy, store])

  const value = useMemo<StudioContextValue>(() => ({ state, engine, actions }), [state, engine, actions])
  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>
}
