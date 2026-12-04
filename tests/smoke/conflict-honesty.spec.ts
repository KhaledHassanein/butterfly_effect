/**
 * Conflict handling and honest "not available yet" states.
 *
 * What: two interventions that set the same parameter must be refused with E_INTERVENTION_CONFLICT
 * and show no objective numbers; Monte Carlo and optimisation, which the engine does not publish
 * yet, must show an unavailable state with no numbers and no chart; the engine badge must say
 * the engine is only partly ready.
 * Why: a studio that fabricated results for unfinished analyses, or showed stale numbers next to
 * an error, would break the project's core rule "computed, never canned".
 */
import { docBar, expect, goStage, openExample, SELECTIONS, test } from './fixtures.ts'

test.describe('conflict and honesty', () => {
  test('conflicting interventions give E_INTERVENTION_CONFLICT and no objective numbers', async ({ page }) => {
    await openExample(page)
    await goStage(page, 'realities')
    // Start from a result that is on screen, so a stale number would be visible if it lingered.
    await page.getByRole('button', { name: SELECTIONS.adsPeak, exact: true }).click()
    await expect(page.locator('section.be-objective').first()).toBeVisible()

    await page.getByRole('checkbox', { name: /Double ad spend for the whole 14 days/ }).check()
    await expect(page.getByRole('checkbox', { name: /Double ad spend during pre-peak and peak/ })).toBeChecked()

    await expect(page.getByText('E_INTERVENTION_CONFLICT').first()).toBeVisible()
    await expect(page.locator('.be-notice__code code', { hasText: 'E_INTERVENTION_CONFLICT' }).first()).toBeVisible()
    // No objective cards, no chart, no stat tiles anywhere on the page.
    await expect(page.locator('section.be-objective')).toHaveCount(0)
    await expect(page.locator('.chart-host')).toHaveCount(0)
    await expect(page.locator('.be-stat')).toHaveCount(0)
    await expect(page.getByText('626,964')).toHaveCount(0)

    // Removing the conflict brings real numbers back.
    await page.getByRole('checkbox', { name: /Double ad spend for the whole 14 days/ }).uncheck()
    await expect(page.locator('section.be-objective').first()).toBeVisible()
    await expect(page.getByText('E_INTERVENTION_CONFLICT')).toHaveCount(0)
  })

  for (const [stage, title] of [
    ['futures', 'The uncertainty study is not available yet'],
    ['weaver', 'The search is not available yet'],
  ] as const) {
    test(`${stage} shows an honest unavailable state with no numbers and no chart`, async ({ page }) => {
      await openExample(page)
      await goStage(page, stage)
      await expect(page.getByRole('heading', { name: title })).toBeVisible()
      await expect(page.getByText('No numbers or charts are shown here because none have been calculated.')).toBeVisible()
      await expect(page.locator('.chart-host')).toHaveCount(0)
      await expect(page.locator('section.be-objective')).toHaveCount(0)
      // The run button must not be usable while the engine cannot do the analysis.
      const run = page.getByRole('button', { name: stage === 'futures' ? 'Run the study' : 'Search', exact: true })
      await expect(run).toBeDisabled()
    })
  }

  test('the engine badge says the engine is partly ready, and the Ledger lists what is missing', async ({ page }) => {
    await openExample(page)
    await expect(page.locator('.studio-engine').getByText('Engine partly ready', { exact: true })).toBeVisible()
    await expect(page.locator('.studio-engine')).toContainText('Seeded Monte Carlo')
    await expect(page.locator('.studio-engine')).toContainText('Budget-constrained search')
    await goStage(page, 'method')
    const table = page.getByRole('table', { name: 'Engine capabilities of this build' })
    await expect(table).toBeVisible()
    await expect(table.getByRole('row', { name: /Seeded Monte Carlo.*Not available/ })).toBeVisible()
    await expect(table.getByRole('row', { name: /Budget-constrained search.*Not available/ })).toBeVisible()
    await expect(table.getByRole('row', { name: /Dependency graph.*Available/ })).toBeVisible()
    await expect(docBar(page)).toBeVisible()
  })
})
