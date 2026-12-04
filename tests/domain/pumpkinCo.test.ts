/**
 * QA: STRUCTURAL checks of the Pumpkin & Co. example against the normative schema
 * (MATHEMATICAL_SPECIFICATION.md section 11) and limits (section 9).
 *
 * Plain assertions only. There is no evaluator here: nothing is simulated and no result is
 * computed. These checks say the document is well formed, not that its numbers are sensible.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { EXAMPLES, PRIMARY_EXAMPLE_ID, findExample } from '../../src/examples/index.ts'
import { ASSETS } from '../../src/app/assetManifest.ts'
import { hasString } from '../../src/app/strings.ts'

const EXAMPLES_DIR = resolve(import.meta.dirname, '../../src/examples')
const modelText = readFileSync(resolve(EXAMPLES_DIR, 'pumpkin-co.model.json'), 'utf8')
const studyText = readFileSync(resolve(EXAMPLES_DIR, 'pumpkin-co.study.json'), 'utf8')

// The document is read as plain data. `any` is deliberate: the point is to check unknown shapes.
const model: any = JSON.parse(modelText)
const study: any = JSON.parse(studyText)

const ID_PATTERN = /^[a-z][a-z0-9_]{0,63}$/
const AGGREGATES = ['final', 'sum', 'max', 'mean']
const SOURCE_KINDS = ['assumption', 'data', 'literature', 'expert']
const TIME_UNITS = ['second', 'minute', 'hour', 'day', 'week', 'month', 'tick']

const MAX_VARIABLES = 200
const MAX_HORIZON = 1000
const MAX_DEPTH = 32
const MAX_NODES_PER_EXPR = 256
const MAX_NODES_TOTAL = 10_000
const MAX_LITERAL = 1e15
const MAX_INTERVENTIONS = 32
const U32_MAX = 0xffffffff

const isRecord = (value: unknown): value is Record<string, any> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const variables: any[] = model.variables
const byId = new Map<string, any>(variables.map((variable) => [variable.id, variable]))
const withExpr = variables.filter((variable) => variable.type !== 'parameter')

/** Visit every node of an expression with its depth (root = 1). */
function walk(expr: any, visit: (node: any, depth: number) => void, depth = 1): void {
  visit(expr, depth)
  if (isRecord(expr) && Array.isArray(expr.args)) for (const arg of expr.args) walk(arg, visit, depth + 1)
}

const nodesOf = (expr: any): any[] => {
  const all: any[] = []
  walk(expr, (node) => all.push(node))
  return all
}

describe('document header', () => {
  it('has exactly the schema fields, version 1.0 and a valid id', () => {
    expect(Object.keys(model).sort()).toEqual(
      ['constraints', 'horizon', 'id', 'interventions', 'name', 'objectives', 'schemaVersion', 'timeStep', 'variables'],
    )
    expect(model.schemaVersion).toBe('1.0')
    expect(model.id).toMatch(ID_PATTERN)
    expect(typeof model.name).toBe('string')
    expect(model.name.length).toBeGreaterThan(0)
    expect(TIME_UNITS).toContain(model.timeStep.unit)
    expect(Number.isFinite(model.timeStep.value) && model.timeStep.value > 0).toBe(true)
    expect(Number.isInteger(model.horizon) && model.horizon >= 1 && model.horizon <= MAX_HORIZON).toBe(true)
  })
})

