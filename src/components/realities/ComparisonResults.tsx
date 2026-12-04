/**
 * ComparisonResults: everything shown when a comparison is ready.
 *
 * What: objective cards, the series explorer, warnings from both runs, exports and the
 * provenance line.
 * Why: groups the ready-state content so RealitiesStage only chooses between states. The
 * exports copy engine values through `comparisonToCsv` and `toResultJson`.
 */
import type { ComparisonResult, Id, Model } from '../../app/engine/contract.ts'
import { comparisonToCsv, downloadText, toResultJson } from '../../app/state/exporters.ts'
import { t } from '../../app/strings.ts'
import { DiagnosticsList } from '../shared/DiagnosticsList.tsx'
import { ProvenanceLine } from '../shared/ProvenanceLine.tsx'
import { Button, Panel } from '../ui/index.ts'
import { ObjectiveCards } from './ObjectiveCards.tsx'
import { SeriesExplorer } from './SeriesExplorer.tsx'
import './realities.css'

const CSV_FILE = 'butterfly-effect-comparison.csv'
const JSON_FILE = 'butterfly-effect-comparison.json'

export interface ComparisonResultsProps {
  readonly comparison: ComparisonResult
  readonly model: Model
  readonly variableId: Id
  readonly onPick: (id: Id) => void
}

/**
 * Render a ready comparison.
 * @param props the engine result, the model for labels, the chosen variable and a pick handler
 * @returns the result panels
 */
export function ComparisonResults({ comparison, model, variableId, onPick }: ComparisonResultsProps) {
  const seriesIds = model.variables.map((entry) => entry.id).filter((id) => id in comparison.baseline.series)
  return (
    <div className="be-stack">
      <Panel title={t('realities.objectives.title')} subtitle={t('realities.objectives.subtitle')}>
        <ObjectiveCards comparison={comparison} model={model} />
      </Panel>
      <SeriesExplorer comparison={comparison} model={model} variableId={variableId} onPick={onPick} />
      <DiagnosticsList diagnostics={comparison.baseline.diagnostics} title={t('realities.diagnostics.baseline')} />
      <DiagnosticsList diagnostics={comparison.scenario.diagnostics} title={t('realities.diagnostics.scenario')} />
      <Panel title={t('realities.export.title')} tone="sunken">
        <div className="be-stack">
          <div className="be-row">
            <Button onClick={() => downloadText(CSV_FILE, comparisonToCsv(comparison, seriesIds), 'text/csv')}>
              {t('realities.export.csv')}
            </Button>
            <Button onClick={() => downloadText(JSON_FILE, toResultJson('comparison', comparison), 'application/json')}>
              {t('realities.export.json')}
            </Button>
          </div>
          <ProvenanceLine
            fingerprint={comparison.modelFingerprint}
            selection={comparison.scenario.scenario.selection}
          />
        </div>
      </Panel>
    </div>
  )
}
