/**
 * InterventionsTab: the model's interventions, objectives and constraints exactly as written.
 *
 * What: three tables. Interventions show label, target parameter, value, start, duration and
 * cost (integer cents shown in currency units). Objectives and constraints show their fields
 * and a plain sentence for each rule.
 * Why: choices, goals and limits are part of the model's assumptions. Nothing here is a result,
 * and nothing is summed or combined: each row is one entry from the document.
 */
import type { Constraint, Intervention, Model, Objective } from '../../app/engine/contract.ts'
import { formatCents, formatQuantity } from '../../app/view/format.ts'
import { t } from '../../app/strings.ts'
import { Badge, DataTable, Panel, type DataTableColumn } from '../ui/index.ts'
import { numberOf, textOf } from './explorerFormat.ts'

const list = <T,>(value: readonly T[] | undefined): readonly T[] => (Array.isArray(value) ? value : [])

function aggregateText(aggregate: unknown): string {
  return aggregate === 'final' || aggregate === 'sum' || aggregate === 'max' || aggregate === 'mean'
    ? t(`explorer.aggregate.${aggregate}`)
    : '—'
}

/** One sentence for a constraint, with its numbers as written. */
function constraintText(constraint: Constraint): string {
  if (constraint.kind === 'budget') {
    return t('explorer.con.budget', { amount: formatCents(numberOf(constraint.maxCents)) })
  }
  const params = {
    aggregate: aggregateText(constraint.aggregate),
    variable: textOf(constraint.variable),
    min: formatQuantity(numberOf(constraint.min)),
    max: formatQuantity(numberOf(constraint.max)),
  }
  const min = numberOf(constraint.min) !== undefined
  const max = numberOf(constraint.max) !== undefined
  if (min && max) return t('explorer.con.metricBetween', params)
  if (min) return t('explorer.con.metricMin', params)
  if (max) return t('explorer.con.metricMax', params)
  return t('explorer.con.metricNone', params)
}

const optionalCell = (value: unknown) => (numberOf(value) === undefined ? t('explorer.iv.notSet') : formatQuantity(numberOf(value)))

const INTERVENTION_COLUMNS: readonly DataTableColumn<Intervention>[] = [
  { key: 'label', header: t('explorer.iv.col.label'), render: (row) => textOf(row.label) || <code>{textOf(row.id)}</code> },
  { key: 'target', header: t('explorer.iv.col.target'), render: (row) => <code>{textOf(row.target)}</code> },
  { key: 'value', header: t('explorer.iv.col.value'), align: 'end', render: (row) => formatQuantity(numberOf(row.value)) },
  { key: 'start', header: t('explorer.iv.col.start'), align: 'end', render: (row) => optionalCell(row.start) },
  { key: 'duration', header: t('explorer.iv.col.duration'), align: 'end', render: (row) => optionalCell(row.duration) },
  { key: 'cost', header: t('explorer.iv.col.cost'), align: 'end', render: (row) => formatCents(numberOf(row.costCents)) },
]

const OBJECTIVE_COLUMNS: readonly DataTableColumn<Objective>[] = [
  { key: 'id', header: t('explorer.obj.col.id'), render: (row) => <code>{textOf(row.id)}</code> },
  { key: 'variable', header: t('explorer.obj.col.variable'), render: (row) => <code>{textOf(row.variable)}</code> },
  { key: 'aggregate', header: t('explorer.obj.col.aggregate'), render: (row) => aggregateText(row.aggregate) },
  {
    key: 'direction',
    header: t('explorer.obj.col.direction'),
    render: (row) =>
      row.direction === 'minimize' || row.direction === 'maximize' ? (
        <Badge tone="amber">{t(`explorer.direction.${row.direction}`)}</Badge>
      ) : (
        '—'
      ),
  },
]

const CONSTRAINT_COLUMNS: readonly DataTableColumn<Constraint>[] = [
  {
    key: 'kind',
    header: t('explorer.con.col.kind'),
    render: (row) => (row.kind === 'budget' || row.kind === 'metricBound' ? t(`explorer.con.kind.${row.kind}`) : '—'),
  },
  { key: 'detail', header: t('explorer.con.col.detail'), render: constraintText },
]

/**
 * Render the interventions, objectives and constraints tables.
 * @param props the model as written (validated or not)
 * @returns three panels of tables
 */
export function InterventionsTab({ model }: { readonly model: Model }) {
  return (
    <div className="be-stack">
      <Panel title={t('explorer.iv.title')} subtitle={t('explorer.iv.lede')} tone="sunken">
        <DataTable
          caption={t('explorer.iv.caption')}
          columns={INTERVENTION_COLUMNS}
          rows={list(model.interventions)}
          rowKey={(row) => textOf(row.id)}
          emptyText={t('explorer.iv.empty')}
        />
      </Panel>
      <Panel title={t('explorer.obj.title')} tone="sunken">
        <DataTable
          caption={t('explorer.obj.caption')}
          columns={OBJECTIVE_COLUMNS}
          rows={list(model.objectives)}
          rowKey={(row) => textOf(row.id)}
          emptyText={t('explorer.obj.empty')}
        />
      </Panel>
      <Panel title={t('explorer.con.title')} tone="sunken">
        <DataTable
          caption={t('explorer.con.caption')}
          columns={CONSTRAINT_COLUMNS}
          rows={list(model.constraints)}
          rowKey={(row) => JSON.stringify(row)}
          emptyText={t('explorer.con.empty')}
        />
      </Panel>
    </div>
  )
}
