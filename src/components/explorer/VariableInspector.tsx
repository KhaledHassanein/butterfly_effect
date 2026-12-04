/**
 * VariableInspector: everything the model says about one variable.
 *
 * What: label, id, type, unit, description, the source as an assumption callout, bounds, the
 * authored distribution (with an edit form) for a parameter, the printed equation (and initial
 * value for a state), and the dependency lists.
 * Why: every number a result depends on starts as an assumption somewhere. Showing source and
 * note next to the number keeps the assumption visible. All values are shown as written; the
 * inspector evaluates nothing.
 */
import type { Variable } from '../../app/engine/contract.ts'
import { useStudio } from '../../app/state/studioContext.ts'
import { formatQuantity } from '../../app/view/format.ts'
import { t } from '../../app/strings.ts'
import { Badge, Callout, EmptyState, Panel } from '../ui/index.ts'
import {
  describeBounds,
  describeDistribution,
  numberOf,
  safeFormatExpr,
  sourceKindText,
  textOf,
  unitText,
} from './explorerFormat.ts'
import { ParameterEditor } from './ParameterEditor.tsx'
import { RelationsList } from './RelationsList.tsx'

export interface VariableInspectorProps {
  /** The variable to show, or null when none is selected. */
  readonly variable: Variable | null
  /** True when an id is selected but no longer exists in the model. */
  readonly missing: boolean
}

/**
 * Render the inspector panel.
 * @param props the selected variable (or null) and whether the selection has gone missing
 * @returns the panel
 */
export function VariableInspector({ variable, missing }: VariableInspectorProps) {
  const { state, actions } = useStudio()

  if (!variable) {
    return (
      <Panel title={t('explorer.inspector.title')} className="explorer-inspector">
        {missing ? (
          <p className="explorer-muted">{t('explorer.inspector.missing')}</p>
        ) : (
          <EmptyState title={t('explorer.inspector.title')} body={t('explorer.inspector.none')} />
        )}
      </Panel>
    )
  }

  const equation = variable.type === 'parameter' ? null : safeFormatExpr(variable.expr)
  const note = textOf(variable.source?.note)
  const initial = variable.type === 'state' ? numberOf(variable.initial) : undefined

  return (
    <Panel title={textOf(variable.label) || variable.id} className="explorer-inspector" as="aside">
      <div className="be-stack">
        <dl className="explorer-facts">
          <div>
            <dt>{t('explorer.inspector.id')}</dt>
            <dd>
              <code>{variable.id}</code>
            </dd>
          </div>
          <div>
            <dt>{t('explorer.inspector.type')}</dt>
            <dd>
              <Badge tone={variable.type === 'state' ? 'violet' : 'neutral'}>{t(`explorer.type.${variable.type}`)}</Badge>
            </dd>
          </div>
          <div>
            <dt>{t('explorer.inspector.unit')}</dt>
            <dd>{unitText(variable)}</dd>
          </div>
          <div>
            <dt>{t('explorer.inspector.bounds')}</dt>
            <dd>{describeBounds(variable)}</dd>
          </div>
        </dl>

        <p>{textOf(variable.description) || <span className="explorer-muted">{t('explorer.inspector.noDescription')}</span>}</p>

        <Callout tone="assumption" title={t('explorer.inspector.source')}>
          <p>{t('explorer.inspector.sourceKind', { kind: sourceKindText(variable) || '—' })}</p>
          <p>{note || t('explorer.inspector.noNote')}</p>
        </Callout>

        {variable.type === 'parameter' && (
          <section className="be-stack" aria-label={t('explorer.dist.title')}>
            <h4 className="explorer-subtitle">{t('explorer.dist.title')}</h4>
            <p className="explorer-value">{describeDistribution(variable.distribution)}</p>
            <p className="explorer-muted">{t('explorer.dist.note')}</p>
            <ParameterEditor key={`${variable.id}:${JSON.stringify(variable.distribution)}`} parameter={variable} />
          </section>
        )}

        {variable.type !== 'parameter' && (
          <section className="be-stack" aria-label={t('explorer.equation.title')}>
            <h4 className="explorer-subtitle">{t('explorer.equation.title')}</h4>
            {equation === null ? (
              <p className="explorer-muted">{t('explorer.equation.unreadable')}</p>
            ) : (
              <pre className="explorer-equation">
                <code>{`${variable.id} = ${equation}`}</code>
              </pre>
            )}
            {variable.type === 'state' && (
              <p className="explorer-value">
                {t('explorer.equation.initial')} <code>{formatQuantity(initial)}</code>
              </p>
            )}
            <p className="explorer-muted">
              {t(variable.type === 'state' ? 'explorer.equation.stateNote' : 'explorer.equation.derivedNote')}
            </p>
          </section>
        )}

        <section className="be-stack" aria-label={t('explorer.relations.title')}>
          <h4 className="explorer-subtitle">{t('explorer.relations.title')}</h4>
          <RelationsList variableId={variable.id} graph={state.graph} onInspect={actions.inspectVariable} />
        </section>
      </div>
    </Panel>
  )
}