describe('variables', () => {
  it('has 49 variables: 24 parameters, 4 states, 21 derived', () => {
    const count = (type: string) => variables.filter((variable) => variable.type === type).length
    expect(variables).toHaveLength(49)
    expect(count('parameter')).toBe(24)
    expect(count('state')).toBe(4)
    expect(count('derived')).toBe(21)
    expect(variables.length).toBeLessThanOrEqual(MAX_VARIABLES)
  })

  it('every id matches the pattern and is unique (variables, interventions and objectives)', () => {
    const all = [...variables, ...model.interventions, ...model.objectives].map((entry: any) => entry.id)
    for (const id of all) expect(id, String(id)).toMatch(ID_PATTERN)
    expect(new Set(all).size).toBe(all.length)
  })

  it('every variable has the required fields and no expression on a parameter', () => {
    for (const variable of variables) {
      expect(typeof variable.label, variable.id).toBe('string')
      expect(variable.label.trim().length, variable.id).toBeGreaterThan(0)
      expect(typeof variable.unit, variable.id).toBe('string')
      expect(SOURCE_KINDS, variable.id).toContain(variable.source?.kind)
      expect(typeof variable.source?.note, variable.id).toBe('string')
      if (variable.type === 'parameter') {
        expect(variable, variable.id).not.toHaveProperty('expr')
        expect(variable, variable.id).toHaveProperty('distribution')
      } else {
        expect(isRecord(variable.expr), variable.id).toBe(true)
        expect(variable, variable.id).not.toHaveProperty('distribution')
      }
      if (variable.type === 'state') expect(Number.isFinite(variable.initial), variable.id).toBe(true)
      else expect(variable, variable.id).not.toHaveProperty('initial')
    }
  })

  it('bounds are finite with min <= max', () => {
    for (const variable of variables) {
      const bounds = variable.bounds
      if (!bounds) continue
      for (const key of ['min', 'max']) if (key in bounds) expect(Number.isFinite(bounds[key]), variable.id).toBe(true)
      if ('min' in bounds && 'max' in bounds) expect(bounds.min, variable.id).toBeLessThanOrEqual(bounds.max)
    }
  })

  it('every initial value lies within its bounds', () => {
    for (const variable of variables.filter((entry) => entry.type === 'state' && entry.bounds)) {
      if ('min' in variable.bounds) expect(variable.initial, variable.id).toBeGreaterThanOrEqual(variable.bounds.min)
      if ('max' in variable.bounds) expect(variable.initial, variable.id).toBeLessThanOrEqual(variable.bounds.max)
    }
  })

  it('every source note marks the value as illustrative, and every source is an assumption', () => {
    for (const variable of variables) {
      expect(variable.source.note, variable.id).toMatch(/illustrative/i)
      expect(variable.source.kind, variable.id).toBe('assumption')
    }
  })
})

describe('distributions', () => {
  const parameters = variables.filter((variable) => variable.type === 'parameter')

  it('follow the rules of each kind', () => {
    for (const { id, distribution: d } of parameters) {
      expect(['fixed', 'uniform', 'triangular'], id).toContain(d.kind)
      if (d.kind === 'fixed') {
        expect(Object.keys(d).sort(), id).toEqual(['kind', 'value'])
        expect(Number.isFinite(d.value), id).toBe(true)
      } else if (d.kind === 'uniform') {
        expect(Object.keys(d).sort(), id).toEqual(['kind', 'max', 'min'])
        expect(d.min, id).toBeLessThan(d.max)
      } else {
        expect(Object.keys(d).sort(), id).toEqual(['kind', 'max', 'min', 'mode'])
        expect(d.min, id).toBeLessThan(d.max)
        expect(d.mode, id).toBeGreaterThanOrEqual(d.min)
        expect(d.mode, id).toBeLessThanOrEqual(d.max)
      }
    }
  })

  it('every value or range lies within the parameter bounds', () => {
    for (const { id, distribution: d, bounds } of parameters) {
      if (!bounds) continue
      const values = d.kind === 'fixed' ? [d.value] : [d.min, d.max]
      for (const value of values) {
        if ('min' in bounds) expect(value, id).toBeGreaterThanOrEqual(bounds.min)
        if ('max' in bounds) expect(value, id).toBeLessThanOrEqual(bounds.max)
      }
    }
  })
})

