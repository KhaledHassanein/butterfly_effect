/**
 * FailuresSection: failed and flagged runs, so nothing the study dropped is hidden.
 *
 * What: per scenario, the requested runs, the failed runs with a count by error code and
 * the first failures, and the runs that finished with a warning.
 * Why: failed runs are excluded from every statistic; reporting them keeps the study honest.
 * Everything shown is the engine's own `failedRuns` and `flaggedRuns`.
 */
import type { ScenarioStudy } from '../../app/engine/contract.ts'
import { t, tDynamic } from '../../app/strings.ts'
import { formatCount } from '../../app/view/format.ts'
import { DataTable, Panel } from '../ui/index.ts'
import { scenarioName } from './studyRules.ts'
import './futures.css'

export interface FailuresSectionProps {
  readonly scenarios: readonly ScenarioStudy[]
}

/** Render failed and flagged runs for every scenario of the study. */
export function FailuresSection({ scenarios }: FailuresSectionProps) {
  const none = t('futures.failures.none')
  return (
    <Panel title={t('futures.failures.title')} subtitle={t('futures.failures.note')}>
      <DataTable
        caption={t('futures.failures.caption')}
        rows={scenarios}
        rowKey={(row) => row.scenarioId}
        emptyText={t('common.table.empty')}
        columns={[
          { key: 'scenario', header: t('futures.summary.scenario'), render: (row) => scenarioName(row.scenarioId) },
          { key: 'requested', header: t('futures.failures.requested'), align: 'end', render: (row) => formatCount(row.requestedRuns) },
          { key: 'valid', header: t('futures.summary.validRuns'), align: 'end', render: (row) => formatCount(row.validRuns) },
          { key: 'failed', header: t('futures.failures.failed'), align: 'end', render: (row) => formatCount(row.failedRuns.total) },
          {
            key: 'byCode',
            header: t('futures.failures.byCode'),
            render: (row) => {
              const entries = Object.entries(row.failedRuns.byCode)
              return entries.length === 0 ? (
                none
              ) : (
                <ul className="be-list">
                  {entries.map(([code, count]) => (
                    <li key={code} title={tDynamic(`error.${code}`, 'error.unknown')}>
                      <code>{code}</code>: {formatCount(count)}
                    </li>
                  ))}
                </ul>
              )
            },
          },
          {
            key: 'first',
            header: t('futures.failures.first'),
            render: (row) =>
              row.failedRuns.firstFailures.length === 0
                ? none
                : row.failedRuns.firstFailures
                    .map((entry) => t('futures.failures.firstItem', { run: entry.run, code: entry.code }))
                    .join('; '),
          },
          { key: 'flagged', header: t('futures.failures.flagged'), align: 'end', render: (row) => formatCount(row.flaggedRuns.total) },
        ]}
      />
    </Panel>
  )
}
