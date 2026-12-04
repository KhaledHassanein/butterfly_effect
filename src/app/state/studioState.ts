/**
 * Studio state: the single description of what the studio currently holds.
 *
 * What: state types, the pure reducer, and the "inputs key" functions that tie
 * every result to the exact inputs that produced it.
 *
 * Why: a result must never be shown next to inputs that did not produce it.
 * Each analysis slot stores the key of its inputs; `isStale` compares it with
 * the key of the inputs on screen. Everything here is pure and has no engine
 * calls, so it is unit-tested directly.
 */
import type {
  BreachThreshold,
  ComparisonResult,
  CoreError,
  DependencyGraph,
  Id,
  Model,
  MonteCarloConfig,
  MonteCarloResult,
  OptimizationConfig,
  OptimizationResult,
  SessionProgress,
  ValidatedModel,
} from '../engine/contract.ts'
import type { StageId } from '../stages.ts'

/** One analysis and its life cycle. "Unavailable" is not stored: it comes from the engine port. */
export type AnalysisSlot<T> =
  | { readonly status: 'idle' }
  | { readonly status: 'running'; readonly inputsKey: string; readonly progress: SessionProgress | null }
  | { readonly status: 'error'; readonly inputsKey: string; readonly error: CoreError }
  | { readonly status: 'ready'; readonly inputsKey: string; readonly result: T }

export const IDLE: { readonly status: 'idle' } = Object.freeze({ status: 'idle' })

/** Where the loaded document came from. */
export type DocumentSource = { readonly kind: 'example'; readonly exampleId: string } | { readonly kind: 'import'; readonly fileName: string } | { readonly kind: 'saved'; readonly savedId: string; readonly name: string }

export interface LoadedDocument {
  readonly source: DocumentSource
  /** The JSON text exactly as loaded or last rewritten by an edit. */
  readonly text: string
  /** Set when the text is not JSON at all. */
  readonly syntaxError: string | null
  /** The document as authored, for listing only. Not validated. */
  readonly outline: Model | null
  /** True once the user has edited the document inside the studio. */
  readonly edited: boolean
}

/** What the engine said about the document. */
export type ValidationState =
  | { readonly status: 'none' }
  | { readonly status: 'unavailable' }
  | { readonly status: 'invalid'; readonly error: CoreError }
  | { readonly status: 'valid'; readonly model: ValidatedModel }

export interface StudySettings {
  readonly seed: number
  readonly runs: number
  readonly thresholds: readonly BreachThreshold[]
}

export interface OptimizerSettings {
  /** Objective to optimise; null means "the model's first objective". */
  readonly objectiveId: Id | null
  /** Budget override in cents; null means "the model's budget constraint". */
  readonly budgetCents: number | null
  /** Interventions to search; null means all. */
  readonly candidateIds: readonly Id[] | null
  /** Score candidates under uncertainty (seeded Monte Carlo) instead of one nominal run. */
  readonly underUncertainty: boolean
  /**
   * Runs per candidate when scoring under uncertainty. Kept separate from the study's run count
   * because the search multiplies it by the number of candidates and must stay under the engine's work cap.
   */
  readonly runs: number
}

export interface StudioState {
  readonly view: 'landing' | 'studio'
  readonly stage: StageId
  readonly document: LoadedDocument | null
  readonly validation: ValidationState
  /** Dependency graph from the engine (`deriveGraph`); null until the engine provides it. */
  readonly graph: DependencyGraph | null
  /** Selected intervention ids, sorted. */
  readonly selection: readonly Id[]
  /** Engine's verdict on the selection (for example a window conflict); null when fine or unchecked. */
  readonly selectionError: CoreError | null
  readonly comparison: AnalysisSlot<ComparisonResult>
  readonly study: StudySettings
  readonly monteCarlo: AnalysisSlot<MonteCarloResult>
  readonly optimizer: OptimizerSettings
  readonly optimization: AnalysisSlot<OptimizationResult>
  readonly inspectedVariableId: Id | null
}