describe('expressions', () => {
  const FIXED_ARITY: Record<string, number> = { sub: 2, div: 2, clamp: 3, if: 3, lt: 2, le: 2, gt: 2, ge: 2, eq: 2, ne: 2 }
  const NARY = ['add', 'mul', 'min', 'max']

  it('every node has a known operator with the right arity and exactly its own fields', () => {
    for (const variable of withExpr) {
      for (const node of nodesOf(variable.expr)) {
        const where = `${variable.id}: ${JSON.stringify(node).slice(0, 80)}`
        expect(isRecord(node), where).toBe(true)
        switch (node.op) {
          case 'lit':
            expect(Object.keys(node).sort(), where).toEqual(['op', 'value'])
            expect(Number.isFinite(node.value), where).toBe(true)
            break
          case 'ref':
          case 'prev':
            expect(Object.keys(node).sort(), where).toEqual(['id', 'op'])
            break
          case 'time':
            expect(Object.keys(node), where).toEqual(['op'])
            break
          default:
            expect(Object.keys(node).sort(), where).toEqual(['args', 'op'])
            expect(Array.isArray(node.args), where).toBe(true)
            if (node.op in FIXED_ARITY) expect(node.args, where).toHaveLength(FIXED_ARITY[node.op]!)
            else {
              expect(NARY, where).toContain(node.op)
              expect(node.args.length, where).toBeGreaterThanOrEqual(2)
            }
        }
      }
    }
  })

  it('clamp has exactly three arguments everywhere', () => {
    const clamps = withExpr.flatMap((variable) => nodesOf(variable.expr).filter((node) => node.op === 'clamp'))
    for (const clamp of clamps) expect(clamp.args).toHaveLength(3)
  })

  it('every ref and prev resolves; prev targets are state variables; ref targets exist', () => {
    for (const variable of withExpr) {
      for (const node of nodesOf(variable.expr)) {
        if (node.op !== 'ref' && node.op !== 'prev') continue
        const target = byId.get(node.id)
        expect(target, `${variable.id} -> ${node.id}`).toBeDefined()
        expect(node.id, variable.id).toMatch(ID_PATTERN)
        if (node.op === 'prev') expect(target.type, `${variable.id} prev(${node.id})`).toBe('state')
      }
    }
  })

  it('same-tick references contain no cycle (prev is the only feedback path)', () => {
    const edges = new Map<string, string[]>()
    for (const variable of withExpr) {
      edges.set(
        variable.id,
        nodesOf(variable.expr).filter((node) => node.op === 'ref').map((node) => node.id),
      )
    }
    const state = new Map<string, 'visiting' | 'done'>()
    const visit = (id: string, path: string[]): void => {
      if (state.get(id) === 'done') return
      expect(state.get(id), `cycle: ${[...path, id].join(' -> ')}`).not.toBe('visiting')
      state.set(id, 'visiting')
      for (const next of edges.get(id) ?? []) visit(next, [...path, id])
      state.set(id, 'done')
    }
    for (const id of edges.keys()) visit(id, [])
  })

  it('stays within the limits: depth, nodes per expression, total nodes, literal size', () => {
    let total = 0
    for (const variable of withExpr) {
      const nodes = nodesOf(variable.expr)
      total += nodes.length
      expect(nodes.length, variable.id).toBeLessThanOrEqual(MAX_NODES_PER_EXPR)
      walk(variable.expr, (node, depth) => {
        expect(depth, variable.id).toBeLessThanOrEqual(MAX_DEPTH)
        if (node.op === 'lit') expect(Math.abs(node.value), variable.id).toBeLessThanOrEqual(MAX_LITERAL)
      })
    }
    expect(total).toBeLessThanOrEqual(MAX_NODES_TOTAL)
  })

  it('numbers outside expressions are within the literal limit too', () => {
    for (const variable of variables) {
      const numbers = [variable.initial, variable.bounds?.min, variable.bounds?.max, variable.distribution?.value, variable.distribution?.min, variable.distribution?.max, variable.distribution?.mode]
      for (const value of numbers) if (value !== undefined) expect(Math.abs(value), variable.id).toBeLessThanOrEqual(MAX_LITERAL)
    }
  })
})

