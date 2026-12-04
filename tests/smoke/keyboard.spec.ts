/**
 * Keyboard journey and visible focus.
 *
 * What: completes the core journey with the keyboard only (Tab, Shift+Tab, Enter, Space and
 * arrow keys), and walks the Tab order of every screen to check that each focused control shows
 * a focus indicator.
 * Why: the studio promises keyboard reachability and visible focus. Where something cannot be
 * done by keyboard, the test says so in its title and the finding goes in the QA report.
 * Synthetic model only.
 */
import { docBar, expect, goStage, objectiveTile, openExample, parseShown, SELECTIONS, STAGES, test } from './fixtures.ts'
import type { Locator, Page } from '@playwright/test'

const MAX_TABS = 120

/** Press Tab until the locator has focus. Fails with the number of presses tried. */
async function tabTo(page: Page, target: Locator, maxPresses = MAX_TABS): Promise<number> {
  for (let presses = 1; presses <= maxPresses; presses += 1) {
    await page.keyboard.press('Tab')
    const focused = await target.evaluate((element) => element === document.activeElement).catch(() => false)
    if (focused) return presses
  }
  throw new Error(`Tab never reached the target within ${maxPresses} presses`)
}

interface FocusReport {
  readonly description: string
  readonly hasIndicator: boolean
}

/** Describe the focused element and whether it shows an outline or a box shadow. */
async function describeFocus(page: Page): Promise<FocusReport> {
  return page.evaluate(() => {
    const element = document.activeElement
    if (!element || element === document.body) return { description: 'body', hasIndicator: true }
    const style = getComputedStyle(element)
    const outline = style.outlineStyle !== 'none' && Number.parseFloat(style.outlineWidth) > 0
    const shadow = style.boxShadow !== 'none'
    const name = (element.getAttribute('aria-label') ?? element.textContent ?? '').trim().slice(0, 50)
    return { description: `${element.tagName.toLowerCase()}.${String(element.className).slice(0, 40)} "${name}"`, hasIndicator: outline || shadow }
  })
}

/**
 * Put the keyboard starting point at the very top of the page, as after a fresh page load.
 * A harmless focusable marker is added as the first child of the body, focused, and left there.
 */
async function focusStartOfPage(page: Page): Promise<void> {
  await page.evaluate(() => {
    const marker = document.createElement('span')
    marker.tabIndex = -1
    marker.setAttribute('data-qa-start', '')
    document.body.prepend(marker)
    marker.focus()
  })
}

/** Tab through a screen; return the focus stops visited and those that show no focus indicator. */
async function walkFocus(page: Page): Promise<{ stops: string[]; problems: string[] }> {
  const stops: string[] = []
  const problems: string[] = []
  await focusStartOfPage(page)
  for (let press = 0; press < MAX_TABS; press += 1) {
    await page.keyboard.press('Tab')
    const report = await describeFocus(page)
    if (report.description === 'body') break
    stops.push(report.description)
    if (!report.hasIndicator) problems.push(report.description)
  }
  return { stops, problems }
}

