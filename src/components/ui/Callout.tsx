/**
 * Callout: a highlighted note, assumption, warning, error or success message.
 * Why: assumptions and errors must be unmissable, and tone is conveyed by icon and a
 * screen-reader label as well as colour. Errors default to role="alert" so they are announced.
 */
import {
  CircleCheck,
  Compass,
  Info,
  OctagonAlert,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { t } from '../../app/strings.ts'
import { VisuallyHidden } from './VisuallyHidden.tsx'

export interface CalloutProps {
  tone: 'info' | 'assumption' | 'warning' | 'error' | 'success'
  title?: string
  children: ReactNode
  role?: 'alert' | 'status' | 'note'
}

const ICONS: Record<CalloutProps['tone'], LucideIcon> = {
  info: Info,
  assumption: Compass,
  warning: TriangleAlert,
  error: OctagonAlert,
  success: CircleCheck,
}

/**
 * Render a callout.
 * @param props tone, optional title, content and an optional ARIA role (errors default to alert)
 * @returns the callout element
 */
export function Callout({ tone, title, children, role }: CalloutProps) {
  const Icon = ICONS[tone]
  return (
    <div className={`be-callout be-callout--${tone}`} role={role ?? (tone === 'error' ? 'alert' : undefined)}>
      <Icon className="be-callout__icon" size={20} aria-hidden="true" />
      <div>
        <VisuallyHidden>{t(`common.callout.${tone}`)}: </VisuallyHidden>
        {title && <h3 className="be-callout__title">{title}</h3>}
        <div className="be-callout__body">{children}</div>
      </div>
    </div>
  )
}
