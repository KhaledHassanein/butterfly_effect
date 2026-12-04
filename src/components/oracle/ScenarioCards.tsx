/**
 * ScenarioCards: the example scenarios shipped with the studio.
 *
 * What: one card per example with its scene, title, summary, decision question, fiction notice
 * and an "open" button.
 * Why: the quickest way to a usable studio. The scene is decoration (empty alt text) and the
 * card shows no result of any kind; the example opens through the same load path as an import.
 */
import { assetUrl } from '../../app/assetManifest.ts'
import { useStudio } from '../../app/state/studioContext.ts'
import { t } from '../../app/strings.ts'
import { EXAMPLES } from '../../examples/index.ts'
import { Badge, Button, Panel } from '../ui/index.ts'

/**
 * Render the example scenario cards.
 * @returns a panel with one card per example
 */
export function ScenarioCards() {
  const { state, actions } = useStudio()
  const source = state.document?.source
  return (
    <Panel title={t('oracle.cards.title')} subtitle={t('oracle.cards.lede')}>
      <ul className="oracle-cards">
        {EXAMPLES.map((example) => {
          const loaded = source?.kind === 'example' && source.exampleId === example.id
          return (
            <li key={example.id} className="oracle-card">
              <img className="oracle-card__art" src={assetUrl(example.illustration)} alt="" loading="lazy" />
              <div className="oracle-card__body">
                <h3 className="oracle-card__title">{t(example.titleKey)}</h3>
                <p>{t(example.summaryKey)}</p>
                <p className="oracle-card__decision">
                  <strong className="oracle-card__label">{t('oracle.card.decision')}</strong>
                  {t(example.decisionKey)}
                </p>
                <p className="oracle-card__fiction">{t(example.fictionNoticeKey)}</p>
                <div className="be-row">
                  <Button variant="primary" onClick={() => actions.loadExample(example.id)}>
                    {t('oracle.card.open')}
                  </Button>
                  {loaded && <Badge tone="violet">{t('oracle.card.opened')}</Badge>}
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}