/** Default seed: a fixed, visible number so the first run is reproducible. */
export const DEFAULT_SEED = 20261031
export const DEFAULT_RUNS = 500
/** Default runs per candidate for a search under uncertainty (model audit finding F-2). */
export const DEFAULT_OPTIMIZER_RUNS = 300
/** Engine limits on Monte Carlo runs (design section 11); used only to bound the input field. */
export const RUNS_MIN = 100
export const RUNS_MAX = 1000
/** Largest valid seed (unsigned 32-bit). */
export const SEED_MAX = 0xffffffff

export const INITIAL_STATE: StudioState = {
  view: 'landing',
  stage: 'oracle',
  document: null,
  validation: { status: 'none' },
  graph: null,
  selection: [],
  selectionError: null,
  comparison: IDLE,
  study: { seed: DEFAULT_SEED, runs: DEFAULT_RUNS, thresholds: [] },
  monteCarlo: IDLE,
  optimizer: { objectiveId: null, budgetCents: null, candidateIds: null, underUncertainty: false, runs: DEFAULT_OPTIMIZER_RUNS },
  optimization: IDLE,
  inspectedVariableId: null,
}

export type StudioAction =
  | { readonly type: 'view/set'; readonly view: StudioState['view'] }
  | { readonly type: 'stage/set'; readonly stage: StageId }
  | {
      readonly type: 'document/loaded'
      readonly document: LoadedDocument
      readonly validation: ValidationState
      readonly graph: DependencyGraph | null
      /** Keep the selection and settings (an in-studio edit) or start clean (a new document). */
      readonly keepWork: boolean
      readonly study?: StudySettings
      readonly optimizer?: OptimizerSettings
    }
  | { readonly type: 'document/cleared' }
  | { readonly type: 'selection/set'; readonly selection: readonly Id[]; readonly error: CoreError | null }
  | { readonly type: 'comparison/set'; readonly slot: AnalysisSlot<ComparisonResult> }
  | { readonly type: 'monteCarlo/set'; readonly slot: AnalysisSlot<MonteCarloResult> }
  | { readonly type: 'optimization/set'; readonly slot: AnalysisSlot<OptimizationResult> }
  | { readonly type: 'study/set'; readonly study: Partial<StudySettings> }
  | { readonly type: 'optimizer/set'; readonly optimizer: Partial<OptimizerSettings> }
  | { readonly type: 'inspect/set'; readonly variableId: Id | null }

/** Sort ids by character code (never locale order), matching the engine's convention. */
export function sortIds(ids: readonly Id[]): Id[] {
  return [...new Set(ids)].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
}

/**
 * Pure state transition.
 * @param state current state
 * @param action what happened
 * @returns the next state; results are dropped whenever the model itself changes
 */
export function studioReducer(state: StudioState, action: StudioAction): StudioState {
  switch (action.type) {
    case 'view/set':
      return { ...state, view: action.view }
    case 'stage/set':
      return { ...state, stage: action.stage, view: 'studio' }
    case 'document/loaded': {
      const knownInterventions = new Set(action.document.outline?.interventions.map((entry) => entry.id) ?? [])
      const knownVariables = new Set(action.document.outline?.variables.map((entry) => entry.id) ?? [])
      const kept = action.keepWork
      return {
        ...state,
        document: action.document,
        validation: action.validation,
        graph: action.graph,
        // A changed model invalidates every result; nothing computed on the old model survives.
        comparison: IDLE,
        monteCarlo: IDLE,
        optimization: IDLE,
        selectionError: null,
        selection: kept ? state.selection.filter((id) => knownInterventions.has(id)) : [],
        study: action.study ?? (kept ? state.study : INITIAL_STATE.study),
        optimizer: action.optimizer ?? (kept ? state.optimizer : INITIAL_STATE.optimizer),
        inspectedVariableId:
          kept && state.inspectedVariableId && knownVariables.has(state.inspectedVariableId)
            ? state.inspectedVariableId
            : null,
      }
    }
    case 'document/cleared':
      return { ...INITIAL_STATE, view: state.view, stage: 'oracle' }
    case 'selection/set':
      return { ...state, selection: sortIds(action.selection), selectionError: action.error }
    case 'comparison/set':
      return { ...state, comparison: action.slot }
    case 'monteCarlo/set':
      return { ...state, monteCarlo: action.slot }
    case 'optimization/set':
      return { ...state, optimization: action.slot }
    case 'study/set':
      return { ...state, study: { ...state.study, ...action.study } }
    case 'optimizer/set':
      return { ...state, optimizer: { ...state.optimizer, ...action.optimizer } }
    case 'inspect/set':
      return { ...state, inspectedVariableId: action.variableId }
  }
}

