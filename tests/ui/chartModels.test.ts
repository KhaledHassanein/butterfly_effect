/**
 * Unit tests for the pure chart display helpers and the graph layout helpers.
 * Inputs are small hand-made objects (synthetic fixtures, not engine output); they check that
 * helpers format, filter, sort and reshape without changing any value.
 */
import { describe, expect, it } from 'vitest'
import type {
  CandidateRecord,
  DependencyGraph,
  MetricSummary,
  OptimizationResult,
} from '../../src/app/engine/contract.ts'
import {
  alignedSeries,
  breachTuple,
  candidateIndexOf,
  centsToCurrencyUnits,
  escapeHtml,
  feasiblePoints,
  formatNumber,
  formatShare,
  frontierPairs,
  intervalTuple,
} from '../../src/app/view/chartModels.ts'
import {
  assignLayers,
  hiddenCounts,
  layoutLayers,
  readsByNode,
  visibleGraph,
} from '../../src/components/graph/layout.ts'

describe('number formatting', () => {
  it('keeps at most 6 significant digits', () => {
    expect(formatNumber(0.30000000000000004, 'en-US')).toBe('0.3')
    expect(formatNumber(1234.56789, 'en-US')).toBe('1,234.57')
    expect(formatNumber(123456789, 'en-US')).toBe('123,457,000')
  })
  it('shows a dash for non-finite values', () => {
    expect(formatNumber(Number.NaN)).toBe('–')
    expect(formatShare(Number.POSITIVE_INFINITY)).toBe('–')
  })
  it('formats a share as a percentage', () => {
    expect(formatShare(0.125, 'en-US')).toBe('12.5%')
  })
  it('converts cents to currency units for display', () => {
    expect(centsToCurrencyUnits(12345)).toBe(123.45)
    expect(centsToCurrencyUnits(0)).toBe(0)
  })
  it('escapes HTML in labels', () => {
    expect(escapeHtml('<b>"A" & \'B\'</b>')).toBe('&lt;b&gt;&quot;A&quot; &amp; &#39;B&#39;&lt;/b&gt;')
  })
})

describe('series and row shaping', () => {
  it('aligns ticks and values and copies values unchanged', () => {
    const aligned = alignedSeries([1, 2, 3], [10, 20, 30])
    expect(aligned.labels).toEqual(['1', '2', '3'])
    expect(aligned.values).toEqual([10, 20, 30])
  })
  it('truncates to the shorter array', () => {
    expect(alignedSeries([1, 2, 3], [5, 6]).labels).toEqual(['1', '2'])
    expect(alignedSeries([1, 2], [5, 6, 7]).values).toEqual([5, 6])
  })
  it('lays a summary out as a tuple without altering fields', () => {
    const summary: MetricSummary = {
      metric: { variable: 'x', aggregate: 'final' },
      validRuns: 100,
      mean: 5,
      sd: 1,
      se: 0.1,
      min: 1,
      max: 9,
      quantiles: { p05: 2, p50: 5.5, p95: 8 },
    }
    expect(intervalTuple(3, summary)).toEqual([3, 1, 2, 5.5, 8, 9, 5])
  })
  it('lays a breach estimate out as a tuple', () => {
    const estimate = {
      thresholdId: 'th',
      breaches: 3,
      validRuns: 10,
      probability: 0.3,
      wilson95: { lower: 0.1, upper: 0.6 },
    }
    expect(breachTuple(1, estimate)).toEqual([1, 0.3, 0.1, 0.6])
  })
})

function candidate(index: number, costCents: number, status: CandidateRecord['status'], objective?: number): CandidateRecord {
  return {
    index,
    interventionIds: index === 0 ? [] : [`i${index}`],
    costCents,
    status,
    ...(objective === undefined ? {} : { objective }),
  }
}

function optimisation(): OptimizationResult {
  const candidates = [
    candidate(0, 0, 'feasible', 50),
    candidate(1, 20000, 'feasible', 40),
    { ...candidate(2, 90000, 'rejected'), reason: 'over_budget' as const },
    { ...candidate(3, 10000, 'feasible', 45), spread: { p05: 40, p50: 45, p95: 52 } },
  ]
  return {
    modelFingerprint: 'f',
    objectiveId: 'o',
    direction: 'minimize',
    budgetCents: 30000,
    mode: 'monteCarlo',
    candidates,
    ranking: [1, 3, 0],
    selected: candidates[1] ?? null,
    rejectedCounts: { over_budget: 1 },
    frontier: [
      { index: 1, costCents: 20000, objective: 40, equivalents: [] },
      { index: 0, costCents: 0, objective: 50, equivalents: [] },
      { index: 3, costCents: 10000, objective: 45, equivalents: [] },
    ],
    caps: {
      interventionCount: 3,
      candidateCount: 4,
      candidateCap: 100,
      evaluatedCount: 4,
      workUnits: 1,
      workCap: 10,
      workCapMeasured: true,
    },
  }
}

