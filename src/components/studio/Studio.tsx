/**
 * Studio: the application frame once a person has left the landing page.
 *
 * What: wraps the active stage in `AppShell` with the document bar and engine badge in the
 * header, and works out each stage's status for the navigation.
 * Why: one place decides which screen shows. Stages that need a model show a calm empty state
 * until one is loaded; the Oracle (to load one) and the Ledger (to read the method) never wait.
 * The shell moves keyboard focus to the main region after every stage change.
 */
import { useStudio } from '../../app/state/studioContext.ts'
import type { StageId } from '../../app/stages.ts'
import { t } from '../../app/strings.ts'
import { ExplorerStage } from '../explorer/ExplorerStage.tsx'
import { AppShell } from '../layout/AppShell.tsx'
import type { StageStatus } from '../layout/StageNav.tsx'
import { MethodStage } from '../method/MethodStage.tsx'
import { OracleStage } from '../oracle/OracleStage.tsx'
import { FuturesStage } from '../futures/FuturesStage.tsx'
import { RealitiesStage } from '../realities/RealitiesStage.tsx'
import { WeaverStage } from '../weaver/WeaverStage.tsx'
import { Button, EmptyState, StageHeader } from '../ui/index.ts'
import { DocumentBar } from './DocumentBar.tsx'
import { EngineBadge } from './EngineBadge.tsx'
import { StageBoundary } from './StageBoundary.tsx'
import './studio.css'

/** Stages that work without a loaded model. */
const OPEN_STAGES: readonly StageId[] = ['oracle', 'method']

/**
 * Render the studio frame and the active stage.
 * @returns the shell with the current stage inside
 */
export function Studio() {
  const { state, engine, actions } = useStudio()
  const hasModel = state.document !== null

  const stageStatus: Partial<Record<StageId, StageStatus>> = {}
  for (const stage of ['web', 'realities', 'futures', 'weaver'] as const) {
    stageStatus[stage] = hasModel ? 'ready' : 'locked'
  }

  const waiting = !hasModel && !OPEN_STAGES.includes(state.stage)

  return (
    <AppShell
      activeStage={state.stage}
      onStageChange={actions.openStage}
      stageStatus={stageStatus}
      headerSlot={<DocumentBar />}
      engineBadge={<EngineBadge engine={engine} />}
      onHome={actions.goHome}
    >
      {waiting ? (
        <>
          <StageHeader stage={state.stage} />
          <EmptyState
            title={t('studio.empty.title')}
            body={t('studio.empty.body')}
            action={<Button variant="primary" onClick={() => actions.openStage('oracle')}>{t('studio.empty.action')}</Button>}
          />
        </>
      ) : (
        <StageBoundary resetKey={`${state.stage}:${state.document?.text.length ?? 0}`}>
          <ActiveStage stage={state.stage} />
        </StageBoundary>
      )}
    </AppShell>
  )
}

/** Pick the component for a stage. */
function ActiveStage({ stage }: { readonly stage: StageId }) {
  switch (stage) {
    case 'oracle':
      return <OracleStage />
    case 'web':
      return <ExplorerStage />
    case 'realities':
      return <RealitiesStage />
    case 'futures':
      return <FuturesStage />
    case 'weaver':
      return <WeaverStage />
    case 'method':
      return <MethodStage />
  }
}
