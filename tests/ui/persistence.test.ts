/**
 * QA: local persistence. Inputs only; never results; never throws on a bad store.
 */
import { describe, expect, it } from 'vitest'
import {
  MAX_SAVED_DOCUMENTS,
  STORAGE_KEYS,
  clearSession,
  createMemoryStore,
  defaultStore,
  deleteSavedDocument,
  listSavedDocuments,
  loadSession,
  saveDocument,
  saveSession,
  type KeyValueStore,
  type SessionSnapshot,
} from '../../src/app/state/persistence.ts'

const SNAPSHOT: SessionSnapshot = {
  text: '{"a":1}',
  sourceLabel: 'pumpkin-co',
  exampleId: 'pumpkin-co',
  selection: ['iv_a'],
  study: { seed: 1, runs: 100, thresholds: [] },
  optimizer: { objectiveId: null, budgetCents: null, candidateIds: null, underUncertainty: false, runs: 300 },
  stage: 'realities',
}

const clock = (iso: string) => () => new Date(iso)

/** A store that refuses every write, like a full quota. */
function failingStore(): KeyValueStore {
  return {
    getItem: () => null,
    setItem: () => {
      throw new Error('QuotaExceededError')
    },
    removeItem: () => {
      throw new Error('blocked')
    },
  }
}

describe('saved documents', () => {
  it('round-trips through the memory store, newest first', () => {
    const store = createMemoryStore()
    const one = saveDocument(store, 'one', '{"x":1}', clock('2026-01-01T00:00:00.000Z'))
    const two = saveDocument(store, 'two', '{"x":2}', clock('2026-01-02T00:00:00.000Z'))
    expect(one).not.toBeNull()
    expect(two).not.toBeNull()
    expect(listSavedDocuments(store).map((entry) => entry.name)).toEqual(['two', 'one'])
    expect(listSavedDocuments(store)[1]).toEqual(one)
  })

  it('delete removes only the chosen entry', () => {
    const store = createMemoryStore()
    const one = saveDocument(store, 'one', 'a', clock('2026-01-01T00:00:00.000Z'))!
    saveDocument(store, 'two', 'b', clock('2026-01-02T00:00:00.000Z'))
    expect(deleteSavedDocument(store, one.id)).toBe(true)
    expect(listSavedDocuments(store).map((entry) => entry.name)).toEqual(['two'])
  })

  it('keeps at most MAX_SAVED_DOCUMENTS, dropping the oldest', () => {
    const store = createMemoryStore()
    for (let index = 0; index < MAX_SAVED_DOCUMENTS + 5; index += 1) {
      saveDocument(store, `doc${index}`, String(index), () => new Date(Date.UTC(2026, 0, 1, 0, 0, index)))
    }
    const list = listSavedDocuments(store)
    expect(list).toHaveLength(MAX_SAVED_DOCUMENTS)
    expect(list[0]!.name).toBe(`doc${MAX_SAVED_DOCUMENTS + 4}`)
    expect(list.at(-1)!.name).toBe('doc5')
  })

  it('two saves in the same millisecond with the same text length get different ids (finding if not)', () => {
    const store = createMemoryStore()
    const same = clock('2026-01-01T00:00:00.000Z')
    const a = saveDocument(store, 'a', 'xx', same)!
    const b = saveDocument(store, 'b', 'yy', same)!
    expect(a.id).not.toBe(b.id)
  })

  it('corrupt JSON in storage is ignored', () => {
    const store = createMemoryStore()
    store.setItem(STORAGE_KEYS.savedDocuments, '{not json')
    expect(listSavedDocuments(store)).toEqual([])
    // A new save still works over the corrupt entry.
    expect(saveDocument(store, 'ok', 'text')).not.toBeNull()
    expect(listSavedDocuments(store)).toHaveLength(1)
  })

  it('malformed entries are filtered out, valid ones kept', () => {
    const store = createMemoryStore()
    const good = { id: 'g', name: 'n', savedAt: 's', text: 't' }
    store.setItem(STORAGE_KEYS.savedDocuments, JSON.stringify([good, null, 3, { id: 1 }, { id: 'x', name: 'n' }]))
    expect(listSavedDocuments(store)).toEqual([good])
    store.setItem(STORAGE_KEYS.savedDocuments, JSON.stringify({ not: 'a list' }))
    expect(listSavedDocuments(store)).toEqual([])
  })

  it('a store whose setItem throws: saveDocument returns null, nothing throws', () => {
    const store = failingStore()
    expect(() => saveDocument(store, 'n', 't')).not.toThrow()
    expect(saveDocument(store, 'n', 't')).toBeNull()
    expect(deleteSavedDocument(store, 'x')).toBe(false)
  })
})

describe('session', () => {
  it('round-trips', () => {
    const store = createMemoryStore()
    expect(saveSession(store, SNAPSHOT)).toBe(true)
    expect(loadSession(store)).toEqual(SNAPSHOT)
  })

  it('saves only input fields: no result, comparison, study output or optimisation output', () => {
    const store = createMemoryStore()
    saveSession(store, SNAPSHOT)
    const raw = JSON.parse(store.getItem(STORAGE_KEYS.session)!) as Record<string, unknown>
    expect(Object.keys(raw).sort()).toEqual(['exampleId', 'optimizer', 'selection', 'sourceLabel', 'stage', 'study', 'text'])
    const allKeys = JSON.stringify(raw, (_key, value: unknown) => value).match(/"[A-Za-z]+":/g) ?? []
    expect(allKeys.filter((key) => /result|comparison|series|quantile|candidates|ranking|fingerprint/i.test(key))).toEqual([])
  })

  it('a store whose setItem throws: saveSession returns false, nothing throws', () => {
    expect(() => saveSession(failingStore(), SNAPSHOT)).not.toThrow()
    expect(saveSession(failingStore(), SNAPSHOT)).toBe(false)
  })

  it('corrupt or incomplete session data loads as null', () => {
    const store = createMemoryStore()
    for (const raw of ['{broken', 'null', '[]', '{"text":1}', '{"text":"t","selection":"x","study":{}}', '{"text":"t","selection":[]}']) {
      store.setItem(STORAGE_KEYS.session, raw)
      expect(loadSession(store), raw).toBeNull()
    }
    store.removeItem(STORAGE_KEYS.session)
    expect(loadSession(store)).toBeNull()
  })

  it('FINDING-CHECK: a session whose study is JSON null does not load as a snapshot', () => {
    // typeof null === "object", so a null study passes a naive typeof check.
    const store = createMemoryStore()
    store.setItem(STORAGE_KEYS.session, JSON.stringify({ text: 't', selection: [], study: null }))
    expect(loadSession(store)).toBeNull()
  })

  it('a session whose selection holds non-strings does not load as a snapshot', () => {
    const store = createMemoryStore()
    store.setItem(STORAGE_KEYS.session, JSON.stringify({ ...SNAPSHOT, selection: [1, null, { a: 1 }] }))
    expect(loadSession(store)).toBeNull()
  })

  it('clearSession removes it and never throws on a blocked store', () => {
    const store = createMemoryStore()
    saveSession(store, SNAPSHOT)
    clearSession(store)
    expect(loadSession(store)).toBeNull()
    expect(() => clearSession(failingStore())).not.toThrow()
  })
})

describe('defaultStore', () => {
  it('falls back to a working in-memory store without a browser', () => {
    const store = defaultStore()
    store.setItem('k', 'v')
    expect(store.getItem('k')).toBe('v')
    store.removeItem('k')
    expect(store.getItem('k')).toBeNull()
  })
})