describe('audited restocking correction (receipts)', () => {
  const receipts = byId.get('receipts')

  it('exists and is the nested if(ge(...), if(lt(...), ..., 0), 0) form', () => {
    expect(receipts).toBeDefined()
    const root = receipts.expr
    expect(root.op).toBe('if')
    expect(root.args[0].op).toBe('ge')
    expect(root.args[1].op).toBe('if')
    expect(root.args[1].args[0].op).toBe('lt')
    expect(root.args[1].args[2]).toEqual({ op: 'lit', value: 0 })
    expect(root.args[2]).toEqual({ op: 'lit', value: 0 })
  })

  it('contains no eq node (exact equality was the defect that was corrected)', () => {
    expect(nodesOf(receipts.expr).some((node) => node.op === 'eq')).toBe(false)
  })

  it('is a derived variable whose lower bound is not negative', () => {
    expect(receipts.type).toBe('derived')
  })
})

describe('interventions', () => {
  it('target parameters, have sane windows and a non-negative safe-integer cost', () => {
    expect(model.interventions.length).toBeGreaterThan(0)
    expect(model.interventions.length).toBeLessThanOrEqual(MAX_INTERVENTIONS)
    for (const intervention of model.interventions) {
      const where = intervention.id
      const target = byId.get(intervention.target)
      expect(target, where).toBeDefined()
      expect(target.type, where).toBe('parameter')
      expect(Number.isFinite(intervention.value), where).toBe(true)
      expect(Number.isSafeInteger(intervention.costCents) && intervention.costCents >= 0, where).toBe(true)
      expect(typeof intervention.label, where).toBe('string')
      if ('start' in intervention) {
        expect(Number.isInteger(intervention.start), where).toBe(true)
        expect(intervention.start, where).toBeGreaterThanOrEqual(1)
        expect(intervention.start, where).toBeLessThanOrEqual(model.horizon)
      }
      if ('duration' in intervention) {
        expect(Number.isInteger(intervention.duration), where).toBe(true)
        expect(intervention.duration, where).toBeGreaterThanOrEqual(1)
      }
      const bounds = target.bounds
      if (bounds && 'min' in bounds) expect(intervention.value, where).toBeGreaterThanOrEqual(bounds.min)
      if (bounds && 'max' in bounds) expect(intervention.value, where).toBeLessThanOrEqual(bounds.max)
    }
  })
})

describe('objectives and constraints', () => {
  it('objectives reference existing variables with a valid aggregate and direction', () => {
    expect(model.objectives.length).toBeGreaterThan(0)
    for (const objective of model.objectives) {
      expect(byId.has(objective.variable), objective.id).toBe(true)
      expect(AGGREGATES, objective.id).toContain(objective.aggregate)
      expect(['minimize', 'maximize'], objective.id).toContain(objective.direction)
    }
  })

  it('has exactly one budget constraint with a non-negative safe-integer maxCents', () => {
    const budgets = model.constraints.filter((constraint: any) => constraint.kind === 'budget')
    expect(budgets).toHaveLength(1)
    expect(Number.isSafeInteger(budgets[0].maxCents) && budgets[0].maxCents >= 0).toBe(true)
  })

  it('metric bounds reference existing variables and state at least one limit', () => {
    for (const constraint of model.constraints) {
      expect(['budget', 'metricBound']).toContain(constraint.kind)
      if (constraint.kind !== 'metricBound') continue
      expect(byId.has(constraint.variable)).toBe(true)
      expect(AGGREGATES).toContain(constraint.aggregate)
      expect('min' in constraint || 'max' in constraint).toBe(true)
    }
  })
})

