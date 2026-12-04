/**
 * Messages for every engine error and warning code, keyed error.<CODE>.
 * Part of the keyed string catalogue merged by src/app/strings.ts. Keys are dotted, values are full English sentences.
 *
 * Why: the engine returns stable codes and no prose. Each message says what happened and
 * what the user can do. The details (variable, tick, path) are shown separately, so no
 * message contains a placeholder. Meanings follow design.md section 6 and
 * MATHEMATICAL_SPECIFICATION.md section 5.2.
 */
export const ERROR_STRINGS = {
  'error.E_SCHEMA':
    'The model file does not match the expected structure, for example a field is missing or has the wrong type. Open the details to see the exact path, fix that field and import again.',
  'error.E_SCHEMA_VERSION':
    'This model file uses a schema version that this studio does not support. Export the model again in a supported version, or start from the example scenario.',
  'error.E_DUPLICATE_ID':
    'Two variables or interventions share the same id, and every id must be unique. Rename one of them and import again.',
  'error.E_INVALID_ID':
    'An id is not in the allowed form. It must start with a lowercase letter and use only lowercase letters, digits and underscores, up to 64 characters. Rename it and import again.',
  'error.E_UNKNOWN_REF':
    'An equation refers to a variable that does not exist. Check the spelling of the reference or add the missing variable.',
  'error.E_PREV_NOT_STATE':
    'An equation asks for the previous-step value of something that is not a state variable. Only state variables keep a value from the step before, so use a state variable there or use the current value instead.',
  'error.E_CYCLE':
    'Some equations depend on each other within the same time step, so there is no order in which to calculate them. Break the loop, for example by making one of them read the previous-step value of a state variable.',
  'error.E_INVALID_BOUNDS':
    'A variable has a lower bound above its upper bound, or a bound that is not a finite number. Fix the bounds so that the minimum is not greater than the maximum.',
  'error.E_INVALID_DISTRIBUTION':
    'An uncertain parameter has an invalid range or shape, for example its minimum is not below its maximum, its most likely value lies outside the range, or the range leaves the parameter\'s bounds. Correct the range.',
  'error.E_NON_FINITE_INPUT':
    'The model contains a number that is not finite, such as infinity or not-a-number. Replace it with an ordinary number.',
  'error.E_PARAM_OUT_OF_BOUNDS':
    'A parameter\'s value, or a value drawn for it, is outside its declared bounds. Move the value inside the bounds or widen the bounds.',
  'error.E_LIMIT_EXCEEDED':
    'The model, or the search you asked for, is larger than this studio\'s safety limits allow. Make it smaller, for example with fewer variables, time steps, runs or interventions, and try again.',
  'error.E_INTERVENTION_TARGET':
    'An intervention points at something that is missing or is not a parameter. Interventions can only change parameters, so choose a parameter as the target.',
  'error.E_INTERVENTION_WINDOW':
    'An intervention has an invalid start or duration. The start must be a whole step inside the time horizon and the duration must be at least one whole step.',
  'error.E_INTERVENTION_OUT_OF_BOUNDS':
    'An intervention sets a value outside the bounds of the parameter it changes. Choose a value inside those bounds.',
  'error.E_INVALID_COST':
    'An intervention has an invalid cost. A cost must be a whole number of cents, zero or more. Correct the cost.',
  'error.E_STREAM_COLLISION':
    'Two uncertain parameters would receive the same internal random stream, so their draws would not be independent. Rename one of the parameters and import again.',
  'error.E_INTERVENTION_CONFLICT':
    'Two selected interventions change the same parameter during overlapping steps. Choose only one of them, or give them time windows that do not overlap.',
  'error.E_UNKNOWN_INTERVENTION':
    'The selection names an intervention that is not in this model. Choose from the interventions that are listed.',
  'error.E_DIV_ZERO':
    'An equation divided by zero at some step, so the run stopped. Guard the division in the equation, for example with a condition, or change the inputs.',
  'error.E_CLAMP_RANGE':
    'An equation limited a value between a lower limit that was above the upper limit, so the run stopped. Fix the limits so that the lower one is not above the upper one.',
  'error.E_NON_FINITE':
    'A calculation produced infinity or not-a-number, so the run stopped. Check the equation named in the details for very large values or invalid operations.',
  'error.E_CANCELLED':
    'The run was cancelled before it finished, so no complete result is shown. Run it again when you are ready.',
  'error.E_INVALID_SEED':
    'The random seed is not valid. Enter a whole number within the allowed range.',
  'error.E_INVALID_RUNS':
    'The number of runs is not valid. Enter a whole number from 100 to 1000.',
  'error.E_NO_VALID_RUNS':
    'Every simulated run failed, so there are no statistics to show. Open the failure counts to see which error stopped the runs, then fix the model or the parameter ranges.',
  'error.E_UNKNOWN_OBJECTIVE':
    'The chosen objective is not defined in this model. Choose one from the list of objectives.',
  'error.E_INVALID_BUDGET':
    'The budget is not valid. It must be a whole number of cents, zero or more.',
  'error.E_OBJECTIVE_SCALE':
    'The objective values are too large to be compared exactly at the required precision. Rescale the objective in the model, for example by working in thousands, and try again.',
  'error.W_BOUND_VIOLATION':
    'A calculated value went outside its declared bounds during the run. The result is kept but flagged, so treat it with caution and review the bounds or the equations.',
  'error.W_LARGE_MAGNITUDE':
    'A value became extremely large, above 1e15, where ordinary floating-point numbers lose precision. The result is kept, but check the equations for runaway growth.',
  'error.W_UNUSED_VARIABLE':
    'A variable is defined but no equation refers to it and it is not an objective, so it has no effect on any result. Remove it if you do not need it.',
  'error.X_ENGINE_FAILURE':
    'The calculation engine stopped unexpectedly while handling this input, so nothing was calculated. This usually means the document has an unusual structure, such as extremely deep nesting. Check the file and try again.',
  'error.unknown':
    'Something unexpected went wrong and no code was given. Try the action again, and if it keeps happening, reload the page and re-import the model.',
} as const
