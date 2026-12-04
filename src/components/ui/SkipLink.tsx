/**
 * SkipLink: the first tab stop on every page, jumping over the navigation to the main region.
 * Why: keyboard and screen-reader users should not tab through the whole stage navigation
 * on every screen. Hidden until focused.
 */
import { t } from '../../app/strings.ts'

export interface SkipLinkProps {
  /** id of the main region; defaults to "main". */
  targetId?: string
}

/**
 * Render the skip link. Focus is moved explicitly to the target because some browsers
 * scroll to a fragment without moving keyboard focus.
 * @param props optional target id
 * @returns the anchor element
 */
export function SkipLink({ targetId = 'main' }: SkipLinkProps) {
  return (
    <a
      className="be-skip-link"
      href={`#${targetId}`}
      onClick={(event) => {
        const target = document.getElementById(targetId)
        if (target) {
          event.preventDefault()
          target.focus()
          target.scrollIntoView()
        }
      }}
    >
      {t('common.skipToMain')}
    </a>
  )
}
