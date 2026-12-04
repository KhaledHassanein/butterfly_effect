/**
 * Studio context: the hook views use to reach the studio, and the list of
 * actions they may trigger.
 * Kept apart from the provider component so the provider file exports only a
 * component (which keeps hot reload reliable during development).
 */
import { createContext, useContext } from 'react'
import type { Distribution, Id } from '../engine/contract.ts'
import type { EnginePort } from '../engine/port.ts'
import type { StageId } from '../stages.ts'
import type { InterventionEdit } from './modelDocument.ts'
import type { SavedDocument } from './persistence.ts'
import type { DocumentSource, OptimizerSettings, StudioState, StudySettings } from './studioState.ts'

export interface StudioActions {
  goHome(): void
  openStage(stage: StageId): void
  /** Load a shipped example through the same path as an imported file. */
  loadExample(exampleId: string): void
  /** Load model JSON text the user imported or restored. */
  loadText(text: string, source: DocumentSource): void
  closeDocument(): void
  /** Change one parameter's assumed value or distribution; the model is re-validated. */
  editParameter(parameterId: Id, distribution: Distribution): void
  /** Change an intervention's value, window or cost; the model is re-validated. */
  editIntervention(interventionId: Id, edit: InterventionEdit): void
  setSelection(selection: readonly Id[]): void
  toggleIntervention(interventionId: Id): void
  setStudy(study: Partial<StudySettings>): void
  setOptimizer(optimizer: Partial<OptimizerSettings>): void
  inspectVariable(variableId: Id | null): void
  runMonteCarlo(): void
  cancelMonteCarlo(): void
  runOptimization(): void
  cancelOptimization(): void
  /** Save the current document locally. Returns false when the browser refused. */
  saveCurrentDocument(name: string): boolean
  listSaved(): SavedDocument[]
  deleteSaved(id: string): void
}

export interface StudioContextValue {
  readonly state: StudioState
  readonly engine: EnginePort
  readonly actions: StudioActions
}

export const StudioContext = createContext<StudioContextValue | null>(null)

/**
 * Access the studio from a component.
 * Failure cases: throws when used outside `StudioProvider` (a programming error).
 */
export function useStudio(): StudioContextValue {
  const value = useContext(StudioContext)
  if (!value) throw new Error('useStudio must be used inside StudioProvider')
  return value
}
