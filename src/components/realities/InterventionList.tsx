/**
 * InterventionList: the model's interventions as switches, each with a configure area.
 *
 * What: one Toggle per intervention (label, target, value, window, own cost) and an
 * expandable editor. Only each intervention's own cost is shown; no total is added up here.
 * Why: choosing what to compare is the user's decision; the studio state holds the selection
 * and the engine judges whether a combination is allowed.
 */
import type { Id, Model } from '../../app/engine/contract.ts'
import type { InterventionEdit } from '../../app/state/modelDocument.ts'
import { t } from '../../app/strings.ts'
import { formatCents, formatQuantity } from '../../app/view/format.ts'
import { variableLabel, windowText } from '../shared/modelLabels.ts'
import { Toggle } from '../ui/index.ts'
import { InterventionConfig } from './InterventionConfig.tsx'
import './realities.css'

export interface InterventionListProps {
  readonly model: Model
  readonly selection: readonly Id[]
  readonly onToggle: (id: Id) => void
  readonly onEdit: (id: Id, edit: InterventionEdit) => void
}

/**
 * Render the intervention switches.
 * @param props the model as displayed, the selected ids and the toggle and edit handlers
 * @returns the list, or a short note when the model has no interventions
 */
export function InterventionList({ model, selection, onToggle, onEdit }: InterventionListProps) {
  if (model.interventions.length === 0) return <p className="be-prose">{t('realities.interventions.none')}</p>
  return (
    <ul className="be-list" aria-label={t('realities.interventions.listLabel')}>
      {model.interventions.map((intervention) => (
        <li className="be-iv" key={intervention.id}>
          <Toggle
            id={`be-iv-toggle-${intervention.id}`}
            checked={selection.includes(intervention.id)}
            onChange={() => onToggle(intervention.id)}
            label={intervention.label}
            description={t('realities.intervention.detail', {
              target: variableLabel(model, intervention.target),
              value: formatQuantity(intervention.value),
              window: windowText(intervention, model.horizon),
              cost: formatCents(intervention.costCents),
            })}
          />
          <details className="be-iv__more">
            <summary>
              {t('realities.intervention.configure')}
              <span className="be-visually-hidden"> {intervention.label}</span>
            </summary>
            <InterventionConfig
              intervention={intervention}
              horizon={model.horizon}
              onApply={(edit) => onEdit(intervention.id, edit)}
            />
          </details>
        </li>
      ))}
    </ul>
  )
}
