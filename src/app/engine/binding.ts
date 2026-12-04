/**
 * Engine binding: finds the real calculation engine at build time.
 *
 * What: looks for `src/core/index.ts` and wraps whatever it exports in an
 * `EnginePort`.
 *
 * Why: the core is delivered by a separate milestone. While that file does not
 * exist, the glob below matches nothing and the studio runs with every
 * analysis honestly unavailable. When the core lands, the same build binds to
 * it with no code change here. There is deliberately no fallback, stub or
 * fixture engine in production code.
 */
import type { EngineApi } from './contract.ts'
import { CAPABILITY_REQUIREMENTS, createEnginePort, type EnginePort } from './port.ts'

/** Module path of the core's public entry, relative to this file. */
const CORE_MODULES = import.meta.glob<Record<string, unknown>>('../../core/index.ts', { eager: true })

/** Every engine function name any capability needs. */
const API_NAMES = [...new Set(Object.values(CAPABILITY_REQUIREMENTS).flat())]

/**
 * Pick the engine functions out of a module's exports.
 * @param exports the core module namespace, or undefined when the core is absent
 * @returns only the exports that are functions and belong to the contract
 */
export function pickEngineApi(exports: Record<string, unknown> | undefined): Partial<EngineApi> {
  const api: Record<string, unknown> = {}
  if (!exports) return api
  for (const name of API_NAMES) {
    if (typeof exports[name] === 'function') api[name] = exports[name]
  }
  return api as Partial<EngineApi>
}

/**
 * Discover the engine compiled into this build.
 * @returns a port bound to the real core, or one with every capability off
 */
export function discoverEngine(): EnginePort {
  const [coreExports] = Object.values(CORE_MODULES)
  return createEnginePort(pickEngineApi(coreExports))
}
