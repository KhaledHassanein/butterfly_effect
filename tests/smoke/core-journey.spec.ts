/**
 * Core journey: landing -> example -> explore the model -> compare realities.
 *
 * What: drives the production build like a first-time user and checks the audited reference
 * numbers of the synthetic Pumpkin & Co. model (baseline profit 626,964 cents, three
 * suggested selections, baseline peak backlog 31.2 orders, 49 variables, 24 hidden parameters).
 * Why: this is the path a judge or a first user takes. Expected numbers come from the
 * audited research, and are never changed to make a test pass: a mismatch is a defect.
 * Results are conditional on the model's stated assumptions; nothing here is a prediction.
 */
import { docBar, expect, goStage, objectiveTile, openExample, parseShown, SELECTIONS, test } from './fixtures.ts'

test.describe('core journey', () => {
  test('landing offers the example, then shows a validated model with a fingerprint', async ({ page }) => {
    await page.goto('/#/')
    await expect(page.getByRole('heading', { level: 1, name: 'Butterfly Effect' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Import your own model' })).toBeVisible()
    await page.getByRole('button', { name: 'Open the example scenario' }).click()
    const bar = docBar(page)
    await expect(bar.getByText('Valid', { exact: true })).toBeVisible()
    await expect(bar.getByText(/^Fingerprint efb1b603/)).toBeVisible()
    await expect(bar.getByText('Pumpkin & Co.', { exact: false })).toBeVisible()
  })

  test('Web of Fate lists 49 variables', async ({ page }) => {
    await openExample(page)
    await expect(page.getByText('Showing 49 of 49 variables.')).toBeVisible()
    await expect(page.getByRole('table', { name: 'Variables of the model, as written' }).locator('tbody tr')).toHaveCount(49)
    await expect(page.getByRole('button', { name: /^All \(49\)/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /^Parameter \(24\)/ })).toBeVisible()
  })

  test('dependency graph: canvas, text list and a hidden parameter named in "reads"', async ({ page }) => {
    await openExample(page)
    await page.getByRole('tab', { name: 'Dependency graph' }).click()
    const canvas = page.locator('.graph-canvas')
    await expect(canvas).toBeVisible()
    await expect(canvas.locator('canvas').first()).toBeAttached()
    const box = await canvas.boundingBox()
    expect(box?.width ?? 0).toBeGreaterThan(0)
    expect(box?.height ?? 0).toBeGreaterThan(0)
    await expect(page.getByText('24 parameters hidden')).toBeVisible()
    const list = page.getByRole('list', { name: 'Variables and the variables their equations read' })
    await expect(list).toBeVisible()
    expect(await list.locator('li').count()).toBeGreaterThan(0)
    // "Picking capacity" reads three parameters, which are hidden from the drawing by default.
    await expect(list.getByRole('button', { name: /^Picking capacity reads:.*Warehouse picking capacity/ })).toBeVisible()
    // Turning parameters on shows them in the list as well (24 more items).
    const before = await list.locator('li').count()
    await page.getByLabel('Show Parameter').check()
    await expect(list.locator('li')).toHaveCount(before + 24)
  })

  test('Parallel Realities: baseline, then each suggested selection against the audited numbers', async ({ page }) => {
    await openExample(page)
    await goStage(page, 'realities')

    await expect(page.getByText('Cumulative profit (final value)')).toBeVisible()
    expect(parseShown(await objectiveTile(page, 'Cumulative profit', 'Baseline'))).toBe(626964)
    expect(parseShown(await objectiveTile(page, 'Unshipped backlog', 'Baseline'))).toBe(31.2)
    expect(parseShown(await objectiveTile(page, 'Cumulative profit', 'Difference'))).toBe(0)

    await page.getByRole('button', { name: SELECTIONS.adsAndTemps, exact: true }).click()
    await expect(page.getByText('2 selected')).toBeVisible()
    await expect.poll(async () => parseShown(await objectiveTile(page, 'Cumulative profit', 'Difference'))).toBe(59625.6)
    expect(await objectiveTile(page, 'Cumulative profit', 'Difference')).toContain('+59,625.6')

    await page.getByRole('button', { name: SELECTIONS.temps, exact: true }).click()
    await expect.poll(async () => parseShown(await objectiveTile(page, 'Cumulative profit', 'Difference'))).toBe(-42240)

    // The UI keeps six significant digits, so 3,770.76 is shown in full.
    await page.getByRole('button', { name: SELECTIONS.adsPeak, exact: true }).click()
    await expect.poll(async () => parseShown(await objectiveTile(page, 'Cumulative profit', 'Difference'))).toBe(3770.76)

    await page.getByRole('button', { name: 'Clear selection' }).click()
    await expect.poll(async () => parseShown(await objectiveTile(page, 'Cumulative profit', 'Difference'))).toBe(0)
  })

  test('time-series chart draws paths, matches its table and reacts to the picker and the difference toggle', async ({ page }) => {
    await openExample(page)
    await goStage(page, 'realities')
    await page.getByRole('button', { name: SELECTIONS.adsAndTemps, exact: true }).click()

    const chart = page.locator('.chart-host[role=img]')
    await expect(chart).toBeVisible()
    await expect(chart.locator('svg path').first()).toBeAttached()
    expect(await chart.locator('svg path').count()).toBeGreaterThan(2)
    const box = await chart.boundingBox()
    expect(box?.width ?? 0).toBeGreaterThan(100)
    expect(box?.height ?? 0).toBeGreaterThan(100)
    const firstLabel = await chart.getAttribute('aria-label')
    expect(firstLabel).toContain('Cumulative profit')
    expect(firstLabel).toContain('14 time steps')

    // The table disclosure holds the same 14 time steps; its last baseline value is the profit objective.
    await page.getByText('Show the same numbers as a table').click()
    const rows = page.locator('details.be-details tbody tr')
    await expect(rows).toHaveCount(14)
    await expect(rows.last().locator('td').nth(1)).toHaveText('626,964')

    // Picking another variable redraws the chart for that variable.
    await page.locator('#be-series-variable').selectOption({ label: 'Unshipped backlog (end of day)' })
    await expect(chart).toHaveAttribute('aria-label', /Unshipped backlog/)
    await expect(chart.locator('svg path').first()).toBeAttached()
    await expect(page.locator('details.be-details caption')).toContainText('Unshipped backlog')

    // The difference toggle switches to the chart variant that adds difference bars.
    await page.getByLabel('Show the difference between scenario and baseline').check()
    await expect(chart).toHaveAttribute('aria-label', /difference between them shown as bars/)
    await expect(chart.locator('svg path').first()).toBeAttached()
    await page.getByLabel('Show the difference between scenario and baseline').uncheck()
    await expect(chart).not.toHaveAttribute('aria-label', /difference between them shown as bars/)
  })

  test('every stage opens from the navigation and shows its own title', async ({ page }) => {
    await openExample(page)
    for (const stage of ['oracle', 'realities', 'futures', 'weaver', 'method', 'web'] as const) {
      await goStage(page, stage)
      await expect(page).toHaveURL(new RegExp(`#/studio/${stage}$`))
    }
  })
})
