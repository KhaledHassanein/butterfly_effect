/**
 * OracleStage: choose or import a model and read what was found.
 *
 * What: composes the validation report, the example scenario cards, the import panel and the
 * saved copies. On wide screens the report sits beside the inputs.
 * Why: loading a model and seeing its verdict belong on one screen. The report comes first in
 * reading order so a screen-reader user hears the outcome of a load without hunting for it.
 */
import { StageHeader } from '../ui/index.ts'
import { ImportPanel } from './ImportPanel.tsx'
import { SavedDocuments } from './SavedDocuments.tsx'
import { ScenarioCards } from './ScenarioCards.tsx'
import { ValidationReport } from './ValidationReport.tsx'
import './oracle.css'

/**
 * Render the Oracle stage.
 * @returns the stage content
 */
export function OracleStage() {
  return (
    <>
      <StageHeader stage="oracle" />
      <div className="oracle-layout">
        <div className="oracle-layout__report">
          <ValidationReport />
        </div>
        <div className="oracle-layout__inputs be-stack">
          <ScenarioCards />
          <ImportPanel />
          <SavedDocuments />
        </div>
      </div>
    </>
  )
}
