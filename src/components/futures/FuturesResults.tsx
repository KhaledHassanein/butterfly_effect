/**
 * FuturesResults: everything shown when a Monte Carlo study is ready.
 *
 * What: one section per metric, breach estimates, failed and flagged runs, the JSON export
 * and the provenance line (seed, runs, random-stream version, selection).
 * Why: groups the ready-state content so FuturesStage only chooses between states.
 */
import type { BreachThreshold, Model, MonteCarloResult } from '../../app/engine/contract.ts'
import { BASELINE_SCENARIO_ID } from '../../app/state/studioState.ts'
import { downloadText, monteCarloToJson } from '../../app/state/exporters.ts'
import { t } from '../../app/strings.ts'
import { ProvenanceLine } from '../shared/ProvenanceLine.tsx'
import { Button, Panel } from '../ui/index.ts'
import { BreachSection } from './BreachSection.tsx'
import { FailuresSection } from './FailuresSection.tsx'
import { MetricSection } from './MetricSection.tsx'
import './futures.css'

const JSON_FILE = 'butterfly-effect-monte-carlo.json'

export interface FuturesResultsProps {
  readonly result: MonteCarloResult
  readonly model: Model
  readonly thresholds: readonly BreachThreshold[]
}

/**
 * Render a ready Monte Carlo result.
 * @param props the engine result, the model for labels and the breach questions currently set
 * @returns the result panels
 */
export function FuturesResults({ result, model, thresholds }: FuturesResultsProps) {
  const baseline = result.scenarios.find((scenario) => scenario.scenarioId === BASELINE_SCENARIO_ID) ?? result.scenarios[0]
  const selected = result.scenarios.find((scenario) => scenario.scenarioId !== BASELINE_SCENARIO_ID)
  return (
    <div className="be-stack">
      {(baseline?.metrics ?? []).map((summary) => (
        <MetricSection
          key={`${summary.metric.variable}:${summary.metric.aggregate}`}
          model={model}
          scenarios={result.scenarios}
          metric={summary.metric}
        />
      ))}
      <BreachSection model={model} scenarios={result.scenarios} thresholds={thresholds} />
      <FailuresSection scenarios={result.scenarios} />
      <Panel title={t('common.export')} tone="sunken">
        <div className="be-stack">
          <div className="be-row">
            <Button onClick={() => downloadText(JSON_FILE, monteCarloToJson(result), 'application/json')}>
              {t('futures.export.json')}
            </Button>
          </div>
          <ProvenanceLine
            fingerprint={result.modelFingerprint}
            seed={result.seed}
            runs={result.runs}
            rngVersion={result.rngVersion}
            selection={selected?.selection ?? []}
          />
        </div>
      </Panel>
    </div>
  )
}
