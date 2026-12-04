/**
 * StudySettingsPanel: seed, number of runs, what is drawn, and the uncertain parameters.
 *
 * What: two number fields (seed and runs), a plain-language explainer, and the list of the
 * model's uncertain parameters exactly as the model writes them.
 * Why: a reader must know what the random draws are before reading a spread. Typed values
 * are stored as given; when one is out of range the field says so and Run stays disabled,
 * so the engine's own validation remains the final word.
 */
import type { Distribution, Model } from '../../app/engine/contract.ts'
import { RUNS_MAX, RUNS_MIN, SEED_MAX, type StudySettings } from '../../app/state/studioState.ts'
import { t } from '../../app/strings.ts'
import { formatQuantity } from '../../app/view/format.ts'
import { Callout, Field, fieldDescribedBy, NumberInput, Panel } from '../ui/index.ts'
import { isRunsValid, isSeedValid } from './studyRules.ts'
import './futures.css'

/** Write a distribution the way the model states it. */
function distributionText(distribution: Distribution): string {
  switch (distribution.kind) {
    case 'fixed':
      return t('futures.dist.fixed', { value: formatQuantity(distribution.value) })
    case 'uniform':
      return t('futures.dist.uniform', { min: formatQuantity(distribution.min), max: formatQuantity(distribution.max) })
    case 'triangular':
      return t('futures.dist.triangular', {
        min: formatQuantity(distribution.min),
        mode: formatQuantity(distribution.mode),
        max: formatQuantity(distribution.max),
      })
  }
}

export interface StudySettingsPanelProps {
  readonly model: Model
  readonly study: StudySettings
  readonly onChange: (study: Partial<StudySettings>) => void
}

/**
 * Render the study settings.
 * @param props the model (for its parameters), the current settings and a change handler
 * @returns the settings panel
 */
export function StudySettingsPanel({ model, study, onChange }: StudySettingsPanelProps) {
  const uncertain = model.variables.flatMap((variable) =>
    variable.type === 'parameter' && variable.distribution.kind !== 'fixed' ? [variable] : [],
  )
  const seedBad = !isSeedValid(study.seed)
  const runsBad = !isRunsValid(study.runs)
  return (
    <Panel title={t('futures.settings.title')} subtitle={t('futures.settings.subtitle')}>
      <div className="be-stack">
        <div className="be-form-grid">
          <Field
            label={t('futures.seed')}
            htmlFor="be-study-seed"
            hint={t('futures.seed.hint', { max: SEED_MAX })}
            {...(seedBad ? { error: t('futures.seed.error', { max: SEED_MAX }) } : {})}
          >
            <NumberInput
              id="be-study-seed"
              value={study.seed}
              onChange={(seed) => onChange({ seed })}
              min={0}
              max={SEED_MAX}
              step={1}
              invalid={seedBad}
              describedBy={fieldDescribedBy('be-study-seed', true, seedBad)}
            />
          </Field>
          <Field
            label={t('futures.runs')}
            htmlFor="be-study-runs"
            hint={t('futures.runs.hint', { min: RUNS_MIN, max: RUNS_MAX })}
            {...(runsBad ? { error: t('futures.runs.error', { min: RUNS_MIN, max: RUNS_MAX }) } : {})}
          >
            <NumberInput
              id="be-study-runs"
              value={study.runs}
              onChange={(runs) => onChange({ runs })}
              min={RUNS_MIN}
              max={RUNS_MAX}
              step={1}
              invalid={runsBad}
              describedBy={fieldDescribedBy('be-study-runs', true, runsBad)}
            />
          </Field>
        </div>
        <Callout tone="assumption" title={t('futures.explainer.title')}>
          <p>{t('futures.explainer.body')}</p>
        </Callout>
        <section aria-labelledby="be-uncertain-title">
          <h3 className="be-subhead" id="be-uncertain-title">
            {t('futures.uncertain.title')}
          </h3>
          {uncertain.length === 0 ? (
            <p className="be-prose">{t('futures.uncertain.none')}</p>
          ) : (
            <>
              <ul className="be-list">
                {uncertain.map((variable) => (
                  <li key={variable.id} className="be-uncertain">
                    <span>{variable.label}</span>
                    <span className="be-mono be-numeric">{distributionText(variable.distribution)}</span>
                  </li>
                ))}
              </ul>
              <p className="be-prose">{t('futures.uncertain.fixedNote')}</p>
            </>
          )}
        </section>
      </div>
    </Panel>
  )
}
