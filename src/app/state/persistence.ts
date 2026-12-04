/**
 * Local persistence: saved model documents and the last working session.
 *
 * What: a small storage abstraction over `localStorage`, with an in-memory
 * stand-in for tests and for browsers where storage is blocked.
 * Why: the studio needs no account or server. Only INPUTS are stored (model
 * text, selection, study settings). Results are never stored: they are always
 * recomputed by the engine, so a saved session can never show a stale number.
 */
import type { Id } from '../engine/contract.ts'
import type { OptimizerSettings, StudySettings } from './studioState.ts'
import type { StageId } from '../stages.ts'

/** Minimal key-value store; `localStorage` satisfies it. */
export interface KeyValueStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

/** Storage keys, versioned so a future format change cannot misread old data. */
export const STORAGE_KEYS = {
  savedDocuments: 'butterfly-effect/v1/saved-documents',
  session: 'butterfly-effect/v1/session',
} as const

/** Most saved documents kept; the oldest is dropped beyond this. */
export const MAX_SAVED_DOCUMENTS = 20

export interface SavedDocument {
  readonly id: string
  readonly name: string
  /** ISO 8601 time of saving. */
  readonly savedAt: string
  readonly text: string
}

/** Inputs of the last session; enough to restore the workspace, never any result. */
export interface SessionSnapshot {
  readonly text: string
  readonly sourceLabel: string
  readonly exampleId: string | null
  readonly selection: readonly Id[]
  readonly study: StudySettings
  readonly optimizer: OptimizerSettings
  readonly stage: StageId
}

/** In-memory store used in tests and as the fallback when the browser blocks storage. */
export function createMemoryStore(): KeyValueStore {
  const items = new Map<string, string>()
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  }
}

/**
 * Get the browser's local storage, or a memory store when it is unavailable
 * (private mode, blocked storage, or no browser at all).
 */
export function defaultStore(): KeyValueStore {
  try {
    const storage = globalThis.localStorage
    const probe = 'butterfly-effect/probe'
    storage.setItem(probe, '1')
    storage.removeItem(probe)
    return storage
  } catch {
    return createMemoryStore()
  }
}

function readJson(store: KeyValueStore, key: string): unknown {
  try {
    const raw = store.getItem(key)
    return raw === null ? null : (JSON.parse(raw) as unknown)
  } catch {
    // Corrupt or unreadable entry: treat as absent rather than break the app.
    return null
  }
}

/** Outcome of a write; false means the browser refused (for example the quota is full). */
function writeJson(store: KeyValueStore, key: string, value: unknown): boolean {
  try {
    store.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

const isSavedDocument = (value: unknown): value is SavedDocument =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as SavedDocument).id === 'string' &&
  typeof (value as SavedDocument).name === 'string' &&
  typeof (value as SavedDocument).savedAt === 'string' &&
  typeof (value as SavedDocument).text === 'string'

/**
 * List saved documents, newest first.
 * @param store where to read from
 * @returns valid entries only; malformed ones are ignored
 */
export function listSavedDocuments(store: KeyValueStore): SavedDocument[] {
  const raw = readJson(store, STORAGE_KEYS.savedDocuments)
  return Array.isArray(raw) ? raw.filter(isSavedDocument) : []
}

/**
 * Save a model document under a name.
 * @param store where to write
 * @param name user-given name
 * @param text the model JSON text
 * @param now clock, injectable for tests
 * @returns the saved entry, or null when the browser refused the write
 */
export function saveDocument(
  store: KeyValueStore,
  name: string,
  text: string,
  now: () => Date = () => new Date(),
): SavedDocument | null {
  const savedAt = now().toISOString()
  const existing = listSavedDocuments(store)
  // The time alone is not unique (two saves can share a millisecond), so add a suffix until it is.
  const taken = new Set(existing.map((saved) => saved.id))
  let id = `saved-${savedAt}`
  for (let suffix = 2; taken.has(id); suffix += 1) id = `saved-${savedAt}-${suffix}`
  const entry: SavedDocument = { id, name, savedAt, text }
  const next = [entry, ...existing].slice(0, MAX_SAVED_DOCUMENTS)
  return writeJson(store, STORAGE_KEYS.savedDocuments, next) ? entry : null
}

/** Delete a saved document by id. Returns false when the write failed. */
export function deleteSavedDocument(store: KeyValueStore, id: string): boolean {
  const next = listSavedDocuments(store).filter((entry) => entry.id !== id)
  return writeJson(store, STORAGE_KEYS.savedDocuments, next)
}

/** Remember the inputs of the current session. Returns false when the write failed. */
export function saveSession(store: KeyValueStore, snapshot: SessionSnapshot): boolean {
  return writeJson(store, STORAGE_KEYS.session, snapshot)
}

/**
 * Read the last session's inputs.
 * @returns the snapshot, or null when there is none or it is malformed
 */
export function loadSession(store: KeyValueStore): SessionSnapshot | null {
  const raw = readJson(store, STORAGE_KEYS.session) as Partial<SessionSnapshot> | null
  const selectionIsValid = Array.isArray(raw?.selection) && raw.selection.every((id) => typeof id === 'string')
  const studyIsValid = typeof raw?.study === 'object' && raw.study !== null
  if (!raw || typeof raw.text !== 'string' || !selectionIsValid || !studyIsValid) return null
  return raw as SessionSnapshot
}

/** Forget the last session. */
export function clearSession(store: KeyValueStore): void {
  try {
    store.removeItem(STORAGE_KEYS.session)
  } catch {
    // Nothing to do: storage is unavailable, so there is nothing stored either.
  }
}
