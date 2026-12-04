/**
 * Engine port: the single doorway between the studio and the calculation engine.
 *
 * What: `EnginePort` bundles whichever engine functions exist with a
 * capability map saying which analyses can run.
 *
 * Why: the engine is built separately and may arrive in stages. The UI asks the
 * port "can you do X?" and shows an honest unavailable state when the answer is
 * no. Nothing in the UI computes a result when a capability is missing.
 */
import type { EngineApi } from './contract.ts'

/** The analyses the studio can offer, each backed by specific engine functions. */
export type EngineCapability =
  | 'validate'
  | 'selection'
  | 'simulate'
  | 'compare'
  | 'graph'
  | 'monteCarlo'
  | 'optimize'

/**
 * Engine functions each capability needs. A capability is available only when
 * every function listed for it is present.
 */
export const CAPABILITY_REQUIREMENTS: Readonly<Record<EngineCapability, readonly (keyof EngineApi)[]>> = {
  validate: ['parseModel', 'validateModel'],
  selection: ['checkSelection'],
  simulate: ['simulate', 'computeMetric', 'nominalParameterValues'],
  compare: ['compareScenarios'],
  graph: ['deriveGraph'],
  monteCarlo: ['createMonteCarloStudy'],
  optimize: ['createOptimization'],
}

export const ENGINE_CAPABILITIES = Object.keys(CAPABILITY_REQUIREMENTS) as readonly EngineCapability[]

/** Overall engine state shown in the header badge. */
export type EngineStatus = 'available' | 'partial' | 'unavailable'

export interface EnginePort {
  /** Engine functions that exist. Always check `capabilities` before calling one. */
  readonly api: Readonly<Partial<EngineApi>>
  readonly capabilities: Readonly<Record<EngineCapability, boolean>>
  readonly status: EngineStatus
}

/**
 * Build a port from whatever engine functions were found.
 * @param api the functions present (possibly none)
 * @returns a frozen port whose capability map reflects exactly what can be called
 */
export function createEnginePort(api: Partial<EngineApi>): EnginePort {
  const capabilities = {} as Record<EngineCapability, boolean>
  for (const capability of ENGINE_CAPABILITIES) {
    capabilities[capability] = CAPABILITY_REQUIREMENTS[capability].every(
      (name) => typeof api[name] === 'function',
    )
  }
  const availableCount = ENGINE_CAPABILITIES.filter((capability) => capabilities[capability]).length
  const status: EngineStatus =
    availableCount === 0 ? 'unavailable' : availableCount === ENGINE_CAPABILITIES.length ? 'available' : 'partial'
  return Object.freeze({ api: Object.freeze({ ...api }), capabilities: Object.freeze(capabilities), status })
}

/** The port used when no engine is present: every capability is off. */
export const UNAVAILABLE_ENGINE: EnginePort = createEnginePort({})

/**
 * Get the engine functions for a capability, or null when it is unavailable.
 * Callers use the null to render an unavailable state; they never substitute a result.
 * @param port the current engine port
 * @param capability the analysis wanted
 * @returns the full API (safe to call the functions that capability lists) or null
 */
export function engineFor(port: EnginePort, capability: EngineCapability): EngineApi | null {
  return port.capabilities[capability] ? (port.api as EngineApi) : null
}