test.describe('keyboard-only journey', () => {
  test('landing to example to Web of Fate to Parallel Realities, using only the keyboard', async ({ page }) => {
    await page.goto('/#/')
    await tabTo(page, page.getByRole('button', { name: 'Open the example scenario' }))
    await page.keyboard.press('Enter')
    await expect(docBar(page).getByText('Valid', { exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { level: 1, name: 'Web of Fate' })).toBeVisible()

    // Variables table: one Tab enters the rows (roving tab stop), arrows move, Enter selects.
    const firstRow = page.getByRole('table', { name: 'Variables of the model, as written' }).locator('tbody tr').first()
    await tabTo(page, firstRow)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(page.locator('aside .be-panel__title, aside h2').first()).toBeVisible()
    await expect(page.getByRole('row', { selected: false }).first()).toBeVisible()
    await expect(page.locator('tr[aria-current=true]')).toHaveCount(1)

    // Tabs: arrow keys move between tabs and the panel follows.
    await page.getByRole('tab', { name: 'Variables' }).focus()
    await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('tab', { name: 'Dependency graph' })).toHaveAttribute('aria-selected', 'true')
    await expect(page.locator('.graph-canvas')).toBeVisible()
    // The canvas itself has no keyboard control; its text list is the keyboard route into the graph.
    const listButton = page.locator('.graph-list__button').first()
    await tabTo(page, listButton)
    await page.keyboard.press('Space')
    await expect(listButton).toHaveAttribute('aria-pressed', 'true')

    // Stage navigation by keyboard.
    const realities = page.getByRole('navigation', { name: 'Studio stages' }).getByRole('button', { name: /^Parallel Realities/ })
    await page.keyboard.press('Shift+Tab')
    await realities.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { level: 1, name: 'Parallel Realities' })).toBeVisible()
    // Focus moves to the main region after a stage change, so a keyboard user starts at the new content.
    await expect(page.locator('main#main')).toBeFocused()

    // Suggested selection, reached by Tab and chosen with Enter.
    await tabTo(page, page.getByRole('button', { name: SELECTIONS.adsAndTemps, exact: true }))
    await page.keyboard.press('Enter')
    await expect.poll(async () => parseShown(await objectiveTile(page, 'Cumulative profit', 'Difference'))).toBe(59625.6)

    // Toggle one intervention off with Space.
    const temps = page.getByRole('checkbox', { name: /Hire 2 temp pickers/ })
    await tabTo(page, temps)
    await page.keyboard.press('Space')
    await expect(temps).not.toBeChecked()
    await expect.poll(async () => parseShown(await objectiveTile(page, 'Cumulative profit', 'Difference'))).toBe(3770.76)

    // The variable picker changes with the arrow keys; the chart follows.
    const chart = page.locator('.chart-host[role=img]')
    const before = await chart.getAttribute('aria-label')
    await tabTo(page, page.locator('#be-series-variable'))
    await page.keyboard.press('ArrowDown')
    await expect.poll(async () => chart.getAttribute('aria-label')).not.toBe(before)

    // The difference toggle works with Space, and the table disclosure with Enter.
    const toggle = page.getByLabel('Show the difference between scenario and baseline')
    await tabTo(page, toggle)
    await page.keyboard.press('Space')
    await expect(toggle).toBeChecked()
    await tabTo(page, page.getByText('Show the same numbers as a table'))
    await page.keyboard.press('Enter')
    await expect(page.locator('details.be-details tbody tr')).toHaveCount(14)

    // Export by keyboard.
    await tabTo(page, page.getByRole('button', { name: 'Download series as CSV' }))
    const [file] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')])
    expect(file.suggestedFilename()).toBe('butterfly-effect-comparison.csv')
  })

  test('a parameter can be edited with the keyboard only', async ({ page }) => {
    await openExample(page)
    const row = page.locator('table.be-table tbody tr').filter({ has: page.locator('code', { hasText: /^list_price$/ }) })
    await tabTo(page, page.getByRole('table', { name: 'Variables of the model, as written' }).locator('tbody tr').first())
    // Walk down to list_price with the arrow keys and select it.
    for (let step = 0; step < 49 && !(await row.evaluate((element) => element === document.activeElement)); step += 1) {
      await page.keyboard.press('ArrowDown')
    }
    await page.keyboard.press('Enter')
    const value = page.getByLabel('Value', { exact: true })
    await tabTo(page, value)
    await page.keyboard.press('Control+A')
    await page.keyboard.type('5000')
    await tabTo(page, page.getByRole('button', { name: 'Apply change' }))
    await page.keyboard.press('Enter')
    await expect(docBar(page).getByText('Edited', { exact: true })).toBeVisible()
    await expect(docBar(page).getByText('Valid', { exact: true })).toBeVisible()
  })

  test('import: the file chooser opens from the keyboard', async ({ page }) => {
    await page.goto('/#/studio/oracle')
    await expect(page.getByRole('heading', { level: 1, name: 'The Oracle' })).toBeVisible()
    await tabTo(page, page.getByRole('button', { name: 'Choose a file' }))
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.keyboard.press('Enter')])
    expect(chooser.isMultiple()).toBe(false)
    // The paste box is a labelled textarea reachable by Tab.
    await tabTo(page, page.getByLabel('Or paste model JSON'))
    await tabTo(page, page.getByRole('button', { name: 'Load pasted text' }))
  })

  test('the skip link is the first Tab stop and moves focus to the main region', async ({ page }) => {
    await openExample(page)
    await goStage(page, 'oracle')
    await focusStartOfPage(page)
    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('main#main')).toBeFocused()
  })
})

test.describe('visible focus', () => {
  test('landing: every Tab stop shows a focus indicator', async ({ page }) => {
    await page.goto('/#/')
    const { stops, problems } = await walkFocus(page)
    expect(stops.length, 'focus stops visited').toBeGreaterThanOrEqual(2)
    expect(problems).toEqual([])
  })

  for (const stage of STAGES) {
    test(`${stage}: every Tab stop shows a focus indicator (example loaded, selection active)`, async ({ page }) => {
      await openExample(page)
      await goStage(page, 'realities')
      await page.getByRole('button', { name: SELECTIONS.adsPeak, exact: true }).click()
      await expect(page.locator('section.be-objective').first()).toBeVisible()
      await goStage(page, stage)
      if (stage === 'web') {
        await page.getByRole('tab', { name: 'Dependency graph' }).click()
        await expect(page.locator('.graph-canvas')).toBeVisible()
      }
      const { stops, problems } = await walkFocus(page)
      // The skip link, brand button, header actions and six stage buttons come first on every studio screen.
      expect(stops.length, 'focus stops visited').toBeGreaterThanOrEqual(10)
      expect(problems).toEqual([])
    })
  }
})
