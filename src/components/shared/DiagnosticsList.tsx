/**
 * DiagnosticsList: the warnings a run reported.
 *
 * What: one line per warning with its catalogue message, the variable and the time step.
 * Why: warnings never stop a run, so the result stays visible; but the user must be able
 * to see that something was flagged. Renders nothing when there are no warnings.
 */
import type { Diagnostic } from '../../app/engine/contract.ts'
import { t, tDynamic } from '../../app/strings.ts'
import { Callout } from '../ui/index.ts'
import './shared.css'

export interface DiagnosticsListProps {
  readonly diagnostics: readonly Diagnostic[]
  readonly title?: string
}

/**
 * Render the warnings of a run.
 * @param props the engine diagnostics and an optional heading
 * @returns a warning callout listing them, or null when the list is empty
 */
export function DiagnosticsList({ diagnostics, title }: DiagnosticsListProps) {
  if (diagnostics.length === 0) return null
  return (
    <Callout tone="warning" title={title ?? t('shared.diagnostics.title')} role="status">
      <ul className="be-notice__list">
        {diagnostics.map((diagnostic, index) => (
          <li key={`${diagnostic.code}-${diagnostic.variable}-${diagnostic.tick ?? 'x'}-${index}`}>
            {tDynamic(`error.${diagnostic.code}`, 'error.unknown')}{' '}
            <span className="be-notice__meta">
              <code>{diagnostic.code}</code>, {t('shared.diagnostics.variable', { variable: diagnostic.variable })}
              {diagnostic.tick !== undefined && `, ${t('shared.diagnostics.tick', { tick: diagnostic.tick })}`}
            </span>
          </li>
        ))}
      </ul>
    </Callout>
  )
}
