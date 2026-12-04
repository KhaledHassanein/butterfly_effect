/**
 * InterventionConfig: the "configure" area of one intervention.
 *
 * What: number fields for value, start, duration and cost. Nothing changes until Apply.
 * Why: editing rewrites the model document and the engine validates it again, so a
 * half-typed number must never reach the model. Only the fields the user changed are
 * sent, so an untouched optional field (start, duration) stays absent from the document.
 */
import { useState } from 'react'
import type { Intervention } from '../../app/engine/contract.ts'
import type { InterventionEdit } from '../../app/state/modelDocument.ts'
import { t } from '../../app/strings.ts'
import { Button, Field, NumberInput } from '../ui/index.ts'

/** Default window start the model's rules apply when `start` is absent. */
const DEFAULT_START = 1

export interface InterventionConfigProps {
  readonly intervention: Intervention
  readonly horizon: number
  readonly onApply: (edit: InterventionEdit) => void
}

type Drafts = { value?: number; start?: number; duration?: number; costCents?: number }

/**
 * Render the editor for one intervention.
 * @param props the intervention as written, the model horizon (default duration) and the apply handler
 * @returns the form; Apply is disabled until something differs from the document
 */
export function InterventionConfig({ intervention, horizon, onApply }: InterventionConfigProps) {
  const [drafts, setDrafts] = useState<Drafts>({})
  const prefix = `be-iv-${intervention.id}`
  const changed = (Object.keys(drafts) as (keyof Drafts)[]).filter((key) => drafts[key] !== undefined)
  const set = (key: keyof Drafts) => (next: number) => setDrafts((previous) => ({ ...previous, [key]: next }))

  const fields: readonly {
    key: keyof Drafts
    label: string
    shown: number
    step?: number
    min?: number
  }[] = [
    { key: 'value', label: t('realities.intervention.value'), shown: drafts.value ?? intervention.value },
    { key: 'start', label: t('realities.intervention.start'), shown: drafts.start ?? intervention.start ?? DEFAULT_START, step: 1, min: 1 },
    { key: 'duration', label: t('realities.intervention.duration'), shown: drafts.duration ?? intervention.duration ?? horizon, step: 1, min: 1 },
    { key: 'costCents', label: t('realities.intervention.cost'), shown: drafts.costCents ?? intervention.costCents, step: 1, min: 0 },
  ]

  return (
    <div className="be-iv-config" role="group" aria-label={t('realities.intervention.configureTitle', { label: intervention.label })}>
      <div className="be-form-grid">
        {fields.map((field) => {
          const id = `${prefix}-${field.key}`
          return (
            <Field key={field.key} label={field.label} htmlFor={id}>
              <NumberInput
                id={id}
                value={field.shown}
                onChange={set(field.key)}
                {...(field.step === undefined ? {} : { step: field.step })}
                {...(field.min === undefined ? {} : { min: field.min })}
              />
            </Field>
          )
        })}
      </div>
      <p className="be-prose">{t('realities.intervention.applyHint')}</p>
      <div className="be-row">
        <Button
          variant="primary"
          size="sm"
          disabled={changed.length === 0}
          onClick={() => {
            onApply({ ...drafts })
            setDrafts({})
          }}
        >
          {t('realities.intervention.apply')}
        </Button>
        <Button variant="ghost" size="sm" disabled={changed.length === 0} onClick={() => setDrafts({})}>
          {t('realities.intervention.reset')}
        </Button>
      </div>
    </div>
  )
}
