/**
 * MethodStage (The Ledger): what this studio is, what it is not, and the assumptions behind results.
 *
 * What: renders the methodology catalogue (what it is, what it is not, assumptions A1 to A8,
 * how the numbers are produced, fingerprint) and a live "this build" panel read from the engine port.
 * Why: honesty is part of the product. The wording is the catalogue's, which paraphrases the
 * scientific foundation and adds no claim of its own; the build panel is read from the engine
 * port, not written by hand, so it cannot overstate what this copy of the studio can do.
 */
import { ENGINE_CAPABILITIES } from '../../app/engine/port.ts'
import { useStudio } from '../../app/state/studioContext.ts'
import { t } from '../../app/strings.ts'
import { Badge, DataTable, Panel, StageHeader, type DataTableColumn } from '../ui/index.ts'
import './method.css'

const NOT_ITEMS = ['predictor', 'causal', 'chaos', 'queueing', 'optimiser'] as const
const ASSUMPTIONS = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8'] as const
const METHODS = ['simulation', 'interventions', 'montecarlo', 'search', 'fingerprint'] as const

/** The live "this build" panel: engine status and which capabilities exist. */
function BuildPanel() {
  const { engine } = useStudio()
  const rows = ENGINE_CAPABILITIES
  const columns: readonly DataTableColumn<(typeof rows)[number]>[] = [
    { key: 'capability', header: t('studio.build.colCapability'), render: (row) => t(`studio.cap.${row}`) },
    {
      key: 'status',
      header: t('studio.build.colStatus'),
      render: (row) =>
        engine.capabilities[row] ? (
          <Badge tone="mint">{t('studio.build.available')}</Badge>
        ) : (
          <Badge tone="neutral">{t('studio.build.unavailable')}</Badge>
        ),
    },
  ]
  return (
    <Panel title={t('studio.build.title')} subtitle={t('studio.build.lede')}>
      <div className="be-stack">
        <p className="be-row">
          <span>{t('studio.build.status')}</span>
          <Badge tone={engine.status === 'available' ? 'mint' : engine.status === 'partial' ? 'amber' : 'neutral'}>
            {t(`common.engine.${engine.status}`)}
          </Badge>
        </p>
        {engine.status === 'unavailable' && <p className="method-muted">{t('common.engine.unavailableReason')}</p>}
        <DataTable
          caption={t('studio.build.table')}
          columns={columns}
          rows={rows}
          rowKey={(row) => row}
          emptyText={t('common.table.empty')}
        />
      </div>
    </Panel>
  )
}

/**
 * Render The Ledger stage.
 * @returns the stage content
 */
export function MethodStage() {
  return (
    <>
      <StageHeader stage="method" />
      <p className="method-conditional">{t('common.conditional')}</p>

      <Panel title={t('method.is.title')}>
        <p className="method-prose">{t('method.is.body')}</p>
      </Panel>

      <Panel title={t('method.isnot.title')}>
        <ul className="method-cards">
          {NOT_ITEMS.map((id) => (
            <li key={id} className="method-card">
              <h3 className="method-card__title">{t(`method.isnot.${id}.title`)}</h3>
              <p>{t(`method.isnot.${id}.body`)}</p>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title={t('method.assumptions.title')} subtitle={t('method.assumptions.lede')}>
        <dl className="method-cards">
          {ASSUMPTIONS.map((id) => (
            <div key={id} className="method-card">
              <dt className="method-card__title">
                <span className="method-card__tag">{id.toUpperCase()}</span> {t(`method.assumption.${id}.title`)}
              </dt>
              <dd>
                <p>{t(`method.assumption.${id}.body`)}</p>
                <p className="method-consequence">
                  <strong>{t('method.assumption.consequenceLabel')}</strong> {t(`method.assumption.${id}.consequence`)}
                </p>
              </dd>
            </div>
          ))}
        </dl>
      </Panel>

      <Panel title={t('method.methods.title')}>
        <div className="be-stack method-prose">
          {METHODS.map((id) => (
            <section key={id}>
              <h3 className="method-card__title">{t(`method.${id}.title`)}</h3>
              <p>{t(`method.${id}.body`)}</p>
              {id === 'search' && <p>{t('method.search.caps')}</p>}
            </section>
          ))}
        </div>
      </Panel>

      <BuildPanel />

      <Panel title={t('method.ai.title')} tone="sunken">
        <p className="method-muted">{t('method.ai.note')}</p>
      </Panel>
    </>
  )
}
