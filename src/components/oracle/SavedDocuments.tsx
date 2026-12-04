/**
 * SavedDocuments: the model copies saved in this browser.
 *
 * What: lists saved documents (newest first) with the saved date, and lets the user open or
 * delete each one. Dates are formatted with `Intl.DateTimeFormat`.
 * Why: lets a person return to a model without a file or an account. Only the model text is
 * stored, never a result. The list is re-read from storage on every render so a copy saved
 * from the header bar appears when this stage is next shown.
 */
import { useReducer } from 'react'
import { useStudio } from '../../app/state/studioContext.ts'
import { t } from '../../app/strings.ts'
import { Button, Panel } from '../ui/index.ts'

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

/** Format an ISO time; falls back to the stored text if it is not a valid date. */
function formatSavedAt(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : dateFormat.format(date)
}

/**
 * Render the saved documents panel.
 * @returns the panel with an empty message or one row per saved copy
 */
export function SavedDocuments() {
  const { actions } = useStudio()
  const [, refresh] = useReducer((count: number) => count + 1, 0)
  const saved = actions.listSaved()

  return (
    <Panel title={t('oracle.saved.title')} subtitle={t('oracle.saved.lede')}>
      {saved.length === 0 ? (
        <p className="oracle-muted">{t('oracle.saved.empty')}</p>
      ) : (
        <ul className="oracle-saved" aria-label={t('oracle.saved.list')}>
          {saved.map((entry) => (
            <li key={entry.id} className="oracle-saved__row">
              <div className="oracle-saved__text">
                <strong>{entry.name}</strong>
                <span className="oracle-muted">{t('oracle.saved.savedAt', { date: formatSavedAt(entry.savedAt) })}</span>
              </div>
              <div className="be-row">
                <Button
                  size="sm"
                  aria-label={t('oracle.saved.openLabel', { name: entry.name })}
                  onClick={() => actions.loadText(entry.text, { kind: 'saved', savedId: entry.id, name: entry.name })}
                >
                  {t('oracle.saved.open')}
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  aria-label={t('oracle.saved.deleteLabel', { name: entry.name })}
                  onClick={() => {
                    actions.deleteSaved(entry.id)
                    refresh()
                  }}
                >
                  {t('oracle.saved.delete')}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
