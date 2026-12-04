/**
 * CapsPanel: how big the search was and how close it came to the engine's limits.
 *
 * What: the engine's `CapDiagnostics` as a plain list: interventions, candidates against the
 * candidate cap, candidates evaluated, work units against the work cap.
 * Why: a search is only as complete as its caps allow, and the work cap is an assumption
 * unless it was measured. When `workCapMeasured` is false the panel says so in words.
 */
import type { CapDiagnostics } from '../../app/engine/contract.ts'
import { t } from '../../app/strings.ts'
import { formatCount } from '../../app/view/format.ts'
import { Callout, Panel } from '../ui/index.ts'
import './weaver.css'

export interface CapsPanelProps {
  readonly caps: CapDiagnostics
}

/**
 * Render the cap diagnostics.
 * @param props the engine's cap diagnostics
 * @returns the panel
 */
export function CapsPanel({ caps }: CapsPanelProps) {
  const rows: readonly [string, string][] = [
    [t('weaver.caps.interventionCount'), formatCount(caps.interventionCount)],
    [t('weaver.caps.candidates'), t('weaver.caps.workValue', { used: formatCount(caps.candidateCount), cap: formatCount(caps.candidateCap) })],
    [t('weaver.caps.evaluated'), formatCount(caps.evaluatedCount)],
    [t('weaver.caps.work'), t('weaver.caps.workValue', { used: formatCount(caps.workUnits), cap: formatCount(caps.workCap) })],
  ]
  return (
    <Panel title={t('weaver.caps.title')} tone="sunken">
      <div className="be-stack">
        <dl className="be-facts">
          {rows.map(([label, value]) => (
            <div key={label} className="be-facts__row">
              <dt>{label}</dt>
              <dd className="be-numeric">{value}</dd>
            </div>
          ))}
        </dl>
        <Callout tone={caps.workCapMeasured ? 'info' : 'assumption'}>
          {caps.workCapMeasured ? t('weaver.caps.measured') : t('weaver.caps.unmeasured')}
        </Callout>
      </div>
    </Panel>
  )
}
