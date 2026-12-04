/**
 * Toggle: an on/off switch built on a real checkbox.
 * Why: a native checkbox gives keyboard (Space), screen-reader state and form behaviour for
 * free; the visual switch is only styling. Used for turning interventions on and off.
 */

export interface ToggleProps {
  id: string
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  description?: string
  disabled?: boolean
}

/**
 * Render a labelled switch with an optional description.
 * @param props id, state, change handler, label, optional description and disabled flag
 * @returns the toggle element
 */
export function Toggle({ id, checked, onChange, label, description, disabled }: ToggleProps) {
  const descriptionId = description ? `${id}-description` : undefined
  return (
    <div className="be-toggle">
      <span className="be-toggle__control">
        <input
          id={id}
          className="be-toggle__input"
          type="checkbox"
          checked={checked}
          disabled={disabled}
          aria-describedby={descriptionId}
          onChange={(event) => onChange(event.target.checked)}
        />
      </span>
      <label className="be-toggle__label" htmlFor={id}>
        {label}
        {description && (
          <span className="be-toggle__description" id={descriptionId}>
            {description}
          </span>
        )}
      </label>
    </div>
  )
}
