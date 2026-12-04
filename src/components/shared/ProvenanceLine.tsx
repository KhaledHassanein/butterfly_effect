/**
 * ProvenanceLine: one compact line saying exactly how a result was produced.
 *
 * Why: a result is only reproducible with its model fingerprint, seed, runs, random-stream
 * version and selection. The full fingerprint sits in the `title` so it can be copied.
 */
import type { Id } from '../../app/engine/contract.ts'
import { t } from '../../app/strings.ts'
import { shortFingerprint } from '../../app/view/format.ts'
import './shared.css'

export interface ProvenanceLineProps {
  readonly fingerprint: string
  readonly seed?: number
  readonly runs?: number
  readonly rngVersion?: string
  readonly selection?: readonly Id[]
}

/**
 * Render the provenance line.
 * @param props fingerprint (required) and whichever of seed, runs, stream version and selection apply
 * @returns a monospace line; absent parts are left out
 */
export function ProvenanceLine({ fingerprint, seed, runs, rngVersion, selection }: ProvenanceLineProps) {
  const parts: string[] = [t('shared.provenance.fingerprint', { fingerprint: shortFingerprint(fingerprint) })]
  if (seed !== undefined) parts.push(t('shared.provenance.seed', { seed }))
  if (runs !== undefined) parts.push(t('shared.provenance.runs', { runs }))
  if (rngVersion !== undefined) parts.push(t('shared.provenance.rng', { version: rngVersion }))
  if (selection !== undefined) {
    parts.push(
      selection.length === 0
        ? t('shared.provenance.selectionNone')
        : t('shared.provenance.selection', { selection: selection.join(', ') }),
    )
  }
  return (
    <p className="be-provenance" title={fingerprint} aria-label={t('shared.provenance.label')}>
      <span className="be-provenance__text">{parts.join(' · ')}</span>
      <span className="be-provenance__note">{t('common.conditional')}</span>
    </p>
  )
}
