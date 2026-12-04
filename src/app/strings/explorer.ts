/**
 * Model explorer and variable inspector copy (the Web of Fate stage).
 * Part of the keyed string catalogue merged by src/app/strings.ts. Keys are dotted, values are full English sentences.
 *
 * Why: this stage shows a model exactly as written. Wording says "as written" and "reads" (an equation
 * refers to a variable); it never says one variable causes another. No value contains a model number.
 */
export const EXPLORER_STRINGS = {
  'explorer.tabs.aria': 'Views of the model',
  'explorer.tab.variables': 'Variables',
  'explorer.tab.graph': 'Dependency graph',
  'explorer.tab.interventions': 'Interventions and objectives',

  'explorer.empty.title': 'Nothing to explore yet',
  'explorer.empty.body': 'Load a model in The Oracle first. Its variables and assumptions then appear here.',
  'explorer.empty.action': 'Go to The Oracle',
  'explorer.noOutline.title': 'This text cannot be listed',
  'explorer.noOutline.body':
    'The loaded text could not be read as a model, so there is nothing to list. See the validation report in The Oracle.',
  'explorer.outline.unavailable':
    'Shown as written in the file. The calculation engine is not part of this build, so the model has not been validated and no equation has been evaluated.',
  'explorer.outline.invalid':
    'The engine rejected this model, so it is shown as written in the file. See the validation report in The Oracle.',

  // ---- Variables table
  'explorer.vars.search': 'Search variables',
  'explorer.vars.searchHint': 'Matches the id, label and unit.',
  'explorer.vars.filter': 'Filter by variable type',
  'explorer.vars.filterAll': 'All ({count})',
  'explorer.vars.filterType': '{type} ({count})',
  'explorer.vars.caption': 'Variables of the model, as written',
  'explorer.vars.empty': 'No variable matches the search and filter.',
  'explorer.vars.shown': 'Showing {shown} of {total} variables.',
  'explorer.col.id': 'Id',
  'explorer.col.label': 'Label',
  'explorer.col.type': 'Type',
  'explorer.col.unit': 'Unit',
  'explorer.col.source': 'Source',
  'explorer.type.parameter': 'Parameter',
  'explorer.type.state': 'State',
  'explorer.type.derived': 'Derived',
  'explorer.source.assumption': 'Assumption',
  'explorer.source.data': 'Data',
  'explorer.source.literature': 'Literature',
  'explorer.source.expert': 'Expert judgement',
  'explorer.unit.none': 'No unit',

  // ---- Variable inspector
  'explorer.inspector.title': 'Variable inspector',
  'explorer.inspector.none': 'Select a variable in the table to see its details.',
  'explorer.inspector.id': 'Id',
  'explorer.inspector.type': 'Type',
  'explorer.inspector.unit': 'Unit',
  'explorer.inspector.description': 'Description',
  'explorer.inspector.noDescription': 'The model gives no description for this variable.',
  'explorer.inspector.source': 'Where this number comes from',
  'explorer.inspector.sourceKind': 'Source kind: {kind}',
  'explorer.inspector.noNote': 'No source note was written.',
  'explorer.inspector.bounds': 'Bounds',
  'explorer.inspector.boundsNone': 'No bounds declared.',
  'explorer.inspector.boundsBoth': 'From {min} to {max}',
  'explorer.inspector.boundsMin': 'At least {min}',
  'explorer.inspector.boundsMax': 'At most {max}',
  'explorer.inspector.missing': 'This variable is no longer in the model.',

  // ---- Distribution and editing
  'explorer.dist.title': 'Authored distribution',
  'explorer.dist.fixed': 'Fixed at {value}',
  'explorer.dist.uniform': 'Uniform from {min} to {max}',
  'explorer.dist.triangular': 'Triangular from {min} to {max}, most likely {mode}',
  'explorer.dist.note':
    'The shape is the modeller\'s choice written in the file. It is not fitted to data.',
  'explorer.edit.title': 'Change this assumption',
  'explorer.edit.kind': 'Shape',
  'explorer.edit.kind.fixed': 'Fixed value',
  'explorer.edit.kind.uniform': 'Uniform range',
  'explorer.edit.kind.triangular': 'Triangular range',
  'explorer.edit.value': 'Value',
  'explorer.edit.min': 'Lowest value',
  'explorer.edit.mode': 'Most likely value',
  'explorer.edit.max': 'Highest value',
  'explorer.edit.apply': 'Apply change',
  'explorer.edit.revert': 'Revert the form',
  'explorer.edit.hint':
    'The model is checked again when you apply. The change applies to an edited copy inside the studio; the original file is unchanged.',
  'explorer.edit.unchecked':
    'The engine is not available, so the change is stored as written and is not checked.',
  'explorer.edit.engineError': 'The engine rejected the model after the last change',

  // ---- Equation and relations
  'explorer.equation.title': 'Equation',
  'explorer.equation.initial': 'Initial value',
  'explorer.equation.unreadable': 'The equation in the file could not be printed. It may be incomplete.',
  'explorer.equation.stateNote':
    'For a state, the equation gives its value at the end of each step.',
  'explorer.equation.derivedNote': 'A derived variable is worked out within each step.',
  'explorer.relations.title': 'Dependencies',
  'explorer.relations.note':
    'Reads means this variable\'s equation refers to the other variable. It does not show that one thing causes another.',
  'explorer.relations.reads': 'This equation reads',
  'explorer.relations.readBy': 'Equations that read this variable',
  'explorer.relations.none': 'None',
  'explorer.relations.current': 'same step',
  'explorer.relations.previous': 'previous step',
  'explorer.relations.neighbour': '{label}, {when}',
  'explorer.relations.unavailable':
    'What this variable reads comes from the dependency graph, which the calculation engine provides. The engine is not available, so nothing is listed.',

  // ---- Dependency graph tab
  'explorer.graph.unavailableTitle': 'The dependency graph is not available yet',
  'explorer.graph.unavailableReason':
    'The graph is built by the calculation engine from the model\'s equations. The engine is not part of this build, so no graph is drawn and none is guessed.',
  'explorer.graph.invalid':
    'The graph needs a model the engine accepts. Fix the problem in the validation report first.',
  'explorer.graph.filter': 'Show variable types in the graph',
  'explorer.graph.showType': 'Show {type}',
  'explorer.graph.explain':
    'An arrow from A to B means that the equation of B refers to A. It does not show that one thing causes another.',
  'explorer.graph.inspected': 'The selected variable is shown in the inspector on the Variables tab.',

  // ---- Interventions, objectives and constraints
  'explorer.iv.title': 'Interventions',
  'explorer.iv.lede': 'Each intervention overrides one parameter for a window of steps. Shown as written.',
  'explorer.iv.caption': 'Interventions of the model, as written',
  'explorer.iv.empty': 'This model lists no interventions.',
  'explorer.iv.col.label': 'Label',
  'explorer.iv.col.target': 'Target parameter',
  'explorer.iv.col.value': 'Value',
  'explorer.iv.col.start': 'Start step',
  'explorer.iv.col.duration': 'Duration (steps)',
  'explorer.iv.col.cost': 'Cost',
  'explorer.iv.notSet': 'Not set',
  'explorer.obj.title': 'Objectives',
  'explorer.obj.caption': 'Objectives of the model, as written',
  'explorer.obj.empty': 'This model lists no objectives.',
  'explorer.obj.col.id': 'Id',
  'explorer.obj.col.variable': 'Variable',
  'explorer.obj.col.aggregate': 'Measured as',
  'explorer.obj.col.direction': 'Direction',
  'explorer.aggregate.final': 'Final value',
  'explorer.aggregate.sum': 'Sum over time',
  'explorer.aggregate.max': 'Maximum over time',
  'explorer.aggregate.mean': 'Mean over time',
  'explorer.direction.minimize': 'Minimise',
  'explorer.direction.maximize': 'Maximise',
  'explorer.con.title': 'Constraints',
  'explorer.con.caption': 'Constraints of the model, as written',
  'explorer.con.empty': 'This model lists no constraints.',
  'explorer.con.col.kind': 'Kind',
  'explorer.con.col.detail': 'Rule',
  'explorer.con.kind.budget': 'Budget',
  'explorer.con.kind.metricBound': 'Metric bound',
  'explorer.con.budget': 'Total cost of the chosen interventions is at most {amount}',
  'explorer.con.metricBetween': '{aggregate} of {variable} is between {min} and {max}',
  'explorer.con.metricMin': '{aggregate} of {variable} is at least {min}',
  'explorer.con.metricMax': '{aggregate} of {variable} is at most {max}',
  'explorer.con.metricNone': '{aggregate} of {variable} has no limit written',
} as const
