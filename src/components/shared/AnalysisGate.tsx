/**
 * AnalysisGate: decides which of the five panel states to show, and renders the result when ready.
 *
 * What: unavailable (engine capability missing), empty (no model, or nothing run yet),
 * running, error, and ready. A ready or failed result whose inputs no longer match the
 * screen gets a StaleNotice above it.
 * Why: the three workspaces must behave identically in every state, and a result must
 * never be shown as current when different inputs produced it. The gate only looks at the
 * slot; it never computes anything.
 */
import type { ReactNode } from 'react'
import { t } from '../../app/strings.ts'
import type { CoreError } from '../../app/engine/contract.ts'
import type { AnalysisSlot } from '../../app/state/studioState.ts'
import { EmptyState, UnavailableState } from '../ui/index.ts'
import { ErrorNotice } from './ErrorNotice.tsx'
import { StaleNotice } from './StaleNotice.tsx'
import './shared.css'

export interface AnalysisGateProps<T> {
  readonly capability: boolean
  readonly hasModel: boolean
  /** The engine's verdict when the document failed validation; shown instead of the empty state. */
  readonly invalidError?: CoreError | null
  readonly slot: AnalysisSlot<T>
  readonly stale: boolean
  readonly unavailableTitle: string
  readonly emptyTitle: string
  readonly emptyBody: string
  readonly errorTitle: string
  /** Shown while the slot runs (progress and Cancel live in the settings panel). */
  readonly runningText?: string
  readonly onRerun?: () => void
  readonly rerunLabel?: string
  readonly rerunDisabled?: boolean
  readonly children: (result: T) => ReactNode
}

/**
 * Render the right state for an analysis slot.
 * @param props the capability flag, model presence, slot, staleness and the copy for each state
 * @returns the state element, or `children(result)` (under a stale notice if needed) when ready
 */
export function AnalysisGate<T>({
  capability,
  hasModel,
  invalidError,
  slot,
  stale,
  unavailableTitle,
  emptyTitle,
  emptyBody,
  errorTitle,
  runningText,
  onRerun,
  rerunLabel,
  rerunDisabled,
  children,
}: AnalysisGateProps<T>) {
  if (!capability) {
    return (
      <UnavailableState
        title={unavailableTitle}
        reason={t('shared.unavailable.reason')}
        detail={t('common.unavailable.noNumbers')}
      />
    )
  }
  if (!hasModel && invalidError) return <ErrorNotice error={invalidError} />
  if (!hasModel) {
    return <EmptyState title={t('shared.empty.noModelTitle')} body={t('shared.empty.noModelBody')} />
  }
  const staleNotice = stale ? (
    <StaleNotice
      {...(onRerun === undefined ? {} : { onRerun })}
      {...(rerunLabel === undefined ? {} : { rerunLabel })}
      {...(rerunDisabled === undefined ? {} : { disabled: rerunDisabled })}
    />
  ) : null
  switch (slot.status) {
    case 'idle':
      return <EmptyState title={emptyTitle} body={emptyBody} />
    case 'running':
      return (
        <p className="be-prose" role="status">
          {runningText ?? t('common.running')}
        </p>
      )
    case 'error':
      return (
        <div className="be-stack">
          {staleNotice}
          <ErrorNotice error={slot.error} title={errorTitle} />
        </div>
      )
    case 'ready':
      return (
        <div className="be-stack">
          {staleNotice}
          {children(slot.result)}
        </div>
      )
  }
}
