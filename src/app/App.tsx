/**
 * Root component: creates the engine port and the store once, then shows the landing page or the studio.
 *
 * What: wires `StudioProvider`, hash routing, session restore and the two top-level screens.
 * Why: this is the only place the engine is discovered and the browser store is opened. Views
 * below never reach for either; they use `useStudio()`. While the calculation engine is absent
 * the port reports every capability as off and each analysis says so.
 */
import { useEffect, useRef, useState } from 'react'
import { EngineBadge } from '../components/studio/EngineBadge.tsx'
import { Studio } from '../components/studio/Studio.tsx'
import { Landing } from '../components/landing/Landing.tsx'
import { PRIMARY_EXAMPLE_ID } from '../examples/index.ts'
import { discoverEngine } from './engine/binding.ts'
import { useHashRouting } from './routing.ts'
import { useSessionRestore } from './sessionRestore.ts'
import { defaultStore, type KeyValueStore } from './state/persistence.ts'
import { StudioProvider } from './state/StudioProvider.tsx'
import { useStudio } from './state/studioContext.ts'

/** Landing or studio, depending on state. Must sit inside `StudioProvider`. */
function Screens({ store }: { readonly store: KeyValueStore }) {
  const { state, engine, actions } = useStudio()
  useHashRouting()
  useSessionRestore(store)

  // The one-click path: load the example, then open the stage that shows the outcome.
  // The engine's verdict is only known after the state updates, so the choice waits for it.
  const openingExample = useRef(false)
  useEffect(() => {
    if (!openingExample.current || !state.document) return
    openingExample.current = false
    actions.openStage(state.validation.status === 'valid' ? 'web' : 'oracle')
  }, [actions, state.document, state.validation.status])

  if (state.view === 'landing') {
    return (
      <Landing
        engineBadge={<EngineBadge engine={engine} />}
        onOpenExample={() => {
          openingExample.current = true
          actions.loadExample(PRIMARY_EXAMPLE_ID)
        }}
        onImport={() => actions.openStage('oracle')}
      />
    )
  }
  return <Studio />
}

/** Application root. */
export function App() {
  const [engine] = useState(discoverEngine)
  const [store] = useState(defaultStore)
  return (
    <StudioProvider engine={engine} store={store}>
      <Screens store={store} />
    </StudioProvider>
  )
}
