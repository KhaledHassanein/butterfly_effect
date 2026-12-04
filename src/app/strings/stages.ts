/**
 * Stage names (themed) and their plain-language subtitles.
 * Part of the keyed string catalogue merged by src/app/strings.ts. Keys are dotted, values are full English sentences.
 *
 * Why: each stage has a themed name for identity and a plain subtitle that is always
 * shown next to it, so no one has to decode the theme to know what a stage does.
 * `description` is the one-paragraph explanation at the top of the stage.
 */
export const STAGE_STRINGS = {
  'stage.oracle.name': 'The Oracle',
  'stage.oracle.subtitle': 'Choose a scenario',
  'stage.oracle.description':
    'Start here. Open the example scenario or import your own model file. The model is checked against its rules before anything is simulated, and any problem is reported with a code and a way to fix it.',

  'stage.web.name': 'Web of Fate',
  'stage.web.subtitle': 'Explore the model',
  'stage.web.description':
    'See the variables, the assumptions and the dependency graph. An arrow means that one variable\'s equation refers to another variable. It is not evidence that one thing causes the other.',

  'stage.realities.name': 'Parallel Realities',
  'stage.realities.subtitle': 'Compare choices over time',
  'stage.realities.description':
    'Pick interventions, which are what-if changes to one parameter each, and compare the baseline with the intervention over time. The comparison holds in this model only.',

  'stage.futures.name': 'Thousand Futures',
  'stage.futures.subtitle': 'Test the uncertainty',
  'stage.futures.description':
    'Repeat the simulation many times with seeded random draws for the uncertain parameters. The spread shown is the simulated 5th to 95th percentile range under the model\'s assumptions.',

  'stage.weaver.name': 'Fate Weaver',
  'stage.weaver.subtitle': 'Search within a budget',
  'stage.weaver.description':
    'Try every combination of the chosen interventions that fits the budget and report the best of those. It is the best among the combinations tried, not the best that could exist.',

  'stage.method.name': 'The Ledger',
  'stage.method.subtitle': 'Assumptions and limits',
  'stage.method.description':
    'Read what this tool is and is not, the assumptions behind every result, and how the numbers are produced.',

  'stage.eyebrow': 'Stage {position} of {total}',
} as const
