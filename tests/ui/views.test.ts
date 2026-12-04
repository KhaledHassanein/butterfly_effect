/**
 * QA: the screens, rendered to static HTML with `renderToStaticMarkup` (no browser).
 *
 * (a) With no engine and a loaded document: the unavailable wording appears, no chart
 *     container and no result-looking digits appear in the analysis panels.
 * (b) With a scripted engine and hand-written results: the hand-written values appear
 *     formatted, the provenance fingerprint appears, a stale slot shows the stale notice.
 *
 * Static rendering runs no effects and no clicks: charts are never drawn and handlers never
 * fire. So this proves what the markup contains, not how the page behaves in a browser.
 */
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { UNAVAILABLE_ENGINE, type EnginePort } from '../../src/app/engine/port.ts'
import { StudioProvider, type StudioProviderProps } from '../../src/app/state/StudioProvider.tsx'
import { readDocument } from '../../src/app/state/modelDocument.ts'
import { createMemoryStore } from '../../src/app/state/persistence.ts'
import {
  INITIAL_STATE,
  currentKeys,
  type LoadedDocument,
  type StudioState,
} from '../../src/app/state/studioState.ts'
import type { StageId } from '../../src/app/stages.ts'
import { t } from '../../src/app/strings.ts'
import { formatCents, formatQuantity, shortFingerprint } from '../../src/app/view/format.ts'
import { Studio } from '../../src/components/studio/Studio.tsx'
import { ExplorerStage } from '../../src/components/explorer/ExplorerStage.tsx'
import { RealitiesStage } from '../../src/components/realities/RealitiesStage.tsx'
import { FuturesStage } from '../../src/components/futures/FuturesStage.tsx'
import { WeaverStage } from '../../src/components/weaver/WeaverStage.tsx'
import { OracleStage } from '../../src/components/oracle/OracleStage.tsx'
import { MethodStage } from '../../src/components/method/MethodStage.tsx'
import { EXAMPLES } from '../../src/examples/index.ts'
import {
  FAKE_PORT,
  HAND_COMPARISON,
  HAND_FINGERPRINT,
  HAND_MONTE_CARLO,
  HAND_OPTIMIZATION,
} from './fixtures/fakeEngine.ts'
import { TINY_MODEL, fakeValidated } from './fixtures/tinyModel.ts'

const WORKSPACES: readonly [StageId, ComponentType][] = [
  ['realities', RealitiesStage],
  ['futures', FuturesStage],
  ['weaver', WeaverStage],
]
const ALL_STAGES: readonly [StageId, ComponentType][] = [
  ['oracle', OracleStage],
  ['web', ExplorerStage],
  ...WORKSPACES,
  ['method', MethodStage],
]

// The chart code reads computed style and `window` while rendering (browser-only code). The
// node test environment has neither, so minimal empty stand-ins are installed for this file.
beforeAll(() => {
  vi.stubGlobal('window', {})
  vi.stubGlobal('document', { documentElement: {} })
  vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '' }))
})
afterAll(() => {
  vi.unstubAllGlobals()
})

function render(component: ComponentType, engine: EnginePort, state: StudioState): string {
  return renderToStaticMarkup(
    createElement(
      StudioProvider,
      { engine, store: createMemoryStore(), initialState: state } as StudioProviderProps,
      createElement(component),
    ),
  )
}

function documentFrom(text: string, kind: 'example' | 'import' = 'import'): LoadedDocument {
  const read = readDocument(text)
  if (!read.ok) throw new Error('fixture must be JSON')
  return {
    source: kind === 'example' ? { kind: 'example', exampleId: 'pumpkin-co' } : { kind: 'import', fileName: 'x.json' },
    text,
    syntaxError: null,
    outline: read.outline,
    edited: false,
  }
}

/** The part of a workspace page that holds analysis output (settings panels are excluded). */
function mainRegion(html: string): string {
  const marker = 'be-workspace__main'
  const at = html.indexOf(marker)
  expect(at, 'workspace main region present').toBeGreaterThanOrEqual(0)
  return html.slice(at)
}

const textOf = (html: string): string =>
  html
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')

// ------------------------------------------------------------------ (a)

