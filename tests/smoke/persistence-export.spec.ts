/**
 * Persistence and export.
 *
 * What: checks that a reload restores the inputs (model, selection) and recomputes the results,
 * that localStorage holds no result numbers, that the CSV and JSON result downloads contain the
 * audited baseline and the provenance (fingerprint, selection), and that an exported model
 * file imports again to the same fingerprint.
 * Why: the studio promises "inputs only are stored, results are always recomputed" and that
 * exports are traceable to the exact model that produced them. Synthetic model only.
 */
import { readFileSync } from 'node:fs'
import { docBar, expect, goStage, objectiveTile, openExample, parseShown, SELECTIONS, test } from './fixtures.ts'
import type { Download, Page } from '@playwright/test'

const FINGERPRINT_PREFIX = 'sha256:efb1b603'

async function readDownload(download: Download): Promise<string> {
  const path = await download.path()
  return readFileSync(path, 'utf8')
}

async function download(page: Page, buttonName: string): Promise<{ name: string; text: string }> {
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: buttonName }).click()])
  return { name: file.suggestedFilename(), text: await readDownload(file) }
}

/** Open the comparison with the "ads for days 4 to 7 and temp pickers" selection active. */
async function compareWithSelection(page: Page) {
  await openExample(page)
  await goStage(page, 'realities')
  await page.getByRole('button', { name: SELECTIONS.adsAndTemps, exact: true }).click()
  await expect(page.getByText('2 selected')).toBeVisible()
  await expect.poll(async () => parseShown(await objectiveTile(page, 'Cumulative profit', 'Difference'))).toBe(59625.6)
}

test.describe('persistence', () => {
  test('a reload restores the model and recomputes the baseline from it', async ({ page }) => {
    await compareWithSelection(page)
    await page.reload()

    await expect(page).toHaveURL(/#\/studio\/realities$/)
    await expect(docBar(page).getByText('Valid', { exact: true })).toBeVisible()
    await expect(docBar(page).getByText(/^Fingerprint efb1b603/)).toBeVisible()
    await expect.poll(async () => parseShown(await objectiveTile(page, 'Cumulative profit', 'Baseline'))).toBe(626964)
  })

  test('a reload restores the chosen selection and recomputes the comparison', async ({ page }) => {
    await compareWithSelection(page)
    await page.reload()
    await expect(docBar(page).getByText('Valid', { exact: true })).toBeVisible()
    await expect(page.getByText('2 selected')).toBeVisible()
    await expect(page.getByRole('checkbox', { name: /Double ad spend during pre-peak and peak/ })).toBeChecked()
    await expect(page.getByRole('checkbox', { name: /Hire 2 temp pickers/ })).toBeChecked()
    await expect.poll(async () => parseShown(await objectiveTile(page, 'Cumulative profit', 'Difference'))).toBe(59625.6)
  })

  test('localStorage holds inputs only, never a result number', async ({ page }) => {
    await compareWithSelection(page)
    await page.getByRole('button', { name: 'Save a copy in this browser' }).click()
    await expect(page.getByText('Saved in this browser.')).toBeVisible()
    const stored = await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage))))
    expect(stored.length).toBeGreaterThan(100)
    for (const resultNumber of ['626964', '686590', '59625.6', '31.2', '"series"', '"objectives"', '"difference"']) {
      expect(stored, `localStorage must not contain ${resultNumber}`).not.toContain(resultNumber)
    }
    // Only the two documented keys are used.
    const keys = await page.evaluate(() => Object.keys(localStorage).sort())
    expect(keys).toEqual(['butterfly-effect/v1/saved-documents', 'butterfly-effect/v1/session'])
  })

  test('a saved copy can be closed and opened again from the Oracle', async ({ page }) => {
    await openExample(page)
    await page.getByRole('button', { name: 'Save a copy in this browser' }).click()
    await expect(page.getByText('Saved in this browser.')).toBeVisible()
    await page.getByRole('button', { name: 'Close this model' }).click()
    await expect(docBar(page)).toHaveCount(0)
    await goStage(page, 'oracle')
    await page.getByRole('button', { name: /^Open saved copy/ }).click()
    await expect(docBar(page).getByText('Valid', { exact: true })).toBeVisible()
    await expect(docBar(page).getByText(/^Fingerprint efb1b603/)).toBeVisible()
  })

  test('a corrupted session in localStorage starts the app empty instead of crashing', async ({ page }) => {
    await page.goto('/#/')
    await page.evaluate(() => localStorage.setItem('butterfly-effect/v1/session', '{"text": 12, broken'))
    await page.reload()
    await expect(page.getByRole('heading', { level: 1, name: 'Butterfly Effect' })).toBeVisible()
    await page.getByRole('button', { name: 'Open the example scenario' }).click()
    await expect(docBar(page).getByText('Valid', { exact: true })).toBeVisible()
  })
})

