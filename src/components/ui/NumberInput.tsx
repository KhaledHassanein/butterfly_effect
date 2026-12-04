/**
 * NumberInput: a numeric field that reports valid numbers only.
 * Why: while someone types ("-", "1.", empty) the text is not yet a number. A local draft keeps
 * what they typed, and onChange fires only with a finite number. The component never clamps:
 * min and max are hints for the browser, and the engine validates and reports the real rules.
 */
import { useState } from 'react'

export interface NumberInputProps {
  id: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  unit?: string
  disabled?: boolean
  /** Extras for use inside a Field: ids from fieldDescribedBy() and an invalid flag. */
  describedBy?: string
  invalid?: boolean
}

/**
 * Render a number input with an optional unit label.
 * @param props id, current value, change handler, native limits, unit and state flags
 * @returns the input (and unit text)
 */
export function NumberInput({
  id,
  value,
  onChange,
  min,
  max,
  step,
  unit,
  disabled,
  describedBy,
  invalid,
}: NumberInputProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const shown = draft !== null && Number(draft) === value ? draft : String(value)

  return (
    <div className="be-input-group">
      <input
        id={id}
        className="be-input"
        type="number"
        inputMode="decimal"
        value={shown}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        aria-describedby={describedBy}
        aria-invalid={invalid ? true : undefined}
        onChange={(event) => {
          const raw = event.target.value
          setDraft(raw)
          const parsed = Number(raw)
          if (raw.trim() !== '' && Number.isFinite(parsed)) onChange(parsed)
        }}
        onBlur={() => setDraft(null)}
      />
      {unit && <span className="be-input-group__unit">{unit}</span>}
    </div>
  )
}
