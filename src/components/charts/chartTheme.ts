/**
 * Chart theme: resolves design tokens to concrete colours at run time.
 *
 * What: reads the `--chart-*` and colour custom properties from the document and
 * returns them with shared axis, tooltip and text styling for ECharts and Cytoscape.
 *
 * Why: tokens.css is the only file allowed to hold colour literals, but canvas and
 * SVG chart libraries need resolved colour strings. Only solid tokens are read;
 * translucency is applied with opacity so no `color-mix()` string reaches the
 * library, which cannot parse it.
 */

/** Resolved colours and typography for one render. */
export interface ChartTheme {
  readonly baseline: string
  readonly scenario: string
  readonly text: string
  readonly textMuted: string
  readonly textSubtle: string
  readonly panel: string
  readonly panelRaised: string
  readonly panelSunken: string
  readonly violet: string
  readonly amber: string
  readonly fontFamily: string
}

/** Colour used only if a token is missing (for example in a test page with no stylesheet). */
const MISSING_TOKEN_COLOR = 'currentColor'
const MISSING_FONT = 'sans-serif'

/** Opacity of grid lines drawn in the text colour. */
export const GRID_OPACITY = 0.14
/** Opacity of the neutral delta bars and faint whiskers. */
export const FAINT_OPACITY = 0.45
/** Axis label font size in pixels. */
export const AXIS_FONT_SIZE = 12
/** Line width of data lines in pixels. */
export const SERIES_LINE_WIDTH = 2
/** Dash pattern (pixels on, pixels off) that marks the scenario and "previous" lines. */
export const DASH_PATTERN: readonly [number, number] = [6, 4]

function readVar(name: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value === '' ? fallback : value
}

/**
 * Read the current theme from the document's custom properties.
 * @returns resolved theme; call in the browser only (it reads computed style)
 */
export function readChartTheme(): ChartTheme {
  const color = (name: string) => readVar(name, MISSING_TOKEN_COLOR)
  return {
    baseline: color('--chart-baseline'),
    scenario: color('--chart-scenario'),
    text: color('--color-text'),
    textMuted: color('--chart-axis'),
    textSubtle: color('--color-text-subtle'),
    panel: color('--color-panel'),
    panelRaised: color('--color-panel-raised'),
    panelSunken: color('--color-panel-sunken'),
    violet: color('--color-violet'),
    amber: color('--color-amber'),
    fontFamily: readVar('--font-body', MISSING_FONT),
  }
}

/**
 * Shared text style for axes, legends and labels.
 * @param theme resolved theme
 */
export function textStyle(theme: ChartTheme) {
  return { color: theme.textMuted, fontFamily: theme.fontFamily, fontSize: AXIS_FONT_SIZE }
}

/**
 * Shared tooltip chrome (raised panel, readable text).
 * @param theme resolved theme
 */
export function tooltipStyle(theme: ChartTheme) {
  return {
    backgroundColor: theme.panelRaised,
    borderColor: theme.textSubtle,
    borderWidth: 1,
    textStyle: { color: theme.text, fontFamily: theme.fontFamily, fontSize: AXIS_FONT_SIZE },
    extraCssText: 'max-width: 22rem; white-space: normal;',
  }
}

/**
 * Shared value-axis styling.
 * @param theme resolved theme
 * @param name axis title (with unit)
 */
export function valueAxisStyle(theme: ChartTheme, name: string) {
  return {
    type: 'value' as const,
    name,
    nameLocation: 'middle' as const,
    nameGap: 44,
    nameTextStyle: textStyle(theme),
    axisLabel: textStyle(theme),
    axisLine: { show: false },
    splitLine: { lineStyle: { color: theme.text, opacity: GRID_OPACITY } },
    scale: true,
  }
}

/**
 * Shared category-axis styling.
 * @param theme resolved theme
 * @param name axis title, or an empty string for none
 */
export function categoryAxisStyle(theme: ChartTheme, name: string) {
  return {
    type: 'category' as const,
    name,
    nameLocation: 'middle' as const,
    nameGap: 28,
    nameTextStyle: textStyle(theme),
    axisLabel: textStyle(theme),
    axisLine: { lineStyle: { color: theme.textSubtle } },
    axisTick: { lineStyle: { color: theme.textSubtle } },
  }
}