describe('(a) no engine, document loaded from the example text', () => {
  const example = EXAMPLES[0]!
  const loaded = (stage: StageId): StudioState => ({
    ...INITIAL_STATE,
    view: 'studio',
    stage,
    document: documentFrom(example.modelText, 'example'),
    validation: { status: 'unavailable' },
  })

  it.each(WORKSPACES)('%s: says the analysis is unavailable and shows no chart and no number', (stage, component) => {
    const html = render(component, UNAVAILABLE_ENGINE, loaded(stage))
    const main = mainRegion(html)
    const text = textOf(main)
    expect(text).toContain(t('common.unavailable.noNumbers'))
    expect(main).toContain('be-state--unavailable')
    expect(html).not.toContain('chart-host')
    // No digits at all in the analysis panel: nothing there may look like a result.
    expect(text.match(/\d/g) ?? []).toEqual([])
  })

  it.each(WORKSPACES)('%s: the whole page contains no chart container', (stage, component) => {
    expect(render(component, UNAVAILABLE_ENGINE, loaded(stage))).not.toContain('chart-host')
  })

  it.each(ALL_STAGES)('%s: renders without throwing and without a result placeholder word', (stage, component) => {
    const html = render(component, UNAVAILABLE_ENGINE, loaded(stage))
    expect(html.length).toBeGreaterThan(200)
    const text = textOf(html)
    expect(text).not.toMatch(/undefined|NaN|\[object|lorem ipsum/i)
  })

  it('the studio frame shows the engine-missing badge text and the unavailable validation status', () => {
    const html = render(Studio, UNAVAILABLE_ENGINE, loaded('realities'))
    const text = textOf(html)
    expect(text).toContain(t('common.engine.unavailable'))
    expect(text).toContain(t('studio.doc.status.unavailable'))
  })

  it('the oracle says the document is not validated because the engine is unavailable', () => {
    const text = textOf(render(OracleStage, UNAVAILABLE_ENGINE, loaded('oracle')))
    expect(text).toContain(t('oracle.report.unavailable.title'))
  })

  const MALFORMED = [
    '{}',
    '[]',
    '{"variables":[{"id":"a","type":"parameter"}],"interventions":[{}],"objectives":[{}]}',
    '{"variables":[{"id":"s","type":"state"},{"id":"d","type":"derived"}],"interventions":[{"id":"i"}],"objectives":[{"id":"o"}]}',
  ]
  const MALFORMED_CASES = ALL_STAGES.flatMap(([stage, component]) =>
    MALFORMED.map((text) => [stage, text, component] as const),
  )

  it.each(MALFORMED_CASES)('%s renders an unvalidated malformed document without throwing: %s', (stage, text, component) => {
    const state: StudioState = {
      ...INITIAL_STATE,
      view: 'studio',
      stage,
      document: documentFrom(text),
      validation: { status: 'unavailable' },
    }
    expect(() => render(component, UNAVAILABLE_ENGINE, state)).not.toThrow()
  })

  it('no document: workspaces show the no-document state, not an analysis', () => {
    for (const [stage, component] of WORKSPACES) {
      const text = textOf(render(component, UNAVAILABLE_ENGINE, { ...INITIAL_STATE, view: 'studio', stage }))
      expect(text).not.toContain(t('common.unavailable.noNumbers'))
    }
  })
})

// ------------------------------------------------------------------ (b)

describe('(b) scripted engine and hand-written results', () => {
  const baseState = (stage: StageId): StudioState => ({
    ...INITIAL_STATE,
    view: 'studio',
    stage,
    document: documentFrom(JSON.stringify(TINY_MODEL)),
    validation: { status: 'valid', model: fakeValidated(TINY_MODEL, HAND_FINGERPRINT) },
    selection: ['iv_a'],
    study: { seed: 12345, runs: 500, thresholds: [{ id: 'low_stock', variable: 'stock', aggregate: 'final', op: 'lt', value: 60 }] },
  })

  /** A state whose three slots hold the hand-written results, keyed to the inputs on screen. */
  const readyState = (stage: StageId): StudioState => {
    const base = baseState(stage)
    const keys = currentKeys(base)
    return {
      ...base,
      comparison: { status: 'ready', inputsKey: keys.comparison!, result: HAND_COMPARISON },
      monteCarlo: { status: 'ready', inputsKey: keys.monteCarlo!, result: HAND_MONTE_CARLO },
      optimization: { status: 'ready', inputsKey: keys.optimization!, result: HAND_OPTIMIZATION },
    }
  }

  const staleState = (stage: StageId): StudioState => {
    const state = readyState(stage)
    return {
      ...state,
      comparison: { status: 'ready', inputsKey: 'old inputs', result: HAND_COMPARISON },
      monteCarlo: { status: 'ready', inputsKey: 'old inputs', result: HAND_MONTE_CARLO },
      optimization: { status: 'ready', inputsKey: 'old inputs', result: HAND_OPTIMIZATION },
    }
  }

  it('the scripted port has every capability on', () => {
    expect(FAKE_PORT.status).toBe('available')
  })

  it('realities: shows the engine objective values, formatted, and the provenance', () => {
    const text = textOf(mainRegion(render(RealitiesStage, FAKE_PORT, readyState('realities'))))
    for (const value of [7777.77, 9999.99, 4321.5, 1234.5]) expect(text, String(value)).toContain(formatQuantity(value))
    expect(text).toContain(shortFingerprint(HAND_FINGERPRINT))
    expect(text).not.toContain(t('shared.stale.title'))
    expect(text).not.toContain(t('common.unavailable.noNumbers'))
  })

  it('futures: shows the engine statistics, the breach counts and the provenance with seed, runs and stream version', () => {
    const text = textOf(mainRegion(render(FuturesStage, FAKE_PORT, readyState('futures'))))
    expect(text).toContain(formatQuantity(31415.9))
    expect(text).toContain(formatQuantity(2718.28))
    expect(text).toContain('497')
    expect(text).toContain('123')
    expect(text).toContain(shortFingerprint(HAND_FINGERPRINT))
    expect(text).toContain('fmix32-chain-v1')
    expect(text).toContain('12345')
    expect(text).not.toContain(t('shared.stale.title'))
  })

  it('weaver: shows the winning candidate, its cost in currency units and the provenance', () => {
    const text = textOf(mainRegion(render(WeaverStage, FAKE_PORT, readyState('weaver'))))
    expect(text).toContain(formatQuantity(8642.97))
    expect(text).toContain(formatCents(98765))
    expect(text).toContain(shortFingerprint(HAND_FINGERPRINT))
    expect(text).not.toContain(t('shared.stale.title'))
  })

  it.each(WORKSPACES)('%s: a slot produced by other inputs shows the stale notice above its result', (stage, component) => {
    const text = textOf(mainRegion(render(component, FAKE_PORT, staleState(stage))))
    expect(text).toContain(t('shared.stale.title'))
    // The old result is still shown, not hidden, so the notice must come first.
    expect(text.indexOf(t('shared.stale.title'))).toBeLessThan(text.search(/\d{3,}/))
  })

  it.each(WORKSPACES)('%s: the unavailable notice never appears when the engine is present', (stage, component) => {
    expect(textOf(render(component, FAKE_PORT, readyState(stage)))).not.toContain(t('common.unavailable.noNumbers'))
  })

  it.each(WORKSPACES)('%s: every page states the results are conditional on assumptions', (stage, component) => {
    expect(textOf(render(component, FAKE_PORT, readyState(stage)))).toContain(t('shared.conditional'))
  })

  it.each(WORKSPACES)('%s: idle slots with an engine show the empty prompt, not a number', (stage, component) => {
    const idle = { ...baseState(stage) }
    const main = textOf(mainRegion(render(component, FAKE_PORT, idle)))
    expect(main).not.toContain(t('common.unavailable.noNumbers'))
    expect(main).not.toContain(shortFingerprint(HAND_FINGERPRINT))
  })

  it('an error slot shows the message for its code', () => {
    const state: StudioState = {
      ...baseState('realities'),
      comparison: {
        status: 'error',
        inputsKey: currentKeys(baseState('realities')).comparison!,
        error: { code: 'E_DIV_ZERO', details: {} },
      },
    }
    expect(textOf(mainRegion(render(RealitiesStage, FAKE_PORT, state)))).toContain(t('error.E_DIV_ZERO').slice(0, 40))
  })

  it('every stage renders with the scripted engine and ready results without throwing', () => {
    for (const [stage, component] of ALL_STAGES) {
      expect(() => render(component, FAKE_PORT, readyState(stage)), stage).not.toThrow()
    }
  })
})
