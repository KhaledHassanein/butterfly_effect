/**
 * Tabs and TabPanel: an accessible tab list (WAI-ARIA tabs pattern).
 * Why: roving tabindex means one Tab press enters the list and arrow keys move within it;
 * Home and End jump to the ends. Selection follows focus, which suits these light-weight panels.
 */
import { useRef, type KeyboardEvent, type ReactNode } from 'react'

export interface TabsProps {
  tabs: readonly { id: string; label: string }[]
  activeId: string
  onChange: (id: string) => void
  ariaLabel: string
}

/** DOM id of a tab button, shared with TabPanel so the two stay linked. */
const tabDomId = (id: string) => `be-tab-${id}`
/** DOM id of a tab panel. */
const panelDomId = (id: string) => `be-tabpanel-${id}`

/**
 * Render the tab list.
 * @param props tabs, active tab id, change handler and the accessible name of the list
 * @returns the tablist element
 */
export function Tabs({ tabs, activeId, onChange, ariaLabel }: TabsProps) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({})

  const move = (index: number) => {
    const target = tabs[(index + tabs.length) % tabs.length]
    if (!target) return
    onChange(target.id)
    refs.current[target.id]?.focus()
  }

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl'
    const next = rtl ? 'ArrowLeft' : 'ArrowRight'
    const prev = rtl ? 'ArrowRight' : 'ArrowLeft'
    if (event.key === next) move(index + 1)
    else if (event.key === prev) move(index - 1)
    else if (event.key === 'Home') move(0)
    else if (event.key === 'End') move(tabs.length - 1)
    else return
    event.preventDefault()
  }

  return (
    <div className="be-tabs" role="tablist" aria-label={ariaLabel}>
      {tabs.map((tab, index) => {
        const selected = tab.id === activeId
        return (
          <button
            key={tab.id}
            ref={(el) => {
              refs.current[tab.id] = el
            }}
            type="button"
            role="tab"
            id={tabDomId(tab.id)}
            className="be-tabs__tab"
            aria-selected={selected}
            aria-controls={panelDomId(tab.id)}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            {tab.label}
          </button>
        )
      })}
    </div>
  )
}

export interface TabPanelProps {
  id: string
  activeId: string
  children: ReactNode
}

/**
 * Render the content of one tab; hidden unless it is the active tab.
 * @param props tab id, the currently active id and the content
 * @returns the tabpanel element
 */
export function TabPanel({ id, activeId, children }: TabPanelProps) {
  return (
    <div
      role="tabpanel"
      id={panelDomId(id)}
      className="be-tab-panel"
      aria-labelledby={tabDomId(id)}
      hidden={id !== activeId}
    >
      {id === activeId ? children : null}
    </div>
  )
}
