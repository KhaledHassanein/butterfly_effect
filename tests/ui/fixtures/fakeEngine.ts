/**
 * TEST DOUBLE: a scripted engine port and hand-written results.
 *
 * What: `FAKE_ENGINE` is an `EngineApi` whose every function returns a value written by hand
 * in this file; `HAND_*` are those values. It is NOT a simulator: no expression is evaluated,
 * no statistic is computed. The numbers are chosen to be easy to spot in rendered text
 * (for example 7777.77) and mean nothing.
 * Why: the view tests need to prove that a number shown on screen is the number the engine
 * returned, unchanged, and that a missing engine shows no number at all. This file lives in
 * `tests/` and must never be imported from `src/`.
 */
import type {
  ComparisonResult,
  EngineApi,
  MonteCarloResult,
  OptimizationResult,
  Result,
  SimulationResult,
  StudySession,
} from '../../../src/app/engine/contract.ts'
import { createEnginePort } from '../../../src/app/engine/port.ts'
import { TINY_MODEL, fakeValidated } from './tinyModel.ts'

export const HAND_FINGERPRINT = 'sha256:feedfacecafebeef0123456789abcdef'

const TICKS = [1, 2, 3, 4, 5]

function simulation(selection: string[], scale: number): SimulationResult {
  return {
    modelFingerprint: HAND_FINGERPRINT,
    scenario: { selection, parameterValues: {} },
    ticks: TICKS,
    initial: { stock: 100 },
    series: {
      demand: TICKS.map(() => 10 * scale),
      stock: [90, 80, 70, 60, 50].map((value) => value * scale),
      sold: [10, 10, 10, 10, 10].map((value) => value * scale),
    },
    diagnostics: [],
    boundsViolated: false,
  totalBoundViolations: 0,
  }
}

/** A comparison with distinctive objective values: 7777.77 -> 9999.99, difference 2222.22. */
export const HAND_COMPARISON: ComparisonResult = {
  modelFingerprint: HAND_FINGERPRINT,
  baseline: simulation([], 1),
  scenario: simulation(['iv_a'], 2),
  delta: { demand: [10, 10, 10, 10, 10], stock: [-1, -2, -3, -4, -5], sold: [10, 10, 10, 10, 10] },
  objectives: [
    { objectiveId: 'obj_sold', baseline: 7777.77, scenario: 9999.99, difference: 2222.22 },
    { objectiveId: 'obj_stock', baseline: 4321.5, scenario: 1234.5, difference: -3087 },
  ],
}

const summary = (variable: string, aggregate: 'sum' | 'final', mean: number) => ({
  metric: { variable, aggregate },
  validRuns: 497,
  mean,
  sd: 12.5,
  se: 0.56,
  min: mean - 100,
  max: mean + 100,
  quantiles: { p05: mean - 50, p50: mean, p95: mean + 50 },
})

/** A Monte Carlo result: baseline mean 31415.9, 497 valid runs of 500. */
export const HAND_MONTE_CARLO: MonteCarloResult = {
  modelFingerprint: HAND_FINGERPRINT,
  rngVersion: 'fmix32-chain-v1',
  seed: 12345,
  runs: 500,
  scenarios: [
    {
      scenarioId: 'baseline',
      selection: [],
      requestedRuns: 500,
      validRuns: 497,
      failedRuns: { total: 3, byCode: { E_DIV_ZERO: 3 }, firstFailures: [{ run: 7, code: 'E_DIV_ZERO' }] },
      flaggedRuns: { total: 0, runs: [] },
      metrics: [summary('sold', 'sum', 31415.9), summary('stock', 'final', 2718.28)],
      breaches: [
        { thresholdId: 'low_stock', breaches: 123, validRuns: 497, probability: 0.2474, wilson95: { lower: 0.21, upper: 0.29 } },
      ],
    },
  ],
}

/** An optimisation result whose winner costs 98765 cents (987.65) and scores 8642.97. */
export const HAND_OPTIMIZATION: OptimizationResult = {
  modelFingerprint: HAND_FINGERPRINT,
  objectiveId: 'obj_sold',
  direction: 'maximize',
  budgetCents: 150000,
  mode: 'deterministic',
  candidates: [
    { index: 0, interventionIds: [], costCents: 0, status: 'feasible', objective: 1000.5 },
    { index: 1, interventionIds: ['iv_a'], costCents: 98765, status: 'feasible', objective: 8642.97 },
    { index: 2, interventionIds: ['iv_c'], costCents: 250000, status: 'rejected', reason: 'over_budget' },
  ],
  ranking: [1, 0],
  selected: { index: 1, interventionIds: ['iv_a'], costCents: 98765, status: 'feasible', objective: 8642.97 },
  rejectedCounts: { over_budget: 1 },
  frontier: [
    { index: 0, costCents: 0, objective: 1000.5, equivalents: [] },
    { index: 1, costCents: 98765, objective: 8642.97, equivalents: [] },
  ],
  caps: {
    interventionCount: 3,
    candidateCount: 8,
    candidateCap: 4096,
    evaluatedCount: 2,
    workUnits: 100,
    workCap: 50_000_000,
    workCapMeasured: false,
  },
}

/** A scripted session that finishes at once with a fixed result. */
function finished<T>(value: T): Result<StudySession<T>> {
  return {
    ok: true,
    value: {
      total: 1,
      advance: () => ({ completed: 1, total: 1, done: true }),
      cancel: () => undefined,
      result: () => ({ ok: true, value }),
    },
  }
}

/** The scripted engine: every call returns a hand-written value. */
export const FAKE_ENGINE: EngineApi = {
  parseModel: () => ({ ok: true, value: fakeValidated(TINY_MODEL, HAND_FINGERPRINT) }),
  validateModel: () => ({ ok: true, value: fakeValidated(TINY_MODEL, HAND_FINGERPRINT) }),
  checkSelection: (_model, selection) => ({ ok: true, value: [...selection] }),
  simulate: () => ({ ok: true, value: simulation([], 1) }),
  computeMetric: () => 42,
  compareScenarios: () => ({ ok: true, value: HAND_COMPARISON }),
  nominalParameterValues: () => ({ demand: 10 }),
  deriveGraph: () => ({ nodes: [], edges: [] }),
  createMonteCarloStudy: () => finished(HAND_MONTE_CARLO),
  createOptimization: () => finished(HAND_OPTIMIZATION),
}

export const FAKE_PORT = createEnginePort(FAKE_ENGINE)