// ------------------------------------------------------------ selectors

/** The validated model, or null when the document is not (yet) validated. */
export function validatedModel(state: StudioState): ValidatedModel | null {
  return state.validation.status === 'valid' ? state.validation.model : null
}

/**
 * The model to list on screen: the engine's validated copy when there is one,
 * otherwise the document as authored (not validated).
 */
export function displayModel(state: StudioState): Model | null {
  return validatedModel(state)?.model ?? state.document?.outline ?? null
}

// ---------------------------------------------- configs and inputs keys

/** Key of a deterministic comparison: the model and the selection. */
export function comparisonKey(fingerprint: string, selection: readonly Id[]): string {
  return JSON.stringify(['compare', fingerprint, sortIds(selection)])
}

/**
 * Build the Monte Carlo configuration from what is on screen.
 * The baseline is implicit in the engine; the current selection is added as one scenario.
 */
export function buildMonteCarloConfig(model: Model, selection: readonly Id[], study: StudySettings): MonteCarloConfig {
  const sorted = sortIds(selection)
  return {
    seed: study.seed,
    runs: study.runs,
    scenarios: sorted.length > 0 ? [{ id: SELECTION_SCENARIO_ID, selection: sorted }] : [],
    metrics: model.objectives.map((objective) => ({ variable: objective.variable, aggregate: objective.aggregate })),
    thresholds: study.thresholds,
  }
}

/** Scenario id the studio gives the user's current selection inside a Monte Carlo study. */
export const SELECTION_SCENARIO_ID = 'selection'
/** Scenario id the engine gives the implicit do-nothing case. */
export const BASELINE_SCENARIO_ID = 'baseline'

export function monteCarloKey(fingerprint: string, config: MonteCarloConfig): string {
  return JSON.stringify(['monteCarlo', fingerprint, config])
}

/**
 * Build the optimiser configuration from what is on screen.
 * @returns null when the model declares no objective (nothing to optimise)
 */
export function buildOptimizationConfig(
  model: Model,
  optimizer: OptimizerSettings,
  study: StudySettings,
): OptimizationConfig | null {
  const objectiveId = optimizer.objectiveId ?? model.objectives[0]?.id
  if (objectiveId === undefined) return null
  return {
    objectiveId,
    ...(optimizer.budgetCents !== null ? { budgetCents: optimizer.budgetCents } : {}),
    ...(optimizer.candidateIds !== null ? { candidateIds: sortIds(optimizer.candidateIds) } : {}),
    ...(optimizer.underUncertainty ? { uncertainty: { seed: study.seed, runs: optimizer.runs } } : {}),
  }
}

export function optimizationKey(fingerprint: string, config: OptimizationConfig): string {
  return JSON.stringify(['optimize', fingerprint, config])
}

/**
 * Is a slot's content out of date for the inputs now on screen?
 * @param slot an analysis slot
 * @param currentKey key of the current inputs, or null when they cannot produce a result
 * @returns true when the slot holds something produced by different inputs
 */
export function isStale(slot: AnalysisSlot<unknown>, currentKey: string | null): boolean {
  return slot.status !== 'idle' && slot.inputsKey !== currentKey
}

/** Keys of the inputs currently on screen, for staleness checks in the views. */
export function currentKeys(state: StudioState): {
  readonly comparison: string | null
  readonly monteCarlo: string | null
  readonly optimization: string | null
} {
  const valid = validatedModel(state)
  if (!valid) return { comparison: null, monteCarlo: null, optimization: null }
  const optimizationConfig = buildOptimizationConfig(valid.model, state.optimizer, state.study)
  return {
    comparison: comparisonKey(valid.fingerprint, state.selection),
    monteCarlo: monteCarloKey(valid.fingerprint, buildMonteCarloConfig(valid.model, state.selection, state.study)),
    optimization: optimizationConfig ? optimizationKey(valid.fingerprint, optimizationConfig) : null,
  }
}
