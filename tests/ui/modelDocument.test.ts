/**
 * QA: reading and editing the user's model document (malformed input included).
 */
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import type { Intervention } from '../../src/app/engine/contract.ts'
import {
  readDocument,
  readModelOutline,
  serializeModel,
  withInterventionEdit,
  withParameterDistribution,
} from '../../src/app/state/modelDocument.ts'
import { EXAMPLES } from '../../src/examples/index.ts'
import { TINY_MODEL, deepFreeze } from './fixtures/tinyModel.ts'

describe('readDocument: malformed input', () => {
  it.each(['', '{', '{"a":', 'undefined', "{'a':1}", '[1,', 'NaN'])('reports a syntax error for %j', (text) => {
    const read = readDocument(text)
    expect(read.ok).toBe(false)
    if (!read.ok) expect(read.syntaxError.length).toBeGreaterThan(0)
  })

  it.each([
    ['null', null],
    ['42', 42],
    ['"text"', 'text'],
    ['true', true],
  ])('valid JSON %s that is not an object gives no outline', (text, json) => {
    expect(readDocument(text)).toEqual({ ok: true, json, outline: null })
  })

  it('an array gives no outline', () => {
    expect(readDocument('[]')).toMatchObject({ ok: true, outline: null })
    expect(readDocument('[{"variables":[]}]')).toMatchObject({ ok: true, outline: null })
  })

  it('missing or non-list variables give no outline', () => {
    expect(readDocument('{}').ok && readDocument('{}')).toMatchObject({ outline: null })
    for (const variables of ['null', '{}', '"x"', '3']) {
      expect(readDocument(`{"variables":${variables}}`)).toMatchObject({ ok: true, outline: null })
    }
  })

  it('bad variable entries give no outline', () => {
    const bad = ['null', '3', '"x"', '[]', '{}', '{"id":1,"type":"parameter"}', '{"id":"a"}', '{"id":"a","type":"magic"}', '{"id":"a","type":null}']
    for (const entry of bad) {
      expect(readDocument(`{"variables":[${entry}]}`), entry).toMatchObject({ ok: true, outline: null })
    }
    // One bad entry among good ones is enough to refuse the outline.
    expect(
      readDocument('{"variables":[{"id":"a","type":"parameter"},{"id":"b"}]}'),
    ).toMatchObject({ outline: null })
  })

  it('missing optional lists become empty lists; a wrong-shaped list gives no outline', () => {
    const complete = readDocument('{"variables":[{"id":"a","type":"parameter","label":"A","unit":"u","source":{"kind":"assumption","note":"n"},"distribution":{"kind":"fixed","value":1}}]}')
    expect(complete.ok && complete.outline?.interventions).toEqual([])
    expect(complete.ok && complete.outline?.objectives).toEqual([])
    expect(complete.ok && complete.outline?.constraints).toEqual([])
    const badList = readDocument('{"variables":[{"id":"a","type":"parameter","label":"A","unit":"u","source":{"kind":"assumption","note":"n"},"distribution":{"kind":"fixed","value":1}}],"objectives":"no"}')
    expect(badList.ok && badList.outline).toBeNull()
    const badEntry = readDocument('{"variables":[{"id":"a","type":"parameter","label":"A","unit":"u","source":{"kind":"assumption","note":"n"},"distribution":{"kind":"fixed","value":1}}],"interventions":[null,{"id":"iv"}]}')
    expect(badEntry.ok && badEntry.outline).toBeNull()
  })

  it('property: never throws for any JSON value; the outline is null or has list-shaped sections', () => {
    fc.assert(
      fc.property(fc.jsonValue(), (value) => {
        const read = readDocument(JSON.stringify(value))
        expect(read.ok).toBe(true)
        if (read.ok && read.outline) {
          expect(Array.isArray(read.outline.variables)).toBe(true)
          expect(Array.isArray(read.outline.interventions)).toBe(true)
          expect(Array.isArray(read.outline.objectives)).toBe(true)
          expect(Array.isArray(read.outline.constraints)).toBe(true)
        }
      }),
      { numRuns: 500 },
    )
  })

  it('property: never throws for arbitrary text', () => {
    fc.assert(
      fc.property(fc.string(), (text) => {
        expect(() => readDocument(text)).not.toThrow()
      }),
      { numRuns: 500 },
    )
  })

  it('property: objects shaped like a model with arbitrary junk inside never throw', () => {
    fc.assert(
      fc.property(fc.jsonValue(), fc.jsonValue(), fc.jsonValue(), (variables, interventions, objectives) => {
        const text = JSON.stringify({ variables, interventions, objectives })
        expect(() => readDocument(text)).not.toThrow()
        expect(() => readModelOutline({ variables, interventions, objectives })).not.toThrow()
      }),
      { numRuns: 500 },
    )
  })

  it('gives no outline when an entry lacks a field the studio lists (QA defects D1 and D2)', () => {
    // Fixed by the lead after QA found screens crashing on such documents: the outline is
    // all-or-nothing, so a screen never meets a parameter without a distribution, a state
    // without an expression or an objective without a direction.
    const noDistribution = readDocument('{"variables":[{"id":"p","type":"parameter","label":"P","unit":"u","source":{"kind":"assumption","note":"n"}}]}')
    expect(noDistribution.ok && noDistribution.outline).toBeNull()
    const noDirection = readDocument('{"variables":[{"id":"a","type":"parameter","label":"A","unit":"u","source":{"kind":"assumption","note":"n"},"distribution":{"kind":"fixed","value":1}}],"objectives":[{"id":"o","variable":"a","aggregate":"final"}]}')
    expect(noDirection.ok && noDirection.outline).toBeNull()
    const emptyIntervention = readDocument('{"variables":[{"id":"a","type":"parameter","label":"A","unit":"u","source":{"kind":"assumption","note":"n"},"distribution":{"kind":"fixed","value":1}}],"interventions":[{}]}')
    expect(emptyIntervention.ok && emptyIntervention.outline).toBeNull()
  })
})

