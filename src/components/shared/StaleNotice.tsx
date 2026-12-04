/**
 * StaleNotice: warns that a shown result belongs to different inputs than the ones on screen.
 *
 * Why: a result must never be presented as current when the model, selection or settings
 * have changed since it was produced. Shown above the result, never instead of it.
 */
import { t } from '../../app/strings.ts'
import { Button, Callout } from '../ui/index.ts'
import './shared.css'

export interface StaleNoticeProps {
  readonly onRerun?: () => void
  readonly rerunLabel?: string
  readonly disabled?: boolean
}

/**
 * Render the out-of-date notice.
 * @param props optional re-run handler and its button label
 * @returns a warning callout, with a run button when a handler is given
 */
export function StaleNotice({ onRerun, rerunLabel, disabled }: StaleNoticeProps) {
  return (
    <Callout tone="warning" title={t('shared.stale.title')} role="status">
      <p>{t('shared.stale.body')}</p>
      {onRerun && (
        <div className="be-notice__action">
          <Button variant="secondary" size="sm" onClick={onRerun} disabled={disabled}>
            {rerunLabel ?? t('shared.stale.rerun')}
          </Button>
        </div>
      )}
    </Callout>
  )
}
