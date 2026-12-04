/**
 * ThresholdEditor: the breach questions of a study ("how often does X cross Y?").
 *
 * What: one row of controls per question (variable, how it is measured, comparison, limit),
 * plus add and remove. Every change goes out through `onChange` as a whole new list.
 * Why: breach questions belong to the study, never to the model. Ids are generated here
 * so the user never types one; they follow the engine's id pattern ^[a-z][a-z0-9_]{0,63}$.
 */
import type { BreachThreshold, Aggregate, Model } from '../../app/engine/contract.ts'
import { t } from '../../app/strings.ts'
import { Button, Field, NumberInput, Panel } from '../ui/index.ts'
import { nextThresholdId } from './studyRules.ts'
import './futures.css'

const AGGREGATES: readonly Aggregate[] = ['final', 'sum', 'max', 'mean']
const OPERATORS: readonly BreachThreshold['op'][] = ['gt', 'ge', 'lt', 'le']

export interface ThresholdEditorProps {
  readonly model: Model
  readonly thresholds: readonly BreachThreshold[]
  readonly onChange: (thresholds: readonly BreachThreshold[]) => void
}

/**
 * Render the breach-question editor.
 * @param props the model (for variable choices), the current questions and a change handler
 * @returns the panel
 */
export function ThresholdEditor({ model, thresholds, onChange }: ThresholdEditorProps) {
  const first = model.variables[0]
  const update = (index: number, patch: Partial<BreachThreshold>) =>
    onChange(thresholds.map((entry, i) => (i === index ? { ...entry, ...patch } : entry)))
  return (
    <Panel title={t('futures.thresholds.title')} subtitle={t('futures.thresholds.subtitle')}>
      <div className="be-stack">
        {thresholds.length === 0 && <p className="be-prose">{t('futures.thresholds.none')}</p>}
        {thresholds.map((entry, index) => {
          const prefix = `be-threshold-${entry.id}`
          return (
            <div
              key={entry.id}
              className="be-threshold"
              role="group"
              aria-label={t('futures.thresholds.itemLabel', { position: index + 1 })}
            >
              <div className="be-form-grid">
                <Field label={t('futures.thresholds.variable')} htmlFor={`${prefix}-variable`}>
                  <select
                    id={`${prefix}-variable`}
                    className="be-select"
                    value={entry.variable}
                    onChange={(event) => update(index, { variable: event.target.value })}
                  >
                    {!model.variables.some((variable) => variable.id === entry.variable) && (
                      <option value={entry.variable}>{entry.variable}</option>
                    )}
                    {model.variables.map((variable) => (
                      <option key={variable.id} value={variable.id}>
                        {variable.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={t('futures.thresholds.aggregate')} htmlFor={`${prefix}-aggregate`}>
                  <select
                    id={`${prefix}-aggregate`}
                    className="be-select"
                    value={entry.aggregate}
                    onChange={(event) => update(index, { aggregate: event.target.value as Aggregate })}
                  >
                    {AGGREGATES.map((aggregate) => (
                      <option key={aggregate} value={aggregate}>
                        {t(`shared.aggregate.${aggregate}`)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={t('futures.thresholds.operator')} htmlFor={`${prefix}-op`}>
                  <select
                    id={`${prefix}-op`}
                    className="be-select"
                    value={entry.op}
                    onChange={(event) => update(index, { op: event.target.value as BreachThreshold['op'] })}
                  >
                    {OPERATORS.map((op) => (
                      <option key={op} value={op}>
                        {t(`futures.op.${op}`)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={t('futures.thresholds.value')} htmlFor={`${prefix}-value`}>
                  <NumberInput
                    id={`${prefix}-value`}
                    value={entry.value}
                    onChange={(value) => update(index, { value })}
                  />
                </Field>
              </div>
              <Button variant="ghost" size="sm" onClick={() => onChange(thresholds.filter((_, i) => i !== index))}>
                {t('futures.thresholds.remove')}
                <span className="be-visually-hidden"> {t('futures.thresholds.itemLabel', { position: index + 1 })}</span>
              </Button>
            </div>
          )
        })}
        <div>
          <Button
            disabled={first === undefined}
            onClick={() =>
              first &&
              onChange([
                ...thresholds,
                { id: nextThresholdId(thresholds), variable: first.id, aggregate: 'max', op: 'gt', value: 0 },
              ])
            }
          >
            {t('futures.thresholds.add')}
          </Button>
        </div>
      </div>
    </Panel>
  )
}
