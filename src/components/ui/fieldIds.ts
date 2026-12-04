/**
 * Helper for linking a form control to its Field hint and error text.
 * Why: kept apart from Field.tsx so that file exports only a component (fast refresh).
 */

/**
 * Build the aria-describedby value for a control inside a Field.
 * Field renders its hint and error with the ids `<htmlFor>-hint` and `<htmlFor>-error`.
 * @param htmlFor the control's id
 * @param hint whether the Field shows a hint
 * @param error whether the Field shows an error
 * @returns a space-separated id list, or undefined when there is nothing to describe
 */
export function fieldDescribedBy(htmlFor: string, hint: boolean, error: boolean): string | undefined {
  const ids = [hint && `${htmlFor}-hint`, error && `${htmlFor}-error`].filter(Boolean)
  return ids.length > 0 ? ids.join(' ') : undefined
}
