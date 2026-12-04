/**
 * QA: the keyed string catalogue. Completeness for engine codes, well-formed placeholders,
 * honest wording (no prediction language as a claim), and no result figures in example copy.
 */
import { describe, expect, it } from 'vitest'
import type { ErrorCode, WarningCode } from '../../src/app/engine/contract.ts'
import { hasString, t, tDynamic } from '../../src/app/strings.ts'
import { CHART_STRINGS } from '../../src/app/strings/charts.ts'
import { COMMON_STRINGS } from '../../src/app/strings/common.ts'
import { ERROR_STRINGS } from '../../src/app/strings/errors.ts'
import { EXPLORER_STRINGS } from '../../src/app/strings/explorer.ts'
import { LANDING_STRINGS } from '../../src/app/strings/landing.ts'
import { METHODOLOGY_STRINGS } from '../../src/app/strings/methodology.ts'
import { ORACLE_STRINGS } from '../../src/app/strings/oracle.ts'
import { PUMPKIN_CO_STRINGS } from '../../src/app/strings/pumpkinCo.ts'
import { STAGE_STRINGS } from '../../src/app/strings/stages.ts'
import { WORKSPACE_STRINGS } from '../../src/app/strings/workspaces.ts'
import study from '../../src/examples/pumpkin-co.study.json'

const MODULES: Record<string, Record<string, string>> = {
  charts: CHART_STRINGS,
  common: COMMON_STRINGS,
  errors: ERROR_STRINGS,
  explorer: EXPLORER_STRINGS,
  landing: LANDING_STRINGS,
  methodology: METHODOLOGY_STRINGS,
  oracle: ORACLE_STRINGS,
  pumpkinCo: PUMPKIN_CO_STRINGS,
  stages: STAGE_STRINGS,
  workspaces: WORKSPACE_STRINGS,
}
const ENTRIES: [string, string][] = Object.values(MODULES).flatMap((module) => Object.entries(module))

// Written out here (not derived) so a code added to contract.ts without a message is caught.
const ERROR_CODES: ErrorCode[] = [
  'E_SCHEMA', 'E_SCHEMA_VERSION', 'E_DUPLICATE_ID', 'E_INVALID_ID', 'E_UNKNOWN_REF', 'E_PREV_NOT_STATE', 'E_CYCLE',
  'E_INVALID_BOUNDS', 'E_INVALID_DISTRIBUTION', 'E_NON_FINITE_INPUT', 'E_PARAM_OUT_OF_BOUNDS', 'E_LIMIT_EXCEEDED',
  'E_INTERVENTION_TARGET', 'E_INTERVENTION_WINDOW', 'E_INTERVENTION_OUT_OF_BOUNDS', 'E_INVALID_COST',
  'E_STREAM_COLLISION', 'E_INTERVENTION_CONFLICT', 'E_UNKNOWN_INTERVENTION', 'E_DIV_ZERO', 'E_CLAMP_RANGE',
  'E_NON_FINITE', 'E_CANCELLED', 'E_INVALID_SEED', 'E_INVALID_RUNS', 'E_NO_VALID_RUNS', 'E_UNKNOWN_OBJECTIVE',
  'E_INVALID_BUDGET', 'E_OBJECTIVE_SCALE',
]
const WARNING_CODES: WarningCode[] = ['W_BOUND_VIOLATION', 'W_LARGE_MAGNITUDE', 'W_UNUSED_VARIABLE']

describe('error and warning messages', () => {
  it.each([...ERROR_CODES, ...WARNING_CODES])('error.%s exists and is a sentence', (code) => {
    const key = `error.${code}`
    expect(hasString(key), key).toBe(true)
    const text = (ERROR_STRINGS as Record<string, string>)[key]!
    expect(text.trim().length).toBeGreaterThan(20)
    expect(text).toMatch(/[.!?]$/)
  })

  it('has a fallback message, and no message for a code that does not exist', () => {
    expect(hasString('error.unknown')).toBe(true)
    // X_ENGINE_FAILURE is the studio's own code for "the engine threw" (src/app/engine/guard.ts).
    // It is listed by name so any other message without an engine code is still caught.
    const known = new Set<string>([...ERROR_CODES, ...WARNING_CODES, 'unknown', 'X_ENGINE_FAILURE'])
    const orphans = Object.keys(ERROR_STRINGS)
      .filter((key) => key.startsWith('error.'))
      .map((key) => key.slice('error.'.length))
      .filter((code) => !known.has(code))
    expect(orphans).toEqual([])
  })

  it('tDynamic falls back to error.unknown for a code it has no message for', () => {
    expect(tDynamic('error.E_NOT_A_CODE', 'error.unknown')).toBe(t('error.unknown'))
    expect(tDynamic('error.E_CYCLE', 'error.unknown')).toBe(t('error.E_CYCLE'))
  })
})