test.describe('export', () => {
  test('CSV download holds the audited baseline, the fingerprint and the selection', async ({ page }) => {
    await compareWithSelection(page)
    const file = await download(page, 'Download series as CSV')
    expect(file.name).toBe('butterfly-effect-comparison.csv')
    const lines = file.text.split(/\r?\n/).filter((line) => line !== '')
    const comments = lines.filter((line) => line.startsWith('#'))
    expect(comments.join('\n')).toContain(`modelFingerprint: ${FINGERPRINT_PREFIX}`)
    expect(comments.join('\n')).toContain('selection: iv_ads_peak iv_temps')
    expect(comments.join('\n')).toMatch(/not a prediction/i)
    const data = lines.filter((line) => !line.startsWith('#'))
    expect(data[0]).toBe('tick,variable,baseline,scenario,delta')
    const rows = data.slice(1).map((line) => line.split(','))
    expect(rows.length).toBe(14 * 49)
    const finalProfit = rows.find((row) => row[0] === '14' && row[1] === 'cum_profit')
    expect(finalProfit, 'row for cum_profit at time step 14').toBeDefined()
    expect(Number(finalProfit?.[2])).toBe(626964)
    expect(Number(finalProfit?.[3]) - Number(finalProfit?.[2])).toBeCloseTo(59625.6, 6)
    expect(Number(finalProfit?.[4])).toBeCloseTo(59625.6, 6)
    for (const row of rows) expect(row.slice(2).every((cell) => Number.isFinite(Number(cell)))).toBe(true)
  })

  test('JSON download holds the audited baseline, the fingerprint, the selection and the objectives', async ({ page }) => {
    await compareWithSelection(page)
    const file = await download(page, 'Download result as JSON')
    expect(file.name).toBe('butterfly-effect-comparison.json')
    const parsed = JSON.parse(file.text) as {
      kind: string
      notice: string
      modelFingerprint: string
      result: {
        modelFingerprint: string
        baseline: { series: Record<string, number[]> }
        scenario: { scenario: { selection: string[] }; series: Record<string, number[]> }
        objectives: { objectiveId: string; baseline: number; scenario: number; difference: number }[]
      }
    }
    expect(parsed.kind).toBe('comparison')
    expect(parsed.notice).toMatch(/not a prediction/i)
    expect(parsed.modelFingerprint.startsWith(FINGERPRINT_PREFIX)).toBe(true)
    expect(parsed.result.modelFingerprint).toBe(parsed.modelFingerprint)
    expect(parsed.result.scenario.scenario.selection).toEqual(['iv_ads_peak', 'iv_temps'])
    const profit = parsed.result.baseline.series.cum_profit
    expect(profit).toHaveLength(14)
    expect(profit?.[13]).toBe(626964)
    const objective = parsed.result.objectives.find((entry) => entry.objectiveId === 'obj_profit')
    expect(objective?.baseline).toBe(626964)
    expect(objective?.difference).toBeCloseTo(59625.6, 6)
  })

  test('the model JSON export imports again to the same fingerprint', async ({ page }) => {
    await openExample(page)
    const file = await download(page, 'Export model as JSON')
    expect(file.name).toBe('pumpkin_co_halloween.model.json')
    await page.getByRole('button', { name: 'Close this model' }).click()
    await goStage(page, 'oracle')
    await page.locator('input[type=file]').setInputFiles({ name: file.name, mimeType: 'application/json', buffer: Buffer.from(file.text) })
    await expect(docBar(page).getByText('Valid', { exact: true })).toBeVisible()
    await expect(docBar(page).getByText(/^Fingerprint efb1b603/)).toBeVisible()
  })

  test('an edited model exports and imports again to the edited fingerprint', async ({ page }) => {
    await openExample(page)
    await goStage(page, 'web')
    await page.locator('table.be-table tbody tr').filter({ has: page.locator('code', { hasText: /^list_price$/ }) }).click()
    await page.getByLabel('Value', { exact: true }).fill('5000')
    await page.getByRole('button', { name: 'Apply change' }).click()
    await expect(docBar(page).getByText('Edited', { exact: true })).toBeVisible()
    await expect(docBar(page).getByText('Valid', { exact: true })).toBeVisible()
    const edited = (await docBar(page).locator('code').innerText()).trim()
    expect(edited).not.toContain('efb1b603')

    const file = await download(page, 'Export model as JSON')
    await page.getByRole('button', { name: 'Close this model' }).click()
    await goStage(page, 'oracle')
    await page.locator('input[type=file]').setInputFiles({ name: file.name, mimeType: 'application/json', buffer: Buffer.from(file.text) })
    await expect(docBar(page).getByText('Valid', { exact: true })).toBeVisible()
    await expect(docBar(page).locator('code')).toHaveText(edited)
  })
})
