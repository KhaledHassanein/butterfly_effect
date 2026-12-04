/**
 * Methodology, assumptions and limitations wording.
 * Part of the keyed string catalogue merged by src/app/strings.ts. Keys are dotted, values are full English sentences.
 *
 * Why: a paraphrase of docs/research/SCIENTIFIC_FOUNDATION.md sections 1, 3 and 5. It adds no
 * claim the foundation does not make. If the foundation changes, this file must change with it.
 */
export const METHODOLOGY_STRINGS = {
  'method.is.title': 'What this is',
  'method.is.body':
    'A deterministic, discrete-time, equation-based scenario simulator. Deterministic means the same model always gives the same result. On top of it sit three analyses: seeded Monte Carlo over uncertain parameters (repeated runs with random draws), a one-at-a-time sensitivity ranking, and an exhaustive search over a small set of interventions within a budget.',

  'method.isnot.title': 'What this is not',
  'method.isnot.predictor.title': 'Not a predictor',
  'method.isnot.predictor.body':
    'Every output is conditional on the equations and parameter values written in the model. No model here is calibrated against real data.',
  'method.isnot.causal.title': 'Not causal inference',
  'method.isnot.causal.body':
    'A graph edge means that one variable\'s equation refers to another variable. An intervention is a what-if override inside the model. Neither is evidence about the real world.',
  'method.isnot.chaos.title': 'Not chaos theory',
  'method.isnot.chaos.body':
    'The name is a metaphor. The engine makes no claim about sensitive dependence on initial conditions. The one oscillating example, a circuit breaker, is a simple period-2 threshold cycle.',
  'method.isnot.queueing.title': 'Not a queueing-theory calculator',
  'method.isnot.queueing.body':
    'Queues are deterministic fluid approximations, so fractional items are allowed. No steady-state queueing results are computed or claimed.',
  'method.isnot.optimiser.title': 'Not a global optimiser',
  'method.isnot.optimiser.body':
    'The search reports the best candidate among those it enumerated, for the stated seed and number of runs. A better option may exist outside what was tried.',

  'method.assumptions.title': 'Assumptions behind every result',
  'method.assumptions.lede':
    'These assumptions are shared by all models in this studio. Results are conditional on them.',
  'method.assumption.consequenceLabel': 'If this is wrong',

  'method.assumption.a1.title': 'Time is discrete',
  'method.assumption.a1.body':
    'Time moves in whole steps. Everything within one step happens at once, in dependency order.',
  'method.assumption.a1.consequence':
    'Changes within a single step are invisible, and results depend on the step size the modeller chose.',
  'method.assumption.a2.title': 'Queues are fluid',
  'method.assumption.a2.body':
    'Queues are treated as continuous quantities. Fractional items are allowed and the order of arrival does not matter.',
  'method.assumption.a2.consequence':
    'Behaviour at small counts and the distribution of waiting times are not represented.',
  'method.assumption.a3.title': 'Unserved work waits',
  'method.assumption.a3.body':
    'Work that is not served stays in the backlog, unless the model explicitly removes it.',
  'method.assumption.a3.consequence':
    'The backlog must not be added up as unique lost work. Lost work needs its own variable.',
  'method.assumption.a4.title': 'Uncertain parameters are independent and drawn once per run',
  'method.assumption.a4.body':
    'Each uncertain parameter gets one random draw per run, independent of the others.',
  'method.assumption.a4.consequence':
    'Correlated uncertainty and uncertainty that changes over time are not represented.',
  'method.assumption.a5.title': 'Distribution shapes are the modeller\'s choice',
  'method.assumption.a5.body':
    'Uniform and triangular shapes are choices made by the modeller. They are not distributions fitted to data.',
  'method.assumption.a5.consequence':
    'Percentile ranges describe the assumption, not the world.',
  'method.assumption.a6.title': 'An intervention changes one parameter and nothing else',
  'method.assumption.a6.body':
    'Each intervention overrides a single parameter for a window of time.',
  'method.assumption.a6.consequence':
    'Side effects must be modelled explicitly as further equations.',
  'method.assumption.a7.title': 'All model numbers are illustrative',
  'method.assumption.a7.body':
    'The numbers in the example models are illustrative and synthetic.',
  'method.assumption.a7.consequence':
    'No result transfers to a real business or clinic.',
  'method.assumption.a8.title': 'Sensitivity is one at a time and local',
  'method.assumption.a8.body':
    'The sensitivity ranking changes one parameter at a time around its nominal value.',
  'method.assumption.a8.consequence':
    'It ignores interactions between parameters and must not be called global sensitivity analysis.',

  'method.methods.title': 'How the numbers are produced',
  'method.simulation.title': 'Deterministic simulation',
  'method.simulation.body':
    'The model\'s equations are evaluated at each time step in a fixed dependency order, so the result never depends on the order they were written in. A state variable\'s reported value at a step is its level at the end of that step, and the previous-step function looks back exactly one step. Division by zero or a non-finite value stops the run with an error code, and the engine never clamps a value silently.',
  'method.interventions.title': 'Interventions',
  'method.interventions.body':
    'An intervention switches one parameter to a new value for a window of steps, before anything that depends on that parameter is evaluated. It is either on or off. Its cost, in whole cents, is counted once and only against the budget. Two selected interventions that overlap in time on the same parameter are rejected as a conflict.',
  'method.montecarlo.title': 'Seeded Monte Carlo',
  'method.montecarlo.body':
    'Uncertain parameters are drawn from a seeded generator, so the same seed and model always give the same results. The baseline and every scenario see identical draws (common random numbers), which makes their differences easier to read. Percentiles use the Hyndman and Fan type 7 method and are reported as the simulated 5th to 95th percentile range under the model\'s assumptions. Runs that fail are left out of the statistics and counted. The share of runs that breach a threshold is shown with a Wilson interval, which reflects how many runs were used.',
  'method.search.title': 'Exhaustive budget-constrained search',
  'method.search.body':
    'The search lists every combination of the chosen interventions, always including doing nothing. Combinations that are over budget or in conflict are rejected before any simulation, and every rejection is reported with a reason. Under uncertainty each combination is scored by the mean of the objective over valid runs. Ties are broken by lower cost, then fewer interventions, then the sorted ids. The result is the best among the combinations enumerated, not a global optimum.',
  'method.search.caps':
    'There are limits: at most 4096 combinations (12 on or off interventions) and a cap on total work. Above a limit the search refuses and says so, and it never samples silently. The work cap is an assumption that has not yet been timed on the real engine.',
  'method.fingerprint.title': 'Fingerprint and reproducibility',
  'method.fingerprint.body':
    'Each model has a fingerprint, a SHA-256 hash of its canonical form, which does not depend on the order of fields. Any edit to the model, even a label, changes it. A result records the fingerprint, the seed and the random generator version, so it can be reproduced.',

  'method.ai.title': 'About the specialist roles',
  'method.ai.note':
    'The specialist roles used in the research and review of this project were simulated by AI. They are not human credentials, and their output is not a licensed or professional opinion.',
} as const
