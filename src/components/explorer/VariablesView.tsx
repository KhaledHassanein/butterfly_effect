/**
 * VariablesView: the searchable list of variables beside the variable inspector.
 *
 * What: a search box, type filter chips with counts, a table of id, label, type, unit and
 * source, and the inspector for the selected row.
 * Why: a model has many variables, and finding one must be quick. Filtering and sorting here
 * are display only: the rows are the document's own variables, unchanged. The chip counts are
 * counts of rows, not model quantities.
 */
import { useId, useMemo, useState } from 'react'
import type { Variable, VariableType } from '../../app/engine/contract.ts'
import { useStudio } from '../../app/state/studioContext.ts'
import { displayModel } from '../../app/state/studioState.ts'
import { formatCount } from '../../app/view/format.ts'
import { t } from '../../app/strings.ts'
import { Badge, Button, DataTable, Field, type DataTableColumn } from '../ui/index.ts'
import { sourceKindText, textOf, unitText } from './explorerFormat.ts'
import { VariableInspector } from './VariableInspector.tsx'

const TYPES: readonly VariableType[] = ['parameter', 'state', 'derived']
type Filter = 'all' | VariableType

/**
 * Render the variables list and inspector.
 * @returns the two-part view
 */
export function VariablesView() {
  const { state, actions } = useStudio()
  const searchId = useId()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')

  const variables = useMemo<readonly Variable[]>(() => displayModel(state)?.variables ?? [], [state])
  const counts = useMemo(() => {
    const byType: Record<VariableType, number> = { parameter: 0, state: 0, derived: 0 }
    for (const variable of variables) byType[variable.type] += 1
    return byType
  }, [variables])

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return variables.filter((variable) => {
      if (filter !== 'all' && variable.type !== filter) return false
      if (needle === '') return true
      return [variable.id, textOf(variable.label), textOf(variable.unit)].some((text) => text.toLowerCase().includes(needle))
    })
  }, [variables, query, filter])

  const columns: readonly DataTableColumn<Variable>[] = [
    { key: 'id', header: t('explorer.col.id'), render: (row) => <code>{row.id}</code> },
    { key: 'label', header: t('explorer.col.label'), render: (row) => textOf(row.label) },
    {
      key: 'type',
      header: t('explorer.col.type'),
      render: (row) => <Badge tone={row.type === 'state' ? 'violet' : 'neutral'}>{t(`explorer.type.${row.type}`)}</Badge>,
    },
    { key: 'unit', header: t('explorer.col.unit'), render: (row) => unitText(row) },
    { key: 'source', header: t('explorer.col.source'), render: (row) => sourceKindText(row) },
  ]

  const inspectedId = state.inspectedVariableId
  const inspected = variables.find((variable) => variable.id === inspectedId) ?? null

  return (
    <div className="explorer-split">
      <div className="be-stack explorer-split__list">
        <Field label={t('explorer.vars.search')} hint={t('explorer.vars.searchHint')} htmlFor={searchId}>
          <input
            id={searchId}
            className="be-input"
            type="search"
            value={query}
            aria-describedby={`${searchId}-hint`}
            onChange={(event) => setQuery(event.target.value)}
          />
        </Field>
        <div className="be-row" role="group" aria-label={t('explorer.vars.filter')}>
          <Button size="sm" variant={filter === 'all' ? 'primary' : 'secondary'} aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
            {t('explorer.vars.filterAll', { count: formatCount(variables.length) })}
          </Button>
          {TYPES.map((type) => (
            <Button
              key={type}
              size="sm"
              variant={filter === type ? 'primary' : 'secondary'}
              aria-pressed={filter === type}
              onClick={() => setFilter(type)}
            >
              {t('explorer.vars.filterType', { type: t(`explorer.type.${type}`), count: formatCount(counts[type]) })}
            </Button>
          ))}
        </div>
        <p className="explorer-muted" role="status">
          {t('explorer.vars.shown', { shown: formatCount(rows.length), total: formatCount(variables.length) })}
        </p>
        <DataTable
          caption={t('explorer.vars.caption')}
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          selectedKey={inspectedId ?? undefined}
          onRowSelect={(row) => actions.inspectVariable(row.id)}
          emptyText={t('explorer.vars.empty')}
        />
      </div>
      <VariableInspector variable={inspected} missing={inspectedId !== null && inspected === null} />
    </div>
  )
}
