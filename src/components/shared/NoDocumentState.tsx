/**
 * NoDocumentState: shown by a workspace when no model document is loaded at all.
 *
 * Why: every workspace needs the same "go and choose a scenario first" next step.
 */
import { t } from '../../app/strings.ts'
import { Button, EmptyState } from '../ui/index.ts'

export interface NoDocumentStateProps {
  readonly onGoToOracle: () => void
}

/**
 * Render the no-model empty state with a button to The Oracle.
 * @param props handler that opens the Oracle stage
 * @returns the empty state
 */
export function NoDocumentState({ onGoToOracle }: NoDocumentStateProps) {
  return (
    <EmptyState
      title={t('shared.empty.noModelTitle')}
      body={t('shared.empty.noModelBody')}
      action={
        <Button variant="primary" onClick={onGoToOracle}>
          {t('shared.empty.goToOracle')}
        </Button>
      }
    />
  )
}
