/**
 * ParameterEditor: change the assumed value or range of one parameter.
 *
 * What: a form (shape select plus number fields) that calls `actions.editParameter`. The engine
 * re-validates the edited model; without the engine the edit stays an unvalidated outline and
 * the form says so. If the engine rejects the model, its error is shown here.
 * Why: parameters are the model's assumptions, and trying another assumption is the point of a
 * scenario explorer. The studio never fixes up numbers for the user: what is typed is what is sent.
 */
import { useId, useState } from 'react'
import type { Distribution, ParameterVar } from '../../app/engine/contract.ts'
import { useStudio } from '../../app/state/studioContext.ts'
import { t } from '../../app/strings.ts'
import { ErrorNotice } from '../shared/ErrorNotice.tsx'
import { Button, Callout, Field, NumberInput } from '../ui/index.ts'
import { numberOf } from './explorerFormat.ts'

type Kind = Distribution['kind']
const KINDS: readonly Kind[] = ['fixed', 'uniform', 'triangular']

interface Draft {
  readonly kind: Kind
  readonly value: number
  readonly min: number
  readonly mode: number
  readonly max: number
}

/**
 * Start the form from the authored distribution. A field the current shape does not have is
 * copied from a field it does have (a starting point only; the user edits it, the engine checks it).
 */
function draftFrom(distribution: Distribution | undefined): Draft {
  const d = (distribution ?? { kind: 'fixed', value: 0 }) as unknown as Record<string, unknown>
  const first = numberOf(d.value) ?? numberOf(d.min) ?? 0
  return {
    kind: KINDS.includes(d.kind as Kind) ? (d.kind as Kind) : 'fixed',
    value: first,
    min: numberOf(d.min) ?? first,
    mode: numberOf(d.mode) ?? numberOf(d.min) ?? first,
    max: numberOf(d.max) ?? first,
  }
}

function toDistribution(draft: Draft): Distribution {
  if (draft.kind === 'fixed') return { kind: 'fixed', value: draft.value }
  if (draft.kind === 'uniform') return { kind: 'uniform', min: draft.min, max: draft.max }
  return { kind: 'triangular', min: draft.min, mode: draft.mode, max: draft.max }
}

export interface ParameterEditorProps {
  readonly parameter: ParameterVar
}

/**
 * Render the edit form. The parent gives it a `key` that changes with the authored
 * distribution, so the form restarts whenever the document changes underneath it.
 * @param props the parameter being edited
 * @returns the form and any notice about the engine's verdict
 */
export function ParameterEditor({ parameter }: ParameterEditorProps) {
  const { state, engine, actions } = useStudio()
  const base = useId()
  const [draft, setDraft] = useState(() => draftFrom(parameter.distribution))
  const set = (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch }))

  const field = (key: 'value' | 'min' | 'mode' | 'max', label: string) => (
    <Field key={key} label={label} htmlFor={`${base}-${key}`}>
      <NumberInput id={`${base}-${key}`} value={draft[key]} unit={parameter.unit} onChange={(value) => set({ [key]: value })} />
    </Field>
  )

  return (
    <div className="be-stack explorer-edit">
      <h4 className="explorer-subtitle">{t('explorer.edit.title')}</h4>
      <Field label={t('explorer.edit.kind')} htmlFor={`${base}-kind`}>
        <select
          id={`${base}-kind`}
          className="be-input"
          value={draft.kind}
          onChange={(event) => set({ kind: event.target.value as Kind })}
        >
          {KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {t(`explorer.edit.kind.${kind}`)}
            </option>
          ))}
        </select>
      </Field>
      <div className="explorer-edit__fields">
        {draft.kind === 'fixed' && field('value', t('explorer.edit.value'))}
        {draft.kind !== 'fixed' && field('min', t('explorer.edit.min'))}
        {draft.kind === 'triangular' && field('mode', t('explorer.edit.mode'))}
        {draft.kind !== 'fixed' && field('max', t('explorer.edit.max'))}
      </div>
      <div className="be-row">
        <Button variant="primary" onClick={() => actions.editParameter(parameter.id, toDistribution(draft))}>
          {t('explorer.edit.apply')}
        </Button>
        <Button variant="ghost" onClick={() => setDraft(draftFrom(parameter.distribution))}>
          {t('explorer.edit.revert')}
        </Button>
      </div>
      <p className="explorer-muted">{t('explorer.edit.hint')}</p>
      {!engine.capabilities.validate && <Callout tone="info">{t('explorer.edit.unchecked')}</Callout>}
      {state.validation.status === 'invalid' && (
        <ErrorNotice error={state.validation.error} title={t('explorer.edit.engineError')} />
      )}
    </div>
  )
}
