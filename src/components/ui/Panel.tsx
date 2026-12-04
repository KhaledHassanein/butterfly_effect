/**
 * Panel: the basic framed surface of the studio (a titled card).
 * Why: every analytical area sits in the same container, so elevation, spacing and the
 * heading/landmark pattern are consistent and accessible.
 */
import { useId, type ReactNode } from 'react'
import { cx } from './cx.ts'

export interface PanelProps {
  title?: string
  subtitle?: string
  actions?: ReactNode
  tone?: 'default' | 'raised' | 'sunken'
  as?: 'section' | 'div' | 'aside'
  /** id of an external heading that labels this panel; overrides the built-in title id. */
  labelledBy?: string
  children: ReactNode
  className?: string
}

/**
 * Render a framed panel. When it has a title, the panel is labelled by that title, so
 * `section` and `aside` become named landmarks for screen readers.
 * @param props title, subtitle, actions, surface tone, element, labelling and content
 * @returns the panel element
 */
export function Panel({
  title,
  subtitle,
  actions,
  tone = 'default',
  as: Tag = 'section',
  labelledBy,
  children,
  className,
}: PanelProps) {
  const titleId = useId()
  const labelId = labelledBy ?? (title ? titleId : undefined)
  const hasHead = Boolean(title || subtitle || actions)
  return (
    <Tag
      className={cx('be-panel', tone !== 'default' && `be-panel--${tone}`, className)}
      aria-labelledby={Tag === 'div' ? undefined : labelId}
    >
      {hasHead && (
        <div className="be-panel__head">
          <div>
            {title && (
              <h2 className="be-panel__title" id={titleId}>
                {title}
              </h2>
            )}
            {subtitle && <p className="be-panel__subtitle">{subtitle}</p>}
          </div>
          {actions && <div className="be-panel__actions">{actions}</div>}
        </div>
      )}
      {children}
    </Tag>
  )
}