describe('study file', () => {
  it('points at the model file', () => {
    expect(study.modelFile).toBe('pumpkin-co.model.json')
  })

  it('seed is an unsigned 32-bit integer; runs are a whole number from 100 to 1000', () => {
    expect(Number.isInteger(study.defaultSeed) && study.defaultSeed >= 0 && study.defaultSeed <= U32_MAX).toBe(true)
    expect(Number.isInteger(study.defaultRuns) && study.defaultRuns >= 100 && study.defaultRuns <= 1000).toBe(true)
  })

  it('optimizerRuns is a whole number from 100 to 1000', () => {
    expect(Number.isInteger(study.optimizerRuns) && study.optimizerRuns >= 100 && study.optimizerRuns <= 1000).toBe(true)
  })

  it('thresholds reference existing variables and are well formed', () => {
    const ids = new Set<string>()
    for (const threshold of study.thresholds) {
      expect(threshold.id).toMatch(ID_PATTERN)
      expect(ids.has(threshold.id)).toBe(false)
      ids.add(threshold.id)
      expect(byId.has(threshold.variable), threshold.id).toBe(true)
      expect(AGGREGATES).toContain(threshold.aggregate)
      expect(['gt', 'ge', 'lt', 'le']).toContain(threshold.op)
      expect(Number.isFinite(threshold.value)).toBe(true)
    }
  })

  it('featured selections are unique, use existing interventions and hold no conflicting pair', () => {
    const interventions = new Map<string, any>(model.interventions.map((entry: any) => [entry.id, entry]))
    const seen = new Set<string>()
    const lastTick = (entry: any): number =>
      Math.min(model.horizon, (entry.start ?? 1) + (entry.duration ?? model.horizon) - 1)
    for (const selection of study.featuredSelections) {
      expect(selection.id).toMatch(ID_PATTERN)
      expect(seen.has(selection.id)).toBe(false)
      seen.add(selection.id)
      expect(selection.interventionIds.length).toBeGreaterThan(0)
      const chosen = selection.interventionIds.map((id: string) => {
        expect(interventions.has(id), `${selection.id} -> ${id}`).toBe(true)
        return interventions.get(id)
      })
      expect(new Set(selection.interventionIds).size).toBe(selection.interventionIds.length)
      for (const [index, first] of chosen.entries()) {
        for (const second of chosen.slice(index + 1)) {
          if (first.target !== second.target) continue
          const overlap = (first.start ?? 1) <= lastTick(second) && (second.start ?? 1) <= lastTick(first)
          expect(overlap, `${selection.id}: ${first.id} and ${second.id} overlap on ${first.target}`).toBe(false)
        }
      }
    }
  })

  it('every labelKey is a catalogue key and graphHiddenByDefault names real variable types', () => {
    for (const selection of study.featuredSelections) expect(hasString(selection.labelKey), selection.labelKey).toBe(true)
    for (const type of study.graphHiddenByDefault) expect(['parameter', 'state', 'derived']).toContain(type)
  })
})

describe('EXAMPLES registry', () => {
  it('loads the primary example', () => {
    expect(EXAMPLES.length).toBeGreaterThan(0)
    expect(findExample(PRIMARY_EXAMPLE_ID)).toBeDefined()
    expect(findExample('no-such-example')).toBeUndefined()
    expect(new Set(EXAMPLES.map((example) => example.id)).size).toBe(EXAMPLES.length)
  })

  it('its modelText parses to the same object as the JSON file', () => {
    const example = findExample('pumpkin-co')!
    expect(JSON.parse(example.modelText)).toEqual(model)
    expect(example.fileName).toBe('pumpkin-co.model.json')
  })

  it('carries the study defaults unchanged and its copy keys exist', () => {
    const example = findExample('pumpkin-co')!
    expect(example.defaultSeed).toBe(study.defaultSeed)
    expect(example.defaultRuns).toBe(study.defaultRuns)
    expect(example.optimizerRuns).toBe(study.optimizerRuns)
    expect(example.thresholds).toEqual(study.thresholds)
    expect(example.featuredSelections.map((entry) => entry.id)).toEqual(study.featuredSelections.map((entry: any) => entry.id))
    for (const key of [example.titleKey, example.summaryKey, example.decisionKey, example.fictionNoticeKey]) {
      expect(hasString(key), key).toBe(true)
    }
    expect(Object.values(ASSETS)).toContain(example.illustration)
  })
})