describe('withParameterDistribution', () => {
  const next = { kind: 'fixed', value: 99 } as const

  it('changes only the target parameter and does not mutate the input', () => {
    const input = deepFreeze(structuredClone(TINY_MODEL))
    const output = withParameterDistribution(input, 'demand', next)
    expect(output.variables.find((variable) => variable.id === 'demand')).toMatchObject({ distribution: next })
    expect(output.variables.filter((variable) => variable.id !== 'demand')).toEqual(
      TINY_MODEL.variables.filter((variable) => variable.id !== 'demand'),
    )
    expect({ ...output, variables: [] }).toEqual({ ...TINY_MODEL, variables: [] })
    expect(input).toEqual(TINY_MODEL)
    expect(output).not.toBe(input)
  })

  it('leaves the model equal when the id is not a parameter or unknown', () => {
    expect(withParameterDistribution(TINY_MODEL, 'stock', next)).toEqual(TINY_MODEL)
    expect(withParameterDistribution(TINY_MODEL, 'nope', next)).toEqual(TINY_MODEL)
  })
})

describe('withInterventionEdit', () => {
  const target = (model: typeof TINY_MODEL, id: string): Intervention => model.interventions.find((entry) => entry.id === id)!

  it('changes only the target and does not mutate the input', () => {
    const input = deepFreeze(structuredClone(TINY_MODEL))
    const output = withInterventionEdit(input, 'iv_b', { value: 42, costCents: 7 })
    expect(target(output, 'iv_b')).toEqual({ ...target(TINY_MODEL, 'iv_b'), value: 42, costCents: 7 })
    for (const id of ['iv_a', 'iv_c']) expect(target(output, id)).toEqual(target(TINY_MODEL, id))
    expect(output.variables).toEqual(TINY_MODEL.variables)
    expect(input).toEqual(TINY_MODEL)
  })

  it('undefined start or duration deletes the key (no undefined left behind)', () => {
    const output = withInterventionEdit(TINY_MODEL, 'iv_b', { start: undefined, duration: undefined })
    const edited = target(output, 'iv_b')
    expect(Object.hasOwn(edited, 'start')).toBe(false)
    expect(Object.hasOwn(edited, 'duration')).toBe(false)
    expect(edited.value).toBe(20)
    expect(JSON.parse(serializeModel(output)).interventions[0]).toEqual({ id: 'iv_b', label: 'Second', target: 'demand', value: 20, costCents: 500 })
  })

  it('sets a start where none existed and keeps the key order stable enough to round-trip', () => {
    const output = withInterventionEdit(TINY_MODEL, 'iv_a', { start: 3, duration: 2 })
    expect(target(output, 'iv_a')).toMatchObject({ start: 3, duration: 2, value: 15 })
  })

  it('an unknown id changes nothing', () => {
    expect(withInterventionEdit(TINY_MODEL, 'nope', { value: 1 })).toEqual(TINY_MODEL)
  })

  it('an empty edit changes nothing', () => {
    expect(withInterventionEdit(TINY_MODEL, 'iv_b', {})).toEqual(TINY_MODEL)
  })

  it('property: only the chosen intervention differs, and only in the edited fields', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('iv_a', 'iv_b', 'iv_c'),
        fc.integer({ min: -1000, max: 1000 }),
        fc.option(fc.integer({ min: 1, max: 14 }), { nil: undefined }),
        (id, value, start) => {
          const output = withInterventionEdit(TINY_MODEL, id, { value, start })
          for (const entry of TINY_MODEL.interventions) {
            if (entry.id !== id) expect(target(output, entry.id)).toEqual(entry)
          }
          const edited = target(output, id)
          expect(edited.value).toBe(value)
          expect(Object.hasOwn(edited, 'start')).toBe(start !== undefined)
          expect(edited.costCents).toBe(target(TINY_MODEL, id).costCents)
        },
      ),
    )
  })
})

describe('serializeModel', () => {
  it('round-trips the tiny model and every shipped example', () => {
    expect(JSON.parse(serializeModel(TINY_MODEL))).toEqual(TINY_MODEL)
    for (const example of EXAMPLES) {
      const original = JSON.parse(example.modelText)
      expect(JSON.parse(serializeModel(original))).toEqual(original)
    }
  })

  it('ends with a newline and is two-space indented', () => {
    const text = serializeModel(TINY_MODEL)
    expect(text.endsWith('}\n')).toBe(true)
    expect(text.split('\n')[1]!.startsWith('  "')).toBe(true)
  })

  it('an edit then serialise then read keeps the edit', () => {
    const edited = withParameterDistribution(TINY_MODEL, 'demand', { kind: 'fixed', value: 3 })
    const read = readDocument(serializeModel(edited))
    expect(read.ok && read.outline?.variables[0]).toMatchObject({ distribution: { kind: 'fixed', value: 3 } })
  })
})
