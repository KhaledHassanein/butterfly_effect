/**
 * Hash routing: keeps the address bar and the studio state in step.
 *
 * What: `#/` is the landing page and `#/studio/<stageId>` is a stage. `parseHash` and `hashFor`
 * are pure; `useHashRouting` connects them to the studio actions in both directions.
 * Why: a hash router needs no server configuration, so the static site can be hosted anywhere,
 * and the browser's back button and a pasted link both work. The hash only names a screen; it
 * never carries a model or a result.
 */
import { useEffect, useRef } from 'react'
import { isStageId, type StageId } from './stages.ts'
import { useStudio } from './state/studioContext.ts'

export type Route = { readonly view: 'landing' } | { readonly view: 'studio'; readonly stage: StageId }

const STUDIO_PREFIX = '#/studio/'
export const LANDING_HASH = '#/'

/**
 * Read a location hash.
 * @param hash for example "#/studio/web" (anything else is treated as the landing page)
 * @returns the route; unknown or malformed hashes fall back to the landing page
 */
export function parseHash(hash: string): Route {
  if (hash.startsWith(STUDIO_PREFIX)) {
    const stage = hash.slice(STUDIO_PREFIX.length).replace(/\/+$/, '')
    if (isStageId(stage)) return { view: 'studio', stage }
  }
  return { view: 'landing' }
}

/**
 * Build the hash for a screen.
 * @param view which top-level screen is showing
 * @param stage the current stage (used only in the studio)
 * @returns the hash string
 */
export function hashFor(view: 'landing' | 'studio', stage: StageId): string {
  return view === 'landing' ? LANDING_HASH : `${STUDIO_PREFIX}${stage}`
}

/**
 * Synchronise the hash and the studio state. Call once, inside `StudioProvider`.
 * Hash to state runs on load and on every `hashchange`; state to hash runs when the view
 * or stage changes. A ref remembers the last pair seen, so React StrictMode's second effect
 * run does not rewrite the address bar before the first hash has been applied.
 */
export function useHashRouting(): void {
  const { state, actions } = useStudio()
  const lastSeen = useRef(`${state.view}|${state.stage}`)

  useEffect(() => {
    const apply = () => {
      const route = parseHash(window.location.hash)
      if (route.view === 'landing') actions.goHome()
      else actions.openStage(route.stage)
    }
    apply()
    window.addEventListener('hashchange', apply)
    return () => window.removeEventListener('hashchange', apply)
  }, [actions])

  useEffect(() => {
    const key = `${state.view}|${state.stage}`
    if (key === lastSeen.current) return
    lastSeen.current = key
    const wanted = hashFor(state.view, state.stage)
    if (window.location.hash !== wanted) window.location.hash = wanted
  }, [state.view, state.stage])
}
