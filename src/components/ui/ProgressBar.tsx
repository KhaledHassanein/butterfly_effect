/**
 * ProgressBar: shows how far a long task (Monte Carlo, search) has got.
 * Why: uses role="progressbar" with value attributes so assistive technology reads the
 * progress, and shows the count as text too, so it never relies on the bar's length alone.
 */
import { t } from '../../app/strings.ts'

export interface ProgressBarProps {
  value: number
  max: number
  label: string
}

/**
 * Render a progress bar. Out-of-range values are clamped for display only.
 * @param props completed amount, total amount and the accessible label
 * @returns the progress element
 */
export function ProgressBar({ value, max, label }: ProgressBarProps) {
  const safeMax = max > 0 ? max : 1
  const safeValue = Math.min(Math.max(value, 0), safeMax)
  const percent = (safeValue / safeMax) * 100
  return (
    <div className="be-progress">
      <div className="be-progress__head">
        <span>{label}</span>
        <span className="be-numeric">
          {t('common.progress', { completed: safeValue, total: safeMax })}
        </span>
      </div>
      <div
        className="be-progress__track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={safeValue}
      >
        <div className="be-progress__fill" style={{ inlineSize: `${percent}%` }} />
      </div>
    </div>
  )
}
