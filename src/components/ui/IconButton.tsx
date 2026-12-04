/**
 * IconButton: a square button that shows only an icon.
 * Why: an icon alone has no accessible name, so the label is required and becomes both the
 * aria-label (screen readers) and the title (mouse tooltip).
 */
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cx } from './cx.ts'

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  label: string
  icon: ReactNode
}

/**
 * Render an icon-only button.
 * @param props label (required), icon and any native button attributes
 * @returns the button element
 */
export function IconButton({ label, icon, className, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      className={cx('be-icon-button', className)}
      aria-label={label}
      title={label}
      {...rest}
    >
      <span aria-hidden="true">{icon}</span>
    </button>
  )
}
