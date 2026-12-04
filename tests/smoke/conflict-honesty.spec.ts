/**
 * Conflict handling and honest empty states before an analysis is run.
 *
 * What: two interventions that set the same parameter must be refused with E_INTERVENTION_CONFLICT
 * and show no objective numbers; Monte Carlo and optimisation
 * (now published by the core) must show no numbers and no chart before a run, and real engine
 * results after one.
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

  for (const [stage, button, empty] of [
    ['futures', 'Run the study', 'No study has been run'],
    ['weaver', 'Search', 'No search has been run'],
  ] as const) {
    test(`${stage} shows no numbers and no chart until the analysis is actually run`, async ({ page }) => {
      await openExample(page)
      await goStage(page, stage)
      // The completed engine is bound, so the run button is usable, but nothing is shown before a run.
      await expect(page.locator('main').getByText(empty).first()).toBeVisible()
      await expect(page.locator('.chart-host')).toHaveCount(0)
      await expect(page.locator('main button.be-button--primary', { hasText: button }).first()).toBeEnabled()
    })
  }

  test('the Ledger lists Monte Carlo and the search as available once the engine publishes them', async ({ page }) => {
    await openExample(page)
    await goStage(page, 'method')
    const table = page.getByRole('table', { name: 'Engine capabilities of this build' })
    await expect(table).toBeVisible()
    await expect(table.getByRole('row', { name: /Seeded Monte Carlo.*Available/ })).toBeVisible()
    await expect(table.getByRole('row', { name: /Budget-constrained search.*Available/ })).toBeVisible()
    await expect(table.getByRole('row', { name: /Dependency graph.*Available/ })).toBeVisible()
    await expect(docBar(page)).toBeVisible()
  })

  test('Thousand Futures and Fate Weaver show engine results after a real run', async ({ page }) => {
    await openExample(page)
    await goStage(page, 'futures')
    await page.locator('main button.be-button--primary', { hasText: 'Run the study' }).first().click()
    await expect(page.locator('main')).toContainText('Simulated 5th to 95th percentile range under the model\'s assumptions', { timeout: 60_000 })
    await expect(page.locator('main')).toContainText('They are not predictions.')
    await goStage(page, 'weaver')
    await page.locator('main button.be-button--primary', { hasText: 'Search' }).first().click()
    await expect(page.locator('main')).toContainText('best among the enumerated candidates', { timeout: 60_000 })
    // Nominal search on the shipped example: the engine's first place is peak advertising plus temporary pickers.
    await expect(page.locator('main')).toContainText('686,590')
  })
})
