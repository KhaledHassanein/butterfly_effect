/**
 * ExplorerStage (Web of Fate): look inside the loaded model.
 *
 * What: three tabs (variables with an inspector, the dependency graph, and interventions with
 * objectives and constraints). When the model is not validated, a visible notice says the
 * listing is the file as written.
 * Why: before running anything, a person should be able to read the assumptions. Nothing on
 * this stage is calculated here: the graph comes from the engine and everything else is the
 * document as written.
 */
import { useState } from 'react'
import { useStudio } from '../../app/state/studioContext.ts'
import { displayModel } from '../../app/state/studioState.ts'
import { t } from '../../app/strings.ts'
import { Badge, Button, Callout, EmptyState, StageHeader, TabPanel, Tabs } from '../ui/index.ts'
import { GraphTab } from './GraphTab.tsx'
import { InterventionsTab } from './InterventionsTab.tsx'
import { VariablesView } from './VariablesView.tsx'
import './explorer.css'

const TABS = [
  { id: 'variables', label: t('explorer.tab.variables') },
  { id: 'graph', label: t('explorer.tab.graph') },
  { id: 'interventions', label: t('explorer.tab.interventions') },
] as const

/**
 * Render the Web of Fate stage.
 * @returns the stage content
 */
export function ExplorerStage() {
  const { state, actions } = useStudio()
  const [active, setActive] = useState<string>(TABS[0].id)
  const model = displayModel(state)

  if (!model) {
    const unreadable = state.document !== null
    return (
      <>
        <StageHeader stage="web" />
        <EmptyState
          title={t(unreadable ? 'explorer.noOutline.title' : 'explorer.empty.title')}
          body={t(unreadable ? 'explorer.noOutline.body' : 'explorer.empty.body')}
          action={<Button variant="primary" onClick={() => actions.openStage('oracle')}>{t('explorer.empty.action')}</Button>}
        />
      </>
    )
  }

  const status = state.validation.status
  return (
    <>
      <StageHeader stage="web" actions={status === 'valid' ? undefined : <Badge tone={status === 'invalid' ? 'rose' : 'amber'}>{t(`studio.doc.status.${status === 'invalid' ? 'invalid' : 'unavailable'}`)}</Badge>} />
      {status === 'unavailable' && <Callout tone="warning" role="status">{t('explorer.outline.unavailable')}</Callout>}
      {status === 'invalid' && <Callout tone="warning" role="status">{t('explorer.outline.invalid')}</Callout>}
      <Tabs tabs={TABS} activeId={active} onChange={setActive} ariaLabel={t('explorer.tabs.aria')} />
      <TabPanel id="variables" activeId={active}>
        <VariablesView />
      </TabPanel>
      <TabPanel id="graph" activeId={active}>
        <GraphTab key={JSON.stringify(state.document?.source)} />
      </TabPanel>
      <TabPanel id="interventions" activeId={active}>
        <InterventionsTab model={model} />
      </TabPanel>
    </>
  )
}
