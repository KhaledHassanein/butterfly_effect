/**
 * ObjectiveCards: baseline, scenario and the engine's difference for each objective.
 *
 * What: one card per `ObjectiveComparison`, showing the engine's three numbers.
 * Why: the difference is the engine's own `difference`; it is never recomputed here. Whether
 * it is good depends on the objective's direction, so the direction is written in words and
 * the accent (mint or rose) only follows the sign of the engine's number against that
 * direction. The caption repeats the verdict in words, so colour is never the only signal.
 */
import type { ComparisonResult, Model, Objective, ObjectiveComparison } from '../../app/engine/contract.ts'
import { t } from '../../app/strings.ts'
import { formatQuantity, formatSigned } from '../../app/view/format.ts'
import { metricLabel, variableUnit } from '../shared/modelLabels.ts'
import { StatTile, type StatTileProps } from '../ui/index.ts'
import './realities.css'

export interface ObjectiveCardsProps {
  readonly comparison: ComparisonResult
  readonly model: Model | null
}

/** Accent and caption for a difference, from its sign and the objective's direction (display only). */
function verdict(
  difference: number,
  direction: Objective['direction'] | undefined,
): { tone: NonNullable<StatTileProps['tone']>; caption: string } {
  if (difference === 0 || direction === undefined) return { tone: 'neutral', caption: t('realities.objective.sameNote') }
  const preferred = direction === 'maximize' ? difference > 0 : difference < 0
  return preferred
    ? { tone: 'mint', caption: t('realities.objective.betterNote') }
    : { tone: 'rose', caption: t('realities.objective.worseNote') }
}

function Card({ item, objective, model }: { item: ObjectiveComparison; objective: Objective | undefined; model: Model | null }) {
  const unit = objective ? variableUnit(model, objective.variable) : ''
  const { tone, caption } = verdict(item.difference, objective?.direction)
  return (
    <section className="be-objective" aria-label={objective ? metricLabel(model, objective) : item.objectiveId}>
      <h3 className="be-objective__title">{objective ? metricLabel(model, objective) : item.objectiveId}</h3>
      {objective && (
        <p className="be-objective__direction">
          {t('realities.objective.direction', { direction: t(`shared.direction.${objective.direction}`) })}
        </p>
      )}
      <div className="be-objective__tiles">
        <StatTile label={t('realities.objective.baseline')} value={formatQuantity(item.baseline)} unit={unit} />
        <StatTile label={t('realities.objective.scenario')} value={formatQuantity(item.scenario)} unit={unit} />
        <StatTile
          label={t('realities.objective.difference')}
          value={formatSigned(item.difference)}
          unit={unit}
          tone={tone}
          caption={caption}
        />
      </div>
    </section>
  )
}

/**
 * Render the objective cards.
 * @param props the engine comparison and the model for labels, units and directions
 * @returns one card per objective, or null when the model declares none
 */
export function ObjectiveCards({ comparison, model }: ObjectiveCardsProps) {
  if (comparison.objectives.length === 0) return null
  return (
    <div className="be-stack">
      {comparison.objectives.map((item) => (
        <Card
          key={item.objectiveId}
          item={item}
          objective={model?.objectives.find((objective) => objective.id === item.objectiveId)}
          model={model}
        />
      ))}
    </div>
  )
}
