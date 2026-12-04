/**
 * Badge: a small pill for a status or category.
 * Why: tone follows the palette meaning (violet model, amber decision, mint improvement,
 * rose failure). Text always says what it means, so colour is never the only signal.
 */
import type { ReactNode } from 'react'

export interface BadgeProps {
  tone: 'neutral' | 'violet' | 'amber' | 'mint' | 'rose'
  children: ReactNode
}

/**
 * Render a badge.
 * @param props tone and content
 * @returns the badge element
 */
export function Badge({ tone, children }: BadgeProps) {
  return <span className={`be-badge be-badge--${tone}`}>{children}</span>
}
