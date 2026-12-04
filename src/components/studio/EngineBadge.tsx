/**
 * EngineBadge: shows whether the calculation engine is present in this build.
 *
 * What: a badge reading "Engine ready", "Engine partly ready" or "Engine not built yet", with a
 * tooltip and screen-reader text that explain it. When partial, it lists the missing capabilities.
 * Why: the studio never fakes a result, so the person using it must be able to see at a glance
 * why an analysis is unavailable. The badge reads the engine port; it decides nothing itself.
 */
import { ENGINE_CAPABILITIES, type EnginePort } from '../../app/engine/port.ts'
import { t } from '../../app/strings.ts'
import { Badge, VisuallyHidden } from '../ui/index.ts'
import './studio.css'

export interface EngineBadgeProps {
  readonly engine: EnginePort
}

const TONE = { available: 'mint', partial: 'amber', unavailable: 'neutral' } as const

/**
 * Render the engine status badge.
 * @param props the engine port
 * @returns the badge with an explanation for tooltips and assistive technology
 */
export function EngineBadge({ engine }: EngineBadgeProps) {
  const missing = ENGINE_CAPABILITIES.filter((capability) => !engine.capabilities[capability]).map((capability) =>
    t(`studio.cap.${capability}`),
  )
  const explanation = t(`studio.engine.title.${engine.status}`)
  const detail = engine.status === 'partial' ? ` ${t('studio.engine.missing', { list: missing.join(', ') })}` : ''
  return (
    <span className="studio-engine" title={`${explanation}${detail}`}>
      <Badge tone={TONE[engine.status]}>{t(`common.engine.${engine.status}`)}</Badge>
      <VisuallyHidden>{`${explanation}${detail}`}</VisuallyHidden>
    </span>
  )
}
