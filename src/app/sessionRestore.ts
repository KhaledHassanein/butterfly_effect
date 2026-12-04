/**
 * Session restore: brings back the inputs of the last working session.
 *
 * What: on first load, re-loads the saved model text through the normal load path, then puts
 * back the selection, study settings and optimiser settings.
 * Why: only INPUTS are stored. Every result is recomputed by the engine, so a restored session
 * can never show a stale number. The inputs are applied in a second step, after the document
 * has landed in state, because the actions read the latest rendered state.
 */
import { useEffect, useRef } from 'react'
import { findExample } from '../examples/index.ts'
import { loadSession, type KeyValueStore, type SessionSnapshot } from './state/persistence.ts'
import { useStudio } from './state/studioContext.ts'

/**
 * Restore the last session once. Call inside `StudioProvider`.
 * @param store where the session snapshot was saved
 * Failure cases: a missing or malformed snapshot restores nothing (the app starts empty).
 */
export function useSessionRestore(store: KeyValueStore): void {
  const { state, actions } = useStudio()
  // A ref flag, not state: React StrictMode runs effects twice in development.
  const started = useRef(false)
  const pending = useRef<SessionSnapshot | null>(null)

  useEffect(() => {
    if (started.current) return
    started.current = true
    const snapshot = loadSession(store)
    if (!snapshot) return
    pending.current = snapshot
    // An example that no longer ships is restored from its saved text instead.
    if (snapshot.exampleId && findExample(snapshot.exampleId)) actions.loadExample(snapshot.exampleId)
    else actions.loadText(snapshot.text, { kind: 'import', fileName: snapshot.sourceLabel })
  }, [actions, store])

  useEffect(() => {
    const snapshot = pending.current
    if (!snapshot || !state.document) return
    pending.current = null
    actions.setStudy(snapshot.study)
    actions.setOptimizer(snapshot.optimizer)
    actions.setSelection(snapshot.selection)
  }, [actions, state.document])
}
