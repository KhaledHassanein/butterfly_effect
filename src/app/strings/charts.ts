/**
 * Chart and dependency graph labels, legends and accessible descriptions.
 * Part of the keyed string catalogue merged by src/app/strings.ts. Keys are dotted, values are full English sentences.
 *
 * Wording rules for this file: results are "in this model, under its assumptions"; a simulated range
 * is never called a confidence interval, forecast or prediction; a graph edge means "this variable's
 * equation refers to that variable" and is never a causal claim.
 */
export const CHART_STRINGS = {
  // ---- shared
  'chart.note.conditional':
    'These results hold in this model, under its stated assumptions. They are not predictions.',
  'chart.tone.baseline': 'Baseline',
  'chart.tone.scenario': 'Scenario',
  'chart.row.label': '{label} ({tone})',
  'chart.axis.valueWithUnit': '{label} ({unit})',
  'chart.axis.tick': 'Time step ({timeUnit})',
  'chart.tooltip.tick': '{timeUnit} {tick}',
  'chart.tooltip.value': '{name}: {value} {unit}',

  // ---- time series
  'chart.series.baseline': 'Baseline (solid line)',
  'chart.series.scenario': 'Scenario (dashed line with markers)',
  'chart.series.delta': 'Scenario minus baseline',
  'chart.axis.delta': 'Scenario minus baseline ({unit})',
  'chart.timeSeries.aria':
    'Line chart of {variable} in {unit} across {count} time steps, baseline compared with scenario. Values come from this model under its assumptions.',
  'chart.timeSeries.deltaAria':
    'Line chart of {variable} in {unit} across {count} time steps, baseline compared with scenario, with the difference between them shown as bars underneath. Values come from this model under its assumptions.',
  'chart.baselineSeries.aria':
    'Line chart of {variable} in {unit} across {count} time steps. Values come from this model under its assumptions.',

  // ---- quantile range
  'chart.quantile.axis': 'Simulated value ({unit})',
  'chart.quantile.aria':
    'Range chart with {count} rows. Each row shows the lowest, 5th percentile, median, mean, 95th percentile and highest simulated value. Values come from this model under its assumptions.',
  'chart.quantile.legend.range':
    'Bar: simulated 5th to 95th percentile range under the model\'s assumptions',
  'chart.quantile.legend.median': 'Vertical line: median (50th percentile)',
  'chart.quantile.legend.mean': 'Diamond: mean',
  'chart.quantile.legend.extremes': 'Thin whiskers: lowest and highest simulated value',
  'chart.quantile.tooltip.runs': '{count} valid runs',
  'chart.quantile.tooltip.min': 'Lowest: {value} {unit}',
  'chart.quantile.tooltip.p05': '5th percentile: {value} {unit}',
  'chart.quantile.tooltip.p50': 'Median: {value} {unit}',
  'chart.quantile.tooltip.mean': 'Mean: {value} {unit}',
  'chart.quantile.tooltip.p95': '95th percentile: {value} {unit}',
  'chart.quantile.tooltip.max': 'Highest: {value} {unit}',
  'chart.quantile.table.caption': 'Simulated values behind the range chart',
  'chart.quantile.table.row': 'Row',
  'chart.quantile.table.min': 'Lowest',
  'chart.quantile.table.p05': '5th percentile',
  'chart.quantile.table.p50': 'Median',
  'chart.quantile.table.mean': 'Mean',
  'chart.quantile.table.p95': '95th percentile',
  'chart.quantile.table.max': 'Highest',

  // ---- breach probability
  'chart.breach.axis': 'Share of simulated runs that breach the threshold',
  'chart.breach.aria':
    'Bar chart with {count} rows. Each bar is the share of simulated runs that breach the threshold, with a Wilson 95% interval whisker. Values come from this model under its assumptions.',
  'chart.breach.legend.bar': 'Bar: share of simulated runs that breach the threshold',
  'chart.breach.legend.whisker':
    'Whisker: Wilson 95% interval for that share, as computed by the engine from the sampled runs',
  'chart.breach.tooltip.runs': '{breaches} of {validRuns} valid runs breach',
  'chart.breach.tooltip.share': 'Share: {value}',
  'chart.breach.tooltip.interval': 'Wilson 95% interval: {lower} to {upper}',
  'chart.breach.table.caption': 'Simulated values behind the breach chart',
  'chart.breach.table.row': 'Row',
  'chart.breach.table.breaches': 'Breaching runs',
  'chart.breach.table.validRuns': 'Valid runs',
  'chart.breach.table.share': 'Share',
  'chart.breach.table.lower': 'Interval lower',
  'chart.breach.table.upper': 'Interval upper',

  // ---- cost-objective frontier
  'chart.frontier.axisCost': 'Cost of the chosen interventions (currency units)',
  'chart.frontier.aria':
    'Scatter chart of {count} feasible candidate plans, cost against {objective}, with the frontier as a step line and a vertical line at the budget. Values come from this model under its assumptions.',
  'chart.frontier.candidates': 'Feasible candidates (circles)',
  'chart.frontier.frontier': 'Frontier (step line)',
  'chart.frontier.selected': 'Selected candidate (large diamond)',
  'chart.frontier.highlighted': 'Highlighted candidate (dashed ring)',
  'chart.frontier.doNothing': 'Do nothing',
  'chart.frontier.budget': 'Budget limit',
  'chart.frontier.spread':
    'Vertical whisker: simulated 5th to 95th percentile range for that candidate',
  'chart.frontier.tooltip.candidate': 'Candidate {index}',
  'chart.frontier.tooltip.cost': 'Cost: {value} currency units',
  'chart.frontier.tooltip.objective': '{label}: {value} {unit}',
  'chart.frontier.tooltip.interventions': 'Interventions: {ids}',
  'chart.frontier.tooltip.none': 'no interventions',
  'chart.frontier.tooltip.spread': 'Simulated 5th to 95th percentile range: {low} to {high} {unit}',

  // ---- dependency graph
  'graph.aria':
    'Dependency graph with {nodes} variables and {edges} references. An arrow points from a variable to a variable whose equation refers to it. It is not evidence of causation.',
  'graph.note':
    'An arrow means that one variable\'s equation refers to another variable. It is not evidence that one thing causes the other.',
  'graph.legend.title': 'Legend',
  'graph.legend.parameter': 'Parameter (an input)',
  'graph.legend.state': 'State (carried from one tick to the next)',
  'graph.legend.derived': 'Derived (worked out within each tick)',
  'graph.legend.current': 'Solid arrow: uses this tick\'s value',
  'graph.legend.previous': 'Dashed curved arrow: uses last tick\'s value',
  'graph.legend.changed': 'Double amber outline: differs between baseline and scenario',
  'graph.control.fit': 'Fit the graph to the view',
  'graph.control.zoomIn': 'Zoom in',
  'graph.control.zoomOut': 'Zoom out',
  'graph.control.reset': 'Reset the view and clear the selection',
  'graph.controls.label': 'Graph view controls',
  'graph.hidden.parameter.one': '{count} parameter hidden',
  'graph.hidden.parameter.other': '{count} parameters hidden',
  'graph.hidden.state.one': '{count} state hidden',
  'graph.hidden.state.other': '{count} states hidden',
  'graph.hidden.derived.one': '{count} derived variable hidden',
  'graph.hidden.derived.other': '{count} derived variables hidden',
  'graph.list.label': 'Variables and the variables their equations read',
  'graph.list.reads': '{name} reads: {current}',
  'graph.list.readsBoth': '{name} reads: {current} (last tick: {previous})',
  'graph.list.readsPrevious': '{name} reads, from last tick: {previous}',
  'graph.list.readsNothing': '{name} reads no other variable.',
} as const
