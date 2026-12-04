/**
 * Scenario selection, model import, validation report and studio shell copy.
 * Part of the keyed string catalogue merged by src/app/strings.ts. Keys are dotted, values are full English sentences.
 *
 * Why: the Oracle is where a model enters the studio, so its wording must be exact about what has and
 * has not been checked. Keys start with `oracle.` (scenario, import, report) or `studio.` (header bar,
 * engine badge, empty state, "this build" panel). No value contains a result or a sample number.
 */
export const ORACLE_STRINGS = {
  // ---- Studio shell: document bar
  'studio.doc.label': 'Loaded model',
  'studio.doc.untitled': 'Untitled model',
  'studio.doc.sourceExample': 'Example scenario',
  'studio.doc.sourceImport': 'Imported file {name}',
  'studio.doc.sourceSaved': 'Saved copy {name}',
  'studio.doc.edited': 'Edited',
  'studio.doc.edited.title':
    'You changed an assumption inside the studio. The original file or example is unchanged.',
  'studio.doc.status.unavailable': 'Not validated',
  'studio.doc.status.unavailable.title':
    'The calculation engine is not part of this build, so this model has not been checked against its rules. It is shown as written.',
  'studio.doc.status.invalid': 'Invalid',
  'studio.doc.status.invalid.title': 'The engine rejected this model. See the validation report in The Oracle.',
  'studio.doc.status.valid': 'Valid',
  'studio.doc.status.valid.title': 'The engine checked this model against its rules and accepted it.',
  'studio.doc.status.none': 'Not readable',
  'studio.doc.status.none.title': 'The loaded text could not be read as a model.',
  'studio.doc.fingerprint': 'Fingerprint {value}',
  'studio.doc.fingerprint.title': 'Short form of the model fingerprint. The full value is in the validation report.',
  'studio.doc.export': 'Export model as JSON',
  'studio.doc.save': 'Save a copy in this browser',
  'studio.doc.close': 'Close this model',
  'studio.doc.saved': 'Saved in this browser.',
  'studio.doc.saveFailed': 'The browser refused to save. Its storage may be full or blocked.',
  'studio.doc.exportName': 'model',

  // ---- Studio shell: engine badge
  'studio.engine.title.available': 'Every analysis in this studio is backed by the calculation engine.',
  'studio.engine.title.partial':
    'Some analyses are backed by the calculation engine. The ones that are not show an unavailable message instead of numbers.',
  'studio.engine.title.unavailable':
    'The calculation engine is not part of this build. Nothing is calculated; analyses show an unavailable message instead of numbers.',
  'studio.engine.missing': 'Not available: {list}',

  // ---- Studio shell: no model loaded
  'studio.empty.title': 'No model is loaded',
  'studio.empty.body': 'Open the example scenario or import a model in The Oracle first.',
  'studio.empty.action': 'Go to The Oracle',

  // ---- Engine capabilities (also used by the Ledger "this build" panel)
  'studio.cap.validate': 'Model validation',
  'studio.cap.selection': 'Selection checking',
  'studio.cap.simulate': 'Simulation',
  'studio.cap.compare': 'Baseline versus intervention',
  'studio.cap.graph': 'Dependency graph',
  'studio.cap.monteCarlo': 'Seeded Monte Carlo',
  'studio.cap.optimize': 'Budget-constrained search',
  'studio.build.title': 'This build',
  'studio.build.lede':
    'What the calculation engine in this copy of the studio can do right now. This list is read from the build itself, not written by hand.',
  'studio.build.available': 'Available',
  'studio.build.unavailable': 'Not available',
  'studio.build.table': 'Engine capabilities of this build',
  'studio.build.colCapability': 'Capability',
  'studio.build.colStatus': 'Status',
  'studio.build.status': 'Engine status',

  // ---- Oracle: scenario cards
  'oracle.cards.title': 'Example scenarios',
  'oracle.cards.lede': 'Each example is an ordinary model file. It goes through the same checks as a file you import.',
  'oracle.card.decision': 'Decision question',
  'oracle.card.open': 'Open this scenario',
  'oracle.card.opened': 'Currently loaded',

  // ---- Oracle: import
  'oracle.import.title': 'Import a model',
  'oracle.import.lede':
    'Choose a model file in JSON format, drop it here, or paste its text. Nothing is uploaded; the file stays in this browser.',
  'oracle.import.drop': 'Drop a model file here',
  'oracle.import.dropActive': 'Release to load this file',
  'oracle.import.choose': 'Choose a file',
  'oracle.import.paste.label': 'Or paste model JSON',
  'oracle.import.paste.hint': 'The text is read exactly as pasted.',
  'oracle.import.paste.button': 'Load pasted text',
  'oracle.import.pasteName': 'pasted-model.json',
  'oracle.import.tooLarge':
    'That file is larger than {limit} MB, so it was not read. Models this studio accepts are much smaller; check that it is the right file.',
  'oracle.import.readError': 'The browser could not read that file. Try choosing it again.',
  'oracle.import.empty': 'There is no text to load. Paste the model JSON first.',
  'oracle.import.multiple': 'Several files were dropped. Only the first one was loaded.',

  // ---- Oracle: saved documents
  'oracle.saved.title': 'Saved in this browser',
  'oracle.saved.lede': 'Copies you saved on this device. They are not sent anywhere.',
  'oracle.saved.empty': 'Nothing saved yet. Use the save button in the header bar after loading a model.',
  'oracle.saved.open': 'Open',
  'oracle.saved.delete': 'Delete',
  'oracle.saved.openLabel': 'Open saved copy {name}',
  'oracle.saved.deleteLabel': 'Delete saved copy {name}',
  'oracle.saved.savedAt': 'Saved {date}',
  'oracle.saved.list': 'Saved copies',

  // ---- Oracle: validation report
  'oracle.report.title': 'Validation report',
  'oracle.report.none.title': 'No model loaded',
  'oracle.report.none.body': 'Open an example or import a model. This report then says what the engine found.',
  'oracle.report.syntax.title': 'The text is not valid JSON',
  'oracle.report.syntax.body':
    'The file could not be read at all, so no model was loaded. Fix the syntax error and import the file again.',
  'oracle.report.syntax.detail': 'Message from the browser',
  'oracle.report.noOutline.title': 'The JSON does not look like a model',
  'oracle.report.noOutline.body':
    'The text is valid JSON, but it has no list of variables in the expected form, so nothing can be listed. Check the file against the model format.',
  'oracle.report.unavailable.title': 'Not validated: the engine is not available',
  'oracle.report.unavailable.body':
    'The calculation engine is not part of this build, so this model has not been checked against its rules. The counts below are read from the file as written. They are not a validation result, and no equation has been evaluated.',
  'oracle.report.asWritten': 'As written, not validated',
  'oracle.report.invalid.title': 'The model did not pass validation',
  'oracle.report.invalid.body': 'The engine reported the problem below. Fix it in the file and import it again.',
  'oracle.report.valid.title': 'The model passed validation',
  'oracle.report.valid.body':
    'This means the model obeys the engine\'s rules. It does not mean the model matches the real world.',
  'oracle.report.fingerprint': 'Model fingerprint',
  'oracle.report.counts': 'What the model contains',
  'oracle.report.warnings': 'Warnings found while loading',
  'oracle.report.noWarnings': 'No warnings were found while loading.',
  'oracle.report.variables': 'Variables',
  'oracle.report.parameters': 'Parameters',
  'oracle.report.states': 'States',
  'oracle.report.derived': 'Derived',
  'oracle.report.interventions': 'Interventions',
  'oracle.report.objectives': 'Objectives',
  'oracle.report.constraints': 'Constraints',
  'oracle.report.horizon': 'Horizon (steps)',
  'oracle.report.timeStep': 'Time step',
  'oracle.report.timeStepValue': '{value} {unit}',
  'oracle.report.next': 'Continue to Web of Fate',
} as const
