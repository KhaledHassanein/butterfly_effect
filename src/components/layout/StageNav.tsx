/**
 * StageNav: the six-stage navigation (left rail on desktop, bottom bar on mobile).
 * Why: every stage shows its themed name AND a plain-language subtitle at all times, so the
 * theme never hides what a stage does. The current stage uses aria-current="page". A locked
 * stage stays focusable (aria-disabled) and explains itself to screen readers instead of vanishing.
 */
import { BookOpen, Compass, Network, Sparkles, Split, Wand2, type LucideIcon } from 'lucide-react'
import { t } from '../../app/strings.ts'
import { VisuallyHidden } from '../ui/VisuallyHidden.tsx'

export type StageId = 'oracle' | 'web' | 'realities' | 'futures' | 'weaver' | 'method'

/**
 * Stages in the order they are shown and in the order of the typical journey.
 * Exported from this file by contract with the other screens, so the fast-refresh rule is waived.
 */
// oxlint-disable-next-line react/only-export-components
export const STAGE_ORDER: readonly StageId[] = [
  'oracle',
  'web',
  'realities',
  'futures',
  'weaver',
  'method',
]

export type StageStatus = 'ready' | 'locked' | 'attention'

export interface StageNavProps {
  active: StageId
  onChange: (stage: StageId) => void
  status?: Partial<Record<StageId, StageStatus>>
}

const ICONS: Record<StageId, LucideIcon> = {
  oracle: Compass,
  web: Network,
  realities: Split,
  futures: Sparkles,
  weaver: Wand2,
  method: BookOpen,
}

/**
 * Render the stage navigation.
 * @param props active stage, change handler and an optional per-stage status
 * @returns the nav landmark with one button per stage
 */
export function StageNav({ active, onChange, status = {} }: StageNavProps) {
  return (
    <nav className="be-stagenav" aria-label={t('common.nav.stages')}>
      <ul className="be-stagenav__list">
        {STAGE_ORDER.map((id) => {
          const stageStatus = status[id]
          const locked = stageStatus === 'locked'
          const Icon = ICONS[id]
          return (
            <li key={id} className="be-stagenav__item">
              <button
                type="button"
                className="be-stagenav__button"
                aria-current={id === active ? 'page' : undefined}
                aria-disabled={locked ? true : undefined}
                onClick={() => {
                  if (!locked) onChange(id)
                }}
              >
                <Icon className="be-stagenav__icon" size={20} aria-hidden="true" />
                <span className="be-stagenav__name">
                  {t(`stage.${id}.name`)}
                  {stageStatus === 'attention' && (
                    <span className="be-stagenav__status" aria-hidden="true" />
                  )}
                  {stageStatus && stageStatus !== 'ready' && (
                    <VisuallyHidden> ({t(`common.stage.status.${stageStatus}`)})</VisuallyHidden>
                  )}
                </span>
                <span className="be-stagenav__subtitle">{t(`stage.${id}.subtitle`)}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
