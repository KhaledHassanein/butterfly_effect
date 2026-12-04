/**
 * Field: a label, a control, optional hint and optional error message.
 * Why: every form control needs a programmatic label and its help text linked to it. The
 * hint and error elements get stable ids (`<htmlFor>-hint`, `<htmlFor>-error`) that the control
 * references through aria-describedby, see fieldDescribedBy() in fieldIds.ts.
 */
import type { ReactNode } from 'react'

export interface FieldProps {
  label: string
  hint?: string
  error?: string
  htmlFor: string
  children: ReactNode
}

/**
 * Render a labelled form field.
 * @param props label text, optional hint and error, the control id and the control itself
 * @returns the field wrapper
 */
export function Field({ label, hint, error, htmlFor, children }: FieldProps) {
  return (
    <div className="be-field">
      <label className="be-field__label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && (
        <p className="be-field__hint" id={`${htmlFor}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="be-field__error" id={`${htmlFor}-error`}>
          {error}
        </p>
      )}
    </div>
  )
}
