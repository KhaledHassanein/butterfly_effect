/**
 * Landing page copy.
 * Part of the keyed string catalogue merged by src/app/strings.ts. Keys are dotted, values are full English sentences.
 *
 * Why: the landing page must be cinematic but honest. It leads to a real result in one click,
 * and it states, in plain words and in plain sight, what the tool is and is not.
 */
export const LANDING_STRINGS = {
  'landing.eyebrow': 'Model-based decision studio',
  'landing.lede':
    'Explore what could happen if you change one thing in a model of a system. Butterfly Effect runs the model\'s equations, compares a baseline with the changes you choose, and shows how far the results could spread under the model\'s stated assumptions.',
  'landing.cta.example': 'Open the example scenario',
  'landing.cta.exampleHint':
    'A fictional online shop, loaded and checked for you with one click.',
  'landing.cta.import': 'Import your own model',

  'landing.how.title': 'How it works',
  'landing.how.lede': 'Four steps, one for each main part of the studio.',
  'landing.step.oracle':
    'Open the example or import a model. It is checked against its rules, and then you can explore its variables and its dependency graph.',
  'landing.step.realities':
    'Choose interventions and see the baseline and the intervention side by side over time, in this model.',
  'landing.step.futures':
    'Repeat the run many times with seeded random draws to see the simulated 5th to 95th percentile range under the model\'s assumptions.',
  'landing.step.weaver':
    'Let the studio try every combination that fits a budget and report the best of the combinations it tried.',

  'landing.honesty.title': 'Read this first',
  'landing.honesty.scope':
    'Butterfly Effect is a scenario explorer. Every result is conditional on the assumptions written in the model, and no model here has been checked against real data. It is not a validated predictor.',
  'landing.honesty.graph':
    'An arrow in the dependency graph means that one variable\'s equation refers to another variable. It does not show that one thing causes another.',
  'landing.honesty.name':
    'The name is a metaphor. This tool makes no claim about chaos theory or about sensitivity to starting conditions.',
  'landing.honesty.data':
    'All example numbers are illustrative and synthetic. Nothing here describes a real business, clinic or person.',

  'landing.footer.art':
    'The artwork on this page is decorative. It is not output from the model.',
  'landing.aria.how': 'How it works',
  'landing.aria.honesty': 'What this tool is and is not',
} as const
