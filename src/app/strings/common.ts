/**
 * Shared interface wording: buttons, statuses, units, unavailable states.
 * Part of the keyed string catalogue merged by src/app/strings.ts. Keys are dotted, values are full English sentences.
 *
 * Why: every shared component (shell, panels, states, tables) takes its text from here,
 * so wording stays consistent and the app can be translated without touching components.
 */
export const COMMON_STRINGS = {
  // Calculation engine status (shown in the header and on the landing page)
  'common.engine.label': 'Calculation engine',
  'common.engine.available': 'Engine ready',
  'common.engine.partial': 'Engine partly ready',
  'common.engine.unavailable': 'Engine not built yet',
  'common.engine.unavailableReason':
    'The calculation engine is being built separately and is not part of this build yet. Nothing on this screen is calculated until it is.',

  // The honest "not available" state
  'common.unavailable.title': 'This analysis is not available yet',
  'common.unavailable.noNumbers':
    'No numbers or charts are shown here because none have been calculated.',
  'common.notValidated':
    'A scenario explorer, not a validated predictor. Every result depends on the stated assumptions of the model.',
  'common.conditional': 'Results are conditional on the assumptions of this model.',

  // Actions
  'common.run': 'Run',
  'common.cancel': 'Cancel',
  'common.reset': 'Reset',
  'common.export': 'Export',
  'common.import': 'Import',
  'common.close': 'Close',
  'common.back': 'Back',
  'common.home': 'Home',
  'common.retry': 'Try again',
  'common.openExample': 'Open the example scenario',
  'common.showDetails': 'Show details',
  'common.hideDetails': 'Hide details',

  // Status and progress
  'common.loading': 'Loading',
  'common.running': 'Running',
  'common.progress': '{completed} of {total}',
  'common.progress.label': 'Progress',
  'common.ready': 'Ready',
  'common.errorCode': 'Error code {code}',
  'common.provenance': 'How this result was produced',
  'common.provenance.fingerprint': 'Model fingerprint',

  // Vocabulary used by several screens
  'common.baseline': 'Baseline',
  'common.scenario': 'Scenario',
  'common.intervention': 'Intervention',
  'common.interventions': 'Interventions',
  'common.seed': 'Seed',
  'common.runs': 'Runs',
  'common.budget': 'Budget',
  'common.cost': 'Cost',
  'common.none': 'None',
  'common.unit.cents': 'cents',

  // Shell and accessibility
  'common.skipToMain': 'Skip to main content',
  'common.decorative': 'Decorative image, not analysis output.',
  'common.nav.stages': 'Studio stages',
  'common.nav.goHome': 'Back to the start page',
  'common.model.none': 'No model loaded',
  'common.stage.status.ready': 'ready',
  'common.stage.status.locked': 'locked until a model is loaded',
  'common.stage.status.attention': 'needs attention',
  'common.table.empty': 'There is nothing to show yet.',
  'common.callout.info': 'Note',
  'common.callout.assumption': 'Assumption',
  'common.callout.warning': 'Warning',
  'common.callout.error': 'Error',
  'common.callout.success': 'Success',
} as const
