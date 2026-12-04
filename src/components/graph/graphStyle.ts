/**
 * Cytoscape stylesheet for the dependency graph.
 *
 * What: node shape and fill by variable type, edge style by kind, and the classes for
 * selection, dimming and the "changed" ring.
 *
 * Why: colour is never the only signal. Types differ by shape (diamond, rounded box, ellipse),
 * "last tick" edges are dashed and curved, and changed nodes get a double outline. Colours are
 * resolved from design tokens by `readChartTheme`, so no colour literal lives here.
 */
import type { StylesheetJson } from 'cytoscape'
import type { ChartTheme } from '../charts/chartTheme.ts'

const NODE_SIZE_PX = 30
const FONT_SIZE_PX = 15
const LABEL_MAX_WIDTH_PX = 124
const LABEL_GAP_PX = 6
const EDGE_WIDTH_PX = 2
const ARROW_SCALE = 1.2
const DIMMED_OPACITY = 0.18
const CURVE_STEP_PX = 56
const DASH_PATTERN_PX = [6, 4]
const CHANGED_BORDER_PX = 6
const SELECTED_BORDER_PX = 4
const LABEL_BACKGROUND_OPACITY = 0.85

/**
 * Build the stylesheet.
 * @param theme resolved design tokens
 * @returns Cytoscape style rules
 */
export function buildGraphStyle(theme: ChartTheme): StylesheetJson {
  return [
    {
      selector: 'node',
      style: {
        label: 'data(label)',
        width: NODE_SIZE_PX,
        height: NODE_SIZE_PX,
        color: theme.text,
        // Cytoscape rejects single-quoted family names, so the token's quotes are normalised.
        'font-family': theme.fontFamily.replaceAll("'", '"'),
        'font-size': FONT_SIZE_PX,
        'text-valign': 'bottom',
        'text-halign': 'center',
        'text-margin-y': LABEL_GAP_PX,
        'text-wrap': 'wrap',
        'text-max-width': `${LABEL_MAX_WIDTH_PX}px`,
        'text-background-color': theme.panel,
        'text-background-opacity': LABEL_BACKGROUND_OPACITY,
        'text-background-padding': '2px',
        'border-width': 2,
        'border-color': theme.text,
      },
    },
    { selector: 'node[type = "parameter"]', style: { shape: 'diamond', 'background-color': theme.textMuted } },
    { selector: 'node[type = "state"]', style: { shape: 'round-rectangle', 'background-color': theme.violet } },
    {
      selector: 'node[type = "derived"]',
      style: { shape: 'ellipse', 'background-color': theme.panelRaised, 'border-color': theme.violet },
    },
    {
      selector: 'edge',
      style: {
        width: EDGE_WIDTH_PX,
        'curve-style': 'bezier',
        'line-color': theme.textMuted,
        'target-arrow-color': theme.textMuted,
        'target-arrow-shape': 'triangle',
        'arrow-scale': ARROW_SCALE,
      },
    },
    {
      selector: 'edge[kind = "previous"]',
      style: {
        'line-style': 'dashed',
        'line-dash-pattern': DASH_PATTERN_PX,
        'line-color': theme.violet,
        'target-arrow-color': theme.violet,
        'control-point-step-size': CURVE_STEP_PX,
      },
    },
    { selector: '.selected', style: { 'border-width': SELECTED_BORDER_PX, 'border-color': theme.text } },
    {
      selector: '.changed',
      style: { 'border-style': 'double', 'border-width': CHANGED_BORDER_PX, 'border-color': theme.amber },
    },
    { selector: '.dimmed', style: { opacity: DIMMED_OPACITY } },
  ]
}
