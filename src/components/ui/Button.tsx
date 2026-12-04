/**
 * Button: the standard text button with four variants.
 * Why: one place decides focus ring, size, disabled look and touch target, so every action
 * in the studio behaves the same. Defaults to type="button" so it never submits a form by accident.
 */
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cx } from './cx.ts'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  /** 'lg' is an addition used by the landing page call to action. */
  size?: 'sm' | 'md' | 'lg'
  icon?: ReactNode
}

/**
 * Render a button, with an optional leading icon (decorative; the text carries the meaning).
 * @param props variant, size, icon and any native button attributes
 * @returns the button element
 */
export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  className,
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx('be-button', `be-button--${variant}`, size !== 'md' && `be-button--${size}`, className)}
      {...rest}
    >
      {icon && <span aria-hidden="true">{icon}</span>}
      {children}
    </button>
  )
}