describe('optimisation shaping', () => {
  it('keeps only feasible candidates, cost in currency units, spread passed through', () => {
    const points = feasiblePoints(optimisation())
    expect(points.map((p) => p.index)).toEqual([0, 1, 3])
    expect(points[1]?.cost).toBe(200)
    expect(points[2]?.spread).toEqual({ low: 40, high: 52 })
    expect(points[0]?.spread).toBeUndefined()
  })
  it('sorts the engine frontier by cost for a step line', () => {
    expect(frontierPairs(optimisation())).toEqual([
      [0, 50],
      [100, 45],
      [200, 40],
    ])
  })
  it('reads a candidate index from a click payload safely', () => {
    expect(candidateIndexOf({ data: { candidateIndex: 4 } })).toBe(4)
    expect(candidateIndexOf({ data: [1, 2] })).toBeNull()
    expect(candidateIndexOf(null)).toBeNull()
    expect(candidateIndexOf({ data: { candidateIndex: 'x' } })).toBeNull()
  })
})

const graph: DependencyGraph = {
  nodes: [
    { id: 'demand', type: 'parameter', label: 'Demand', unit: 'u' },
    { id: 'capacity', type: 'parameter', label: 'Capacity', unit: 'u' },
    { id: 'load', type: 'derived', label: 'Load', unit: 'u' },
    { id: 'served', type: 'derived', label: 'Served', unit: 'u' },
    { id: 'backlog', type: 'state', label: 'Backlog', unit: 'u' },
  ],
  edges: [
    { from: 'demand', to: 'load', kind: 'current' },
    { from: 'load', to: 'served', kind: 'current' },
    { from: 'capacity', to: 'served', kind: 'current' },
    { from: 'load', to: 'backlog', kind: 'current' },
    { from: 'served', to: 'backlog', kind: 'current' },
    { from: 'backlog', to: 'load', kind: 'previous' },
  ],
}

describe('graph layering', () => {
  it('uses the longest path over same-tick edges and ignores previous edges', () => {
    const layers = assignLayers(graph.nodes, graph.edges)
    expect(Object.fromEntries(layers)).toEqual({ demand: 0, capacity: 0, load: 1, served: 2, backlog: 3 })
  })
  it('does not loop on an invalid same-tick cycle', () => {
    const nodes = graph.nodes.slice(2, 4)
    const layers = assignLayers(nodes, [
      { from: 'load', to: 'served', kind: 'current' },
      { from: 'served', to: 'load', kind: 'current' },
    ])
    expect(layers.size).toBe(2)
  })
  it('places columns left to right and centres each column', () => {
    const positions = layoutLayers(graph.nodes, graph.edges)
    expect(positions.get('demand')?.x).toBe(0)
    expect(positions.get('load')?.x).toBeGreaterThan(0)
    const a = positions.get('demand')
    const b = positions.get('capacity')
    expect((a?.y ?? 0) + (b?.y ?? 0)).toBe(0)
    expect(positions.get('load')?.y).toBe(0)
  })
})

describe('graph filtering and reads', () => {
  it('hides a type with its edges only', () => {
    const view = visibleGraph(graph, ['parameter'])
    expect(view.nodes.map((n) => n.id)).toEqual(['load', 'served', 'backlog'])
    expect(view.edges).toHaveLength(4)
    expect(graph.nodes).toHaveLength(5)
  })
  it('counts hidden nodes per type', () => {
    expect(hiddenCounts(graph, ['parameter', 'state'])).toEqual([
      { type: 'parameter', count: 2 },
      { type: 'state', count: 1 },
    ])
    expect(hiddenCounts(graph, [])).toEqual([])
  })
  it('lists what each variable reads, split by kind', () => {
    const reads = readsByNode(graph)
    expect(reads.get('load')).toEqual({ current: ['demand'], previous: ['backlog'] })
    expect(reads.get('served')).toEqual({ current: ['load', 'capacity'], previous: [] })
    expect(reads.get('demand')).toEqual({ current: [], previous: [] })
  })
})
