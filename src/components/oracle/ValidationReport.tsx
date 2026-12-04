/**
 * ValidationReport: what the engine (or, without it, only the file) says about the loaded model.
 *
 * What: one panel with six honest states: no document; not JSON; JSON that is not shaped like
 * a model; engine unavailable (counts as written, marked "not validated"); invalid (the engine's
 * error); valid (fingerprint, counts and load-time warnings).
 * Why: "not validated" must never look like "valid". Counts come from the document's own lists
 * (see modelCounts.ts); the fingerprint and warnings come only from the engine's result.
 */
import { ArrowRight } from 'lucide-react'
import { useStudio } from '../../app/state/studioContext.ts'
import { displayModel, validatedModel } from '../../app/state/studioState.ts'
import { formatCount, formatQuantity } from '../../app/view/format.ts'
import { t } from '../../app/strings.ts'
import { DiagnosticsList } from '../shared/DiagnosticsList.tsx'
import { ErrorNotice } from '../shared/ErrorNotice.tsx'
import { Badge, Button, Callout, EmptyState, Panel, StatTile } from '../ui/index.ts'
import { countModel } from './modelCounts.ts'

/** Tiles for the counts of a model, as written or as validated. */
function CountTiles({ counts }: { readonly counts: ReturnType<typeof countModel> }) {
  const tiles = [
    ['oracle.report.variables', formatCount(counts.variables)],
    ['oracle.report.parameters', formatCount(counts.parameters)],
    ['oracle.report.states', formatCount(counts.states)],
    ['oracle.report.derived', formatCount(counts.derived)],
    ['oracle.report.interventions', formatCount(counts.interventions)],
    ['oracle.report.objectives', formatCount(counts.objectives)],
    ['oracle.report.constraints', formatCount(counts.constraints)],
    ['oracle.report.horizon', counts.horizon === null ? '—' : formatCount(counts.horizon)],
    [
      'oracle.report.timeStep',
      counts.timeStep
        ? t('oracle.report.timeStepValue', { value: formatQuantity(counts.timeStep.value), unit: counts.timeStep.unit })
        : '—',
    ],
  ] as const
  return (
    <div className="be-grid oracle-counts" role="group" aria-label={t('oracle.report.counts')}>
      {tiles.map(([key, value]) => (
        <StatTile key={key} label={t(key)} value={value} />
      ))}
    </div>
  )
}

/**
 * Render the validation report for the loaded document.
 * @returns the report panel
 */
export function ValidationReport() {
  const { state, actions } = useStudio()
  const document = state.document
  const model = displayModel(state)
  const valid = validatedModel(state)

  let body
  if (!document) {
    body = <EmptyState title={t('oracle.report.none.title')} body={t('oracle.report.none.body')} />
  } else if (document.syntaxError !== null) {
    body = (
      <Callout tone="error" title={t('oracle.report.syntax.title')}>
        <p>{t('oracle.report.syntax.body')}</p>
        <p className="oracle-muted">{t('oracle.report.syntax.detail')}</p>
        <code className="oracle-code">{document.syntaxError}</code>
      </Callout>
    )
  } else if (state.validation.status === 'invalid') {
    body = (
      <div className="be-stack">
        <p>{t('oracle.report.invalid.body')}</p>
        <ErrorNotice error={state.validation.error} title={t('oracle.report.invalid.title')} />
      </div>
    )
  } else if (valid) {
    body = (
      <div className="be-stack">
        <Callout tone="success" title={t('oracle.report.valid.title')} role="status">
          {t('oracle.report.valid.body')}
        </Callout>
        <p className="oracle-fingerprint">
          <span className="oracle-muted">{t('oracle.report.fingerprint')}</span>
          <code className="oracle-code">{valid.fingerprint}</code>
        </p>
        <CountTiles counts={countModel(valid.model)} />
        {valid.diagnostics.length > 0 ? (
          <DiagnosticsList diagnostics={valid.diagnostics} title={t('oracle.report.warnings')} />
        ) : (
          <p className="oracle-muted">{t('oracle.report.noWarnings')}</p>
        )}
      </div>
    )
  } else if (!model) {
    body = (
      <Callout tone="warning" title={t('oracle.report.noOutline.title')}>
        {t('oracle.report.noOutline.body')}
      </Callout>
    )
  } else {
    body = (
      <div className="be-stack">
        <Callout tone="warning" title={t('oracle.report.unavailable.title')} role="status">
          {t('oracle.report.unavailable.body')}
        </Callout>
        <p>
          <Badge tone="amber">{t('oracle.report.asWritten')}</Badge>
        </p>
        <CountTiles counts={countModel(model)} />
      </div>
    )
  }

  return (
    <Panel
      title={t('oracle.report.title')}
      className="oracle-report"
      actions={
        model ? (
          <Button variant="secondary" size="sm" icon={<ArrowRight size={16} />} onClick={() => actions.openStage('web')}>
            {t('oracle.report.next')}
          </Button>
        ) : undefined
      }
    >
      {body}
    </Panel>
  )
}
