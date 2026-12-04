/**
 * Shared test fixture and helpers for the browser smoke suite.
 *
 * What: a `test` object that fails any test on a `console.error` or an uncaught page error,
 * clears localStorage before each test, and a few navigation helpers (open the example,
 * go to a stage, read the pumpkin model from disk).
 * Why: the suite must catch silent crashes, and every test must start from an empty browser
 * state so results never depend on the previous test. Nothing here imports from `src/`.
 * All data is the synthetic Pumpkin & Co. model.
 */
import { test as base, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export { expect }

/** Where the example model lives, relative to the repository root (Playwright's cwd). */
const MODEL_PATH = resolve(process.cwd(), 'src/examples/pumpkin-co.model.json')

/** Stage hash names in navigation order. The sixth stage is "The Ledger" and its id is `method`. */
export const STAGES = ['oracle', 'web', 'realities', 'futures', 'weaver', 'method'] as const
export type Stage = (typeof STAGES)[number]

/** The visible stage titles, used to assert which screen is showing. */
export const STAGE_TITLES: Record<Stage, string> = {
  oracle: 'The Oracle',
  web: 'Web of Fate',
  realities: 'Parallel Realities',
  futures: 'Thousand Futures',
  weaver: 'Fate Weaver',
  method: 'The Ledger',
}

/** Browser messages that are noise, not defects. Empty on purpose: add only with a written reason. */
const IGNORED_ERRORS: readonly RegExp[] = []

export interface PageErrors {
  readonly console: string[]
  readonly uncaught: string[]
}

export const test = base.extend<{ errors: PageErrors }>({
  errors: [
    async ({ page }, provide) => {
      const errors: PageErrors = { console: [], uncaught: [] }
      page.on('console', (message) => {
        if (message.type() !== 'error') return
        const text = message.text()
        if (!IGNORED_ERRORS.some((pattern) => pattern.test(text))) errors.console.push(text)
      })
      page.on('pageerror', (error) => errors.uncaught.push(String(error.message)))
      await provide(errors)
      // Checked after the test body: any console.error or uncaught error fails the test.
      expect(errors.uncaught, 'uncaught page errors').toEqual([])
      expect(errors.console, 'console.error messages').toEqual([])
    },
    { auto: true },
  ],
  page: async ({ page }, provide) => {
    // Runs before every navigation of the test: start from an empty browser store, once.
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('qa-cleared')) {
        localStorage.clear()
        sessionStorage.setItem('qa-cleared', '1')
      }
    })
    await provide(page)
  },
})

/** @returns the text of the example model file, read from disk */
export function pumpkinModelText(): string {
  return readFileSync(MODEL_PATH, 'utf8')
}

/**
 * Open the landing page, click "Open the example scenario" and wait for the Valid badge.
 * @param page the page under test
 */
export async function openExample(page: Page): Promise<void> {
  await page.goto('/#/')
  await page.getByRole('button', { name: 'Open the example scenario' }).click()
  // The one-click path lands on the second stage, Web of Fate.
  await expect(page.getByRole('heading', { level: 1, name: STAGE_TITLES.web })).toBeVisible()
  await expect(docBar(page).getByText('Valid', { exact: true })).toBeVisible()
}

/** @returns the header group that shows the loaded model, its status and its fingerprint */
export function docBar(page: Page) {
  return page.getByRole('group', { name: 'Loaded model' })
}

/**
 * Go to a stage with the stage navigation (not by URL), and wait for its heading.
 * @param page the page under test
 * @param stage the stage to open
 */
export async function goStage(page: Page, stage: Stage): Promise<void> {
  await page
    .getByRole('navigation', { name: 'Studio stages' })
    .getByRole('button', { name: new RegExp(`^${STAGE_TITLES[stage]}`) })
    .click()
  await expect(page.getByRole('heading', { level: 1, name: STAGE_TITLES[stage] })).toBeVisible()
}

/** The five suggested selections of the example, by their button text. */
export const SELECTIONS = {
  adsAndTemps: 'Double advertising for days 4 to 7 and hire two temporary pickers for days 5 to 9.',
  adsPeak: 'Double advertising for days 4 to 7 only.',
  temps: 'Hire two temporary pickers for days 5 to 9 only.',
} as const

/**
 * Read the number shown in one tile of an objective card.
 * @param page the page under test
 * @param objective the card title, for example "Cumulative profit"
 * @param tile "Baseline", "Scenario" or "Difference, scenario minus baseline"
 * @returns the visible text of the tile value (number and unit)
 */
export async function objectiveTile(page: Page, objective: string, tile: string): Promise<string> {
  const card = page.locator('section.be-objective').filter({ has: page.getByRole('heading', { name: new RegExp(`^${objective}`) }) })
  // Match the label exactly (case-insensitive): "Baseline" must not also match "...minus baseline".
  const label = page.locator('.be-stat__label', { hasText: new RegExp(`^${tile}(,.*)?$`, 'i') })
  const text = await card.locator('.be-stat').filter({ has: label }).locator('.be-stat__value').innerText()
  return text.trim()
}

/**
 * Turn a displayed quantity such as "626,964cents" or "−42,240" into a number.
 * @param text the visible text
 * @returns the number (the Unicode minus sign is accepted)
 */
export function parseShown(text: string): number {
  const cleaned = text.replace(/[−–]/g, '-').replace(/[^0-9.\-+]/g, '')
  return Number(cleaned)
}