describe('catalogue integrity', () => {
  it('has many entries and no key is defined in two modules (a spread would silently overwrite)', () => {
    const seen = new Map<string, string>()
    const clashes: string[] = []
    for (const [moduleName, module] of Object.entries(MODULES)) {
      for (const key of Object.keys(module)) {
        if (seen.has(key)) clashes.push(`${key} in ${seen.get(key)} and ${moduleName}`)
        seen.set(key, moduleName)
      }
    }
    expect(clashes).toEqual([])
    expect(seen.size).toBeGreaterThan(100)
  })

  it('every module key is reachable through the merged catalogue', () => {
    const missing = ENTRIES.filter(([key]) => !hasString(key)).map(([key]) => key)
    expect(missing).toEqual([])
  })

  it('no value is empty or only whitespace, and none is a leftover placeholder text', () => {
    const bad = ENTRIES.filter(([, value]) => typeof value !== 'string' || value.trim() === '' || /\b(TODO|TBD|FIXME|lorem ipsum)\b/i.test(value))
    expect(bad.map(([key]) => key)).toEqual([])
  })

  it('keys are dotted and use letters, digits and underscores only', () => {
    const bad = ENTRIES.filter(([key]) => !/^[a-z][A-Za-z0-9]*(\.[A-Za-z0-9_]+)+$/.test(key)).map(([key]) => key)
    expect(bad).toEqual([])
  })

  it('every {placeholder} is a well-formed name; no stray braces; no unsupported ICU syntax', () => {
    const bad: string[] = []
    for (const [key, value] of ENTRIES) {
      const stripped = value.replace(/\{[A-Za-z][A-Za-z0-9]*\}/g, '')
      if (/[{}]/.test(stripped)) bad.push(key)
    }
    expect(bad).toEqual([])
  })

  it('no stray whitespace at the ends, double spaces or hard line breaks in a value', () => {
    const bad = ENTRIES.filter(([, value]) => value !== value.trim() || /  |\n/.test(value)).map(([key]) => key)
    expect(bad).toEqual([])
  })
})

describe('placeholder substitution', () => {
  const key = ENTRIES.find(([, value]) => /\{value\}/.test(value))![0] as Parameters<typeof t>[0]

  it('fills a placeholder with plain text', () => {
    expect(t(key, { value: '42', unit: 'u', name: 'n', label: 'l' })).toContain('42')
  })

  it('FINDING: a value containing a regular-expression replacement pattern is shown literally', () => {
    // String.prototype.replaceAll treats $& and $1 specially in a replacement STRING.
    // A file or variable name containing them would be shown wrongly.
    expect(t(key, { value: 'a$&b', unit: '', name: '', label: '' })).toContain('a$&b')
    expect(t(key, { value: "x$'y", unit: '', name: '', label: '' })).toContain("x$'y")
  })

  it('FINDING: a value that looks like another placeholder is not expanded a second time', () => {
    // The template itself also holds {unit}, so that one is filled with ''; the INSERTED text
    // '{unit}' must survive literally instead of being expanded in a second pass.
    const text = t(key, { value: '{unit}', unit: '', name: '', label: '' })
    expect(text).toContain('{unit}')
  })
})

/** Words that would turn a scenario explorer into a claim of foresight or proof. */
const BANNED = /\b(predict\w*|forecast\w*|confidence intervals?|proves?|proven|causes)\b/i
/** A sentence that mentions a banned word is allowed only when it negates it. */
const NEGATION = /\b(not|never)\b/i
const sentences = (text: string): string[] => text.split(/(?<=[.!?])\s+/)

describe('honest wording', () => {
  it('no value uses prediction, forecast, confidence-interval, proof or causation words as a claim', () => {
    const offending: string[] = []
    for (const [key, value] of ENTRIES) {
      for (const sentence of sentences(value)) {
        if (BANNED.test(sentence) && !NEGATION.test(sentence)) offending.push(`${key}: ${sentence}`)
      }
    }
    expect(offending).toEqual([])
  })

  it('lists the sentences that use a banned word only inside a negation (reviewed in the QA report)', () => {
    const allowed: string[] = []
    for (const [key, value] of ENTRIES) {
      for (const sentence of sentences(value)) {
        if (BANNED.test(sentence) && NEGATION.test(sentence)) allowed.push(`${key}: ${sentence}`)
      }
    }
    // Printed so the report can quote them; asserted only to stay small and visible.
    console.info(`NEGATED-USE SENTENCES (${allowed.length})\n${allowed.join('\n')}`)
    expect(allowed.length).toBeLessThan(30)
  })

  it('example copy carries no currency figure or result figure', () => {
    const offending = Object.entries(PUMPKIN_CO_STRINGS).filter(([, value]) =>
      /[$€£¥]\s?\d|\d\s?(USD|EUR|EGP|GBP|dollars|euros|pounds)\b/i.test(value),
    )
    expect(offending.map(([key]) => key)).toEqual([])
  })

  it('every example key starts with example.pumpkin.', () => {
    expect(Object.keys(PUMPKIN_CO_STRINGS).every((key) => key.startsWith('example.pumpkin.'))).toBe(true)
  })

  it('the example fiction notice says the shop is invented and the numbers are not calibrated', () => {
    expect(PUMPKIN_CO_STRINGS['example.pumpkin.fictionNotice']).toMatch(/invented/i)
    expect(PUMPKIN_CO_STRINGS['example.pumpkin.fictionNotice']).toMatch(/not calibrated/i)
  })
})

describe('example study file', () => {
  it('every labelKey is a catalogue key', () => {
    expect(study.featuredSelections.length).toBeGreaterThan(0)
    for (const selection of study.featuredSelections) expect(hasString(selection.labelKey), selection.labelKey).toBe(true)
  })
})
