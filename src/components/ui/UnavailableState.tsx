/**
 * UnavailableState: the honest "this analysis is not available" state.
 * Why: while the calculation engine is absent, a panel must say so calmly instead of showing
 * placeholder numbers or fake charts. It is deliberately neutral (violet, solid border, no alert
 * role) so it is never mistaken for an error: nothing has gone wrong, it simply has not been built.
 */
import { Telescope } from 'lucide-react'
import type { ReactNode } from 'react'

export interface UnavailableStateProps {
  title: string
  reason: string
  detail?: string
  icon?: ReactNode
}

/**
 * Render the unavailable state. It contains no numbers and no chart, by design.
 * @param props title, the reason it is unavailable, optional extra detail and an optional icon
 * @returns the state element (a polite status region)
 */
export function UnavailableState({ title, reason, detail, icon }: UnavailableStateProps) {
  return (
    <div className="be-state be-state--unavailable" role="status">
      <span className="be-state__icon" aria-hidden="true">
        {icon ?? <Telescope size={32} />}
      </span>
      <h3 className="be-state__title">{title}</h3>
      <p className="be-state__reason">{reason}</p>
      {detail && <p className="be-state__detail">{detail}</p>}
    </div>
  )
}
