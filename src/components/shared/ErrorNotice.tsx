/**
 * ErrorNotice: shows an engine failure to the user.
 *
 * What: a rose error callout with the catalogue message for the error code, the code itself
 * in monospace, and the engine's structured `details` as a small key/value list.
 * Why: the engine returns codes and data, never prose. This is the one place that turns
 * them into words, so every workspace reports a failure the same way.
 */
import type { CoreError } from '../../app/engine/contract.ts'
import { t, tDynamic } from '../../app/strings.ts'
import { Callout } from '../ui/index.ts'
import { stringifyDetail } from './errorText.ts'
import './shared.css'

export interface ErrorNoticeProps {
  readonly error: CoreError
  readonly title?: string
}

/**
 * Render an engine error.
 * @param props the error and an optional heading (defaults to a generic one)
 * @returns an alert callout; the message falls back to a generic one for an unknown code
 */
export function ErrorNotice({ error, title }: ErrorNoticeProps) {
  const entries = Object.entries(error.details)
  return (
    <Callout tone="error" title={title ?? t('shared.error.title')}>
      <p>{tDynamic(`error.${error.code}`, 'error.unknown')}</p>
      <p className="be-notice__code">
        <span className="be-notice__code-label">{t('shared.error.codeLabel')}</span>{' '}
        <code>{error.code}</code>
      </p>
      {entries.length > 0 && (
        <dl className="be-notice__details" aria-label={t('shared.error.details')}>
          {entries.map(([key, value]) => (
            <div className="be-notice__detail" key={key}>
              <dt>{key}</dt>
              <dd>{stringifyDetail(value)}</dd>
            </div>
          ))}
        </dl>
      )}
    </Callout>
  )
}
