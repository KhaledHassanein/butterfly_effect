/**
 * EmptyState: shown when a panel has nothing to display yet (no model, no run).
 * Why: tells the user what to do next. The optional artwork is decorative: empty alt text,
 * hidden from assistive technology, and never presented as analysis output.
 */
import type { ReactNode } from 'react'
import { assetUrl, type AssetPath } from '../../app/assetManifest.ts'

export interface EmptyStateProps {
  title: string
  body: string
  action?: ReactNode
  decorativeAsset?: AssetPath
}

/**
 * Render an empty state with an optional action and decorative image.
 * @param props title, explanatory body, optional action element and optional manifest asset
 * @returns the state element
 */
export function EmptyState({ title, body, action, decorativeAsset }: EmptyStateProps) {
  return (
    <div className="be-state">
      {decorativeAsset && (
        <img className="be-state__art" src={assetUrl(decorativeAsset)} alt="" aria-hidden="true" />
      )}
      <h3 className="be-state__title">{title}</h3>
      <p className="be-state__body">{body}</p>
      {action}
    </div>
  )
}
