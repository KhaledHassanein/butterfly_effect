/**
 * RunControls: the Run button, and while running the progress bar and an always-reachable Cancel.
 *
 * Why: the three workspaces start and stop long computations the same way. Cancel stays
 * visible and enabled for the whole run, and a disabled Run always says why.
 */
import type { SessionProgress } from '../../app/engine/contract.ts'
import { t } from '../../app/strings.ts'
import { Button, ProgressBar } from '../ui/index.ts'
import './shared.css'

export interface RunControlsProps {
  readonly status: 'idle' | 'running'
  readonly progress: SessionProgress | null
  readonly onRun: () => void
  readonly onCancel: () => void
  readonly runLabel: string
  /** Label of the progress bar while running. */
  readonly progressLabel?: string
  readonly disabled?: boolean
  readonly disabledReason?: string
}

/**
 * Render the run controls.
 * @param props status, engine progress (null until the first report), handlers and labels
 * @returns the button row, or the progress bar with Cancel while running
 */
export function RunControls({
  status,
  progress,
  onRun,
  onCancel,
  runLabel,
  progressLabel,
  disabled,
  disabledReason,
}: RunControlsProps) {
  if (status === 'running') {
    return (
      <div className="be-run" aria-live="polite">
        {progress ? (
          <ProgressBar
            value={progress.completed}
            max={progress.total}
            label={progressLabel ?? t('shared.run.progress')}
          />
        ) : (
          <p className="be-run__starting">{t('shared.run.starting')}</p>
        )}
        <Button variant="danger" onClick={onCancel}>
          {t('common.cancel')}
        </Button>
      </div>
    )
  }
  const reasonId = 'be-run-reason'
  return (
    <div className="be-run">
      <Button
        variant="primary"
        onClick={onRun}
        disabled={disabled}
        aria-describedby={disabled && disabledReason ? reasonId : undefined}
      >
        {runLabel}
      </Button>
      {disabled && disabledReason && (
        <p className="be-run__reason" id={reasonId}>
          {disabledReason}
        </p>
      )}
    </div>
  )
}
