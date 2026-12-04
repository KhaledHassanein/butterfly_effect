/**
 * Parameter editing in Web of Fate.
 *
 * What: edit the "List price" parameter in the variable inspector, and check that the model is
 * re-validated (new fingerprint, still Valid), that the baseline on Parallel Realities changes,
 * and that out-of-range or nonsensical edits give an honest invalid state with an error code,
 * never a crash and never the old numbers presented as current.
 * Why: editing an assumption is the point of a scenario explorer. The studio must hand what was
 * typed to the engine unchanged and show the engine's verdict. Synthetic model only.
 */
import { docBar, expect, goStage, objectiveTile, openExample, parseShown, test } from './fixtures.ts'
import type { Page } from '@playwright/test'

const ORIGINAL_FINGERPRINT = 'efb1b603ae0d'

/** Select a variable row by its id (the `code` cell), then return the inspector panel. */
async function inspect(page: Page, variableId: string) {
  await page.locator('table.be-table tbody tr').filter({ has: page.locator('code', { hasText: new RegExp(`^${variableId}$`) }) }).click()
  const inspector = page.locator('aside.explorer-inspector, aside').filter({ hasText: 'Change this assumption' })
  await expect(inspector).toBeVisible()
  return inspector
}

/** Type a fixed value into the inspector and press "Apply change". */
async function applyFixed(page: Page, variableId: string, value: string) {
  const inspector = await inspect(page, variableId)
  await inspector.getByLabel('Value', { exact: true }).fill(value)
  await inspector.getByRole('button', { name: 'Apply change' }).click()
  return inspector
}

async function fingerprintText(page: Page): Promise<string> {
  return (await docBar(page).locator('code').innerText()).replace('Fingerprint ', '').trim()
}

test.describe('parameter editing', () => {
  test('a valid edit re-validates, changes the fingerprint and changes the baseline', async ({ page }) => {
    await openExample(page)
    await goStage(page, 'realities')
    const before = parseShown(await objectiveTile(page, 'Cumulative profit', 'Baseline'))
    expect(before).toBe(626964)

    await goStage(page, 'web')
    await applyFixed(page, 'list_price', '5000')
    await expect(docBar(page).getByText('Valid', { exact: true })).toBeVisible()
    await expect(docBar(page).getByText('Edited', { exact: true })).toBeVisible()
    await expect.poll(() => fingerprintText(page)).not.toBe(ORIGINAL_FINGERPRINT)
    expect(await fingerprintText(page)).toMatch(/^[0-9a-f]{12}$/)

    await goStage(page, 'realities')
    await expect.poll(async () => parseShown(await objectiveTile(page, 'Cumulative profit', 'Baseline'))).not.toBe(before)
    const after = parseShown(await objectiveTile(page, 'Cumulative profit', 'Baseline'))
    expect(Number.isFinite(after)).toBe(true)
    // The provenance line names the new fingerprint, not the old one.
    await expect(page.locator('.be-provenance')).not.toContainText(ORIGINAL_FINGERPRINT)
  })

  test('editing a value back to the original restores the original fingerprint and numbers', async ({ page }) => {
    await openExample(page)
    await goStage(page, 'web')
    await applyFixed(page, 'list_price', '5000')
    await expect.poll(() => fingerprintText(page)).not.toBe(ORIGINAL_FINGERPRINT)
    await applyFixed(page, 'list_price', '4500')
    await expect.poll(() => fingerprintText(page)).toBe(ORIGINAL_FINGERPRINT)
    await goStage(page, 'realities')
    await expect.poll(async () => parseShown(await objectiveTile(page, 'Cumulative profit', 'Baseline'))).toBe(626964)
  })

  test('a value below the declared bound is refused with E_PARAM_OUT_OF_BOUNDS and no stale numbers', async ({ page }) => {
    await openExample(page)
    await goStage(page, 'web')
    const inspector = await applyFixed(page, 'list_price', '-5')
    await expect(docBar(page).getByText('Invalid', { exact: true })).toBeVisible()
    await expect(inspector.getByText('E_PARAM_OUT_OF_BOUNDS')).toBeVisible()
    // No fingerprint is shown for an invalid model.
    await expect(docBar(page).locator('code')).toHaveCount(0)

    await goStage(page, 'realities')
    await expect(page.getByText('E_PARAM_OUT_OF_BOUNDS').first()).toBeVisible()
    await expect(page.locator('section.be-objective')).toHaveCount(0)
    await expect(page.locator('.chart-host')).toHaveCount(0)
    await expect(page.getByText('626,964')).toHaveCount(0)

    // The graph is withheld too: it is only drawn from a model the engine accepted.
    await goStage(page, 'web')
    await page.getByRole('tab', { name: 'Dependency graph' }).click()
    await expect(page.getByRole('heading', { name: 'The dependency graph is not available yet' })).toBeVisible()
    await expect(page.locator('.graph-canvas')).toHaveCount(0)

    // Recovery: a legal value makes the model valid again and results return.
    await page.getByRole('tab', { name: 'Variables' }).click()
    await applyFixed(page, 'list_price', '4500')
    await expect(docBar(page).getByText('Valid', { exact: true })).toBeVisible()
    await goStage(page, 'realities')
    await expect.poll(async () => parseShown(await objectiveTile(page, 'Cumulative profit', 'Baseline'))).toBe(626964)
  })

  test('a nonsensical triangular range (min above max) is refused with an engine error code', async ({ page }) => {
    await openExample(page)
    await goStage(page, 'web')
    const inspector = await inspect(page, 'season_peak')
    await inspector.getByLabel('Lowest value').fill('10')
    await inspector.getByLabel('Most likely value').fill('5')
    await inspector.getByLabel('Highest value').fill('1')
    await inspector.getByRole('button', { name: 'Apply change' }).click()
    await expect(docBar(page).getByText('Invalid', { exact: true })).toBeVisible()
    await expect(inspector.locator('.be-notice__code code')).toHaveText(/^E_[A-Z_]+$/)
    await goStage(page, 'realities')
    await expect(page.locator('section.be-objective')).toHaveCount(0)
    await expect(page.getByText('626,964')).toHaveCount(0)
  })

  test('an absurdly large value never crashes the page or shows NaN or Infinity as a result', async ({ page }) => {
    await openExample(page)
    await goStage(page, 'web')
    await applyFixed(page, 'list_price', '1e300')
    await expect(page.getByRole('heading', { level: 1, name: 'Web of Fate' })).toBeVisible()
    await goStage(page, 'realities')
    await expect(page.getByRole('heading', { level: 1, name: 'Parallel Realities' })).toBeVisible()
    // Either an honest engine error or finite numbers; the page text must never show NaN/Infinity.
    await expect(page.locator('section.be-objective, [role=alert]').first()).toBeVisible()
    const text = await page.locator('main').innerText()
    expect(text).not.toMatch(/\bNaN\b|\bInfinity\b/)
    await expect(page.getByText('This page crashed', { exact: false })).toHaveCount(0)
  })
})
