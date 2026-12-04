/**
 * RankingTables: the engine's ranking of feasible candidates and the list of rejected ones.
 *
 * What: a ranking table in the engine's own `ranking` order (position is the order given),
 * with objective value and, under Monte Carlo scoring, the simulated 5th to 95th percentile
 * range; and a table of rejected candidates with the reason in words plus the engine's
 * `rejectedCounts`.
 * Why: the table is the keyboard route to the frontier chart's points and shows every
 * number exactly. Nothing is sorted or ranked here; very long lists are cut for display and
 * say so (the CSV export has them all).
 */
import type { CandidateRecord, Model, OptimizationResult, RejectionReason } from '../../app/engine/contract.ts'
import { t, tDynamic } from '../../app/strings.ts'
import { formatCents, formatCount, formatQuantity } from '../../app/view/format.ts'
import { DataTable, Panel } from '../ui/index.ts'
import { interventionNames, TABLE_ROWS_SHOWN } from './optimizerRules.ts'
import './weaver.css'

interface RankedRow {
  readonly position: number
  readonly record: CandidateRecord
}

export interface RankingTablesProps {
  readonly result: OptimizationResult
  readonly model: Model
  readonly highlightedIndex: number | undefined
  readonly onHighlight: (index: number) => void
}

/** Words for a rejection reason; an unknown reason falls back to the generic message. */
function reasonText(reason: RejectionReason | undefined): string {
  return reason === undefined ? t('error.unknown') : tDynamic(`weaver.reason.${reason}`, 'error.unknown')
}

/**
 * Render the ranking and rejected-candidate tables.
 * @param props the engine result, the model, the highlighted candidate index and its setter
 * @returns the two panels
 */
export function RankingTables({ result, model, highlightedIndex, onHighlight }: RankingTablesProps) {
  const byIndex = new Map(result.candidates.map((record) => [record.index, record]))
  const ranked: RankedRow[] = result.ranking.flatMap((index, position) => {
    const record = byIndex.get(index)
    return record ? [{ position: position + 1, record }] : []
  })
  const rejected = result.candidates.filter((record) => record.status === 'rejected')
  const hasSpread = ranked.some((row) => row.record.spread !== undefined)
  const countEntries = Object.entries(result.rejectedCounts) as [RejectionReason, number][]

  return (
    <>
      <Panel title={t('weaver.ranking.title')}>
        <div className="be-stack">
          <DataTable
            caption={t('weaver.ranking.caption')}
            rows={ranked.slice(0, TABLE_ROWS_SHOWN)}
            rowKey={(row) => String(row.record.index)}
            onRowSelect={(row) => onHighlight(row.record.index)}
            {...(highlightedIndex === undefined ? {} : { selectedKey: String(highlightedIndex) })}
            emptyText={t('weaver.ranking.empty')}
            columns={[
              { key: 'rank', header: t('weaver.ranking.position'), render: (row) => row.position },
              { key: 'candidate', header: t('weaver.ranking.candidate'), render: (row) => row.record.index },
              { key: 'interventions', header: t('weaver.ranking.interventions'), render: (row) => interventionNames(model, row.record.interventionIds) },
              { key: 'cost', header: t('weaver.ranking.cost'), align: 'end', render: (row) => formatCents(row.record.costCents) },
              { key: 'objective', header: t('weaver.ranking.objective'), align: 'end', render: (row) => formatQuantity(row.record.objective) },
              ...(hasSpread
                ? [
                    {
                      key: 'spread',
                      header: t('weaver.ranking.spread'),
                      align: 'end' as const,
                      render: (row: RankedRow) =>
                        row.record.spread
                          ? t('weaver.ranking.spreadValue', {
                              low: formatQuantity(row.record.spread.p05),
                              high: formatQuantity(row.record.spread.p95),
                            })
                          : '—',
                    },
                  ]
                : []),
            ]}
          />
          {ranked.length > TABLE_ROWS_SHOWN && (
            <p className="be-prose">
              {t('weaver.ranking.truncated', { shown: formatCount(TABLE_ROWS_SHOWN), total: formatCount(ranked.length) })}
            </p>
          )}
        </div>
      </Panel>
      <Panel title={t('weaver.rejected.title')}>
        <div className="be-stack">
          {countEntries.length > 0 && (
            <div>
              <p className="be-stat__label">{t('weaver.rejected.counts')}</p>
              <ul className="be-list">
                {countEntries.map(([reason, count]) => (
                  <li key={reason}>
                    {reasonText(reason)}: <span className="be-numeric">{formatCount(count)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <DataTable
            caption={t('weaver.rejected.caption')}
            rows={rejected.slice(0, TABLE_ROWS_SHOWN)}
            rowKey={(row) => String(row.index)}
            emptyText={t('weaver.rejected.empty')}
            columns={[
              { key: 'candidate', header: t('weaver.rejected.candidate'), render: (row) => row.index },
              { key: 'interventions', header: t('weaver.rejected.interventions'), render: (row) => interventionNames(model, row.interventionIds) },
              { key: 'cost', header: t('weaver.rejected.cost'), align: 'end', render: (row) => formatCents(row.costCents) },
              { key: 'reason', header: t('weaver.rejected.reason'), render: (row) => reasonText(row.reason) },
            ]}
          />
          {rejected.length > TABLE_ROWS_SHOWN && (
            <p className="be-prose">
              {t('weaver.rejected.truncated', { shown: formatCount(TABLE_ROWS_SHOWN), total: formatCount(rejected.length) })}
            </p>
          )}
        </div>
      </Panel>
    </>
  )
}
