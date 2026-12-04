/**
 * VisuallyHidden: text that screen readers read but sighted users do not see.
 * Why: gives context (for example a status word next to a colour) without cluttering the layout.
 */
import type { ReactNode } from 'react'

/**
 * Render children hidden visually but exposed to assistive technology.
 * @param props the content
 * @returns a span with the visually-hidden class
 */
export function VisuallyHidden({ children }: { children: ReactNode }) {
  return <span className="be-visually-hidden">{children}</span>
}
