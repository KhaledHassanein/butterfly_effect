/**
 * OptimizerSettingsPanel: objective, budget, candidate interventions and uncertainty scoring.
 *
 * What: the inputs of the budget-constrained search, stored in the studio's optimiser settings.
 * Why: the search tries every combination of the ticked interventions that fits the budget, so
 * the user decides the objective, the money and the pool. The budget is typed in currency
 * units and stored as whole cents (an input unit conversion, not a model calculation).
 */
import type { Id, Model } from '../../app/engine/contract.ts'
import type { OptimizerSettings, StudySettings } from '../../app/state/studioState.ts'
import { t } from '../../app/strings.ts'
import { CENTS_PER_UNIT, formatCents, formatCount } from '../../app/view/format.ts'
import { metricLabel } from '../shared/modelLabels.ts'
import { Callout, Field, fieldDescribedBy, NumberInput, Panel, Toggle } from '../ui/index.ts'
import { CANDIDATE_INTERVENTION_LIMIT, modelBudgetCents } from './optimizerRules.ts'
import './weaver.css'

export interface OptimizerSettingsPanelProps {
  readonly model: Model
  readonly optimizer: OptimizerSettings
  readonly study: StudySettings
  readonly onChange: (settings: Partial<OptimizerSettings>) => void
}

/**
 * Render the optimiser settings.
 * @param props the model, current settings, study settings (for the uncertainty note) and a change handler
 * @returns the settings panel
 */
export function OptimizerSettingsPanel({ model, optimizer, study, onChange }: OptimizerSettingsPanelProps) {
  const objectiveId = optimizer.objectiveId ?? model.objectives[0]?.id ?? ''
  const objective = model.objectives.find((entry) => entry.id === objectiveId)
  const budgetCents = optimizer.budgetCents ?? modelBudgetCents(model) ?? 0
  const budgetUnits = budgetCents / CENTS_PER_UNIT
  const budgetBad = !(budgetCents >= 0)
  const allIds = model.interventions.map((entry) => entry.id)
  const ticked = optimizer.candidateIds === null ? allIds : optimizer.candidateIds.filter((id) => allIds.includes(id))
  const toggle = (id: Id, on: boolean) =>
    onChange({ candidateIds: allIds.filter((entry) => (entry === id ? on : ticked.includes(entry))) })

  return (
    <Panel title={t('weaver.settings.title')} subtitle={t('weaver.settings.subtitle')}>
      <div className="be-stack">
        <Field
          label={t('weaver.objective')}
          htmlFor="be-weaver-objective"
          {...(objective ? { hint: t('weaver.objective.direction', { direction: t(`shared.direction.${objective.direction}`) }) } : {})}
        >
          <select
            id="be-weaver-objective"
            className="be-select"
            value={objectiveId}
            aria-describedby={objective ? 'be-weaver-objective-hint' : undefined}
            onChange={(event) => onChange({ objectiveId: event.target.value })}
          >
            {model.objectives.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {metricLabel(model, entry)}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label={t('weaver.budget')}
          htmlFor="be-weaver-budget"
          hint={t('weaver.budget.hint')}
          {...(budgetBad ? { error: t('weaver.budget.error') } : {})}
        >
          <NumberInput
            id="be-weaver-budget"
            value={budgetUnits}
            onChange={(units) => onChange({ budgetCents: Math.round(units * CENTS_PER_UNIT) })}
            min={0}
            step={1}
            unit={t('weaver.budget.unit')}
            invalid={budgetBad}
            describedBy={fieldDescribedBy('be-weaver-budget', true, budgetBad)}
          />
        </Field>
        {optimizer.budgetCents === null && modelBudgetCents(model) !== undefined && (
          <p className="be-prose">{t('weaver.budget.default')}</p>
        )}
        <fieldset className="be-fieldset">
          <legend className="be-subhead">{t('weaver.candidates.title')}</legend>
          <p className="be-prose">{t('weaver.candidates.hint')}</p>
          {allIds.length === 0 && <p className="be-prose">{t('weaver.candidates.none')}</p>}
          <ul className="be-list">
            {model.interventions.map((intervention) => (
              <li key={intervention.id}>
                <Toggle
                  id={`be-weaver-candidate-${intervention.id}`}
                  checked={ticked.includes(intervention.id)}
                  onChange={(on) => toggle(intervention.id, on)}
                  label={intervention.label}
                  description={t('weaver.candidates.cost', { cost: formatCents(intervention.costCents) })}
                />
              </li>
            ))}
          </ul>
          {ticked.length > CANDIDATE_INTERVENTION_LIMIT && (
            <Callout tone="warning">{t('weaver.candidates.tooMany', { limit: formatCount(CANDIDATE_INTERVENTION_LIMIT) })}</Callout>
          )}
        </fieldset>
        <Toggle
          id="be-weaver-uncertainty"
          checked={optimizer.underUncertainty}
          onChange={(underUncertainty) => onChange({ underUncertainty })}
          label={t('weaver.uncertainty.label')}
          description={t('weaver.uncertainty.description', { seed: study.seed, runs: optimizer.runs })}
        />
      </div>
    </Panel>
  )
}
