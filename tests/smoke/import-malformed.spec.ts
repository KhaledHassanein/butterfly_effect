/**
 * Import and malformed input on the Oracle stage.
 *
 * What: loads the real example model through the file chooser, then feeds the importer a set of
 * bad inputs (empty, not JSON, wrong JSON shape, missing fields, a dependency cycle, an
 * oversized file, extreme nesting, binary data) by file and by paste.
 * Why: a user can drop any file on the page. Each bad input must end in a readable message,
 * with no uncaught error, no crash screen and no numbers, and a good file must still load
 * afterwards. All models are synthetic.
 */
import { docBar, expect, pumpkinModelText, test } from './fixtures.ts'
import type { Page } from '@playwright/test'

const ORACLE_URL = '/#/studio/oracle'
const ONE_MEGABYTE = 1024 * 1024

async function openOracle(page: Page) {
  await page.goto(ORACLE_URL)
  await expect(page.getByRole('heading', { level: 1, name: 'The Oracle' })).toBeVisible()
}

/** Import a file through the (visually hidden) file input, exactly as the "Choose a file" button does. */
async function importFile(page: Page, name: string, content: string | Buffer, mimeType = 'application/json') {
  const buffer = typeof content === 'string' ? Buffer.from(content, 'utf8') : content
  await page.locator('input[type=file]').setInputFiles({ name, mimeType, buffer })
}

async function importPasted(page: Page, text: string) {
  await page.getByLabel('Or paste model JSON').fill(text)
  await page.getByRole('button', { name: 'Load pasted text' }).click()
}

/** The page is alive, shows a readable report, is not Valid, and shows no counts or numbers. */
async function expectRefusedReadably(page: Page, messagePattern: RegExp) {
  const report = page.locator('.oracle-report')
  await expect(report).toBeVisible()
  await expect(report).toContainText(messagePattern)
  await expect(page.getByRole('heading', { level: 1, name: 'The Oracle' })).toBeVisible()
  await expect(docBar(page).getByText('Valid', { exact: true })).toHaveCount(0)
  await expect(report.locator('.be-stat')).toHaveCount(0)
  await expect(report.getByText('Model fingerprint')).toHaveCount(0)
  await expect(page.getByText('The page stopped working', { exact: false })).toHaveCount(0)
}

/** A copy of the example in which two derived variables read each other. */
function cyclicModel(): string {
  const model = JSON.parse(pumpkinModelText()) as { variables: { id: string; expr?: unknown }[] }
  const season = model.variables.find((entry) => entry.id === 'season_factor')
  const paid = model.variables.find((entry) => entry.id === 'paid_visits')
  if (!season || !paid) throw new Error('example model changed: season_factor or paid_visits is missing')
  season.expr = { op: 'ref', id: 'paid_visits' }
  paid.expr = { op: 'ref', id: 'season_factor' }
  return JSON.stringify(model)
}

test.describe('import: a good file', () => {
  test('the example model file loads through the file chooser and is Valid with the known fingerprint', async ({ page }) => {
    await openOracle(page)
    await importFile(page, 'pumpkin-co.model.json', pumpkinModelText())
    const bar = docBar(page)
    await expect(bar.getByText('Valid', { exact: true })).toBeVisible()
    await expect(bar.getByText('Imported file pumpkin-co.model.json')).toBeVisible()
    await expect(bar.getByText(/^Fingerprint efb1b603/)).toBeVisible()
    await expect(page.locator('.oracle-report')).toContainText('The model passed validation')
    await expect(page.locator('.oracle-report code').filter({ hasText: /^sha256:efb1b603/ }).or(page.locator('.oracle-report code').filter({ hasText: /^efb1b603/ }))).toBeVisible()
  })

  test('the example model text loads through the paste box', async ({ page }) => {
    await openOracle(page)
    await importPasted(page, pumpkinModelText())
    await expect(docBar(page).getByText('Valid', { exact: true })).toBeVisible()
    await expect(docBar(page).getByText(/^Fingerprint efb1b603/)).toBeVisible()
  })

  test('a bad file does not break the next good file', async ({ page }) => {
    await openOracle(page)
    await importFile(page, 'bad.json', 'not json at all')
    await expectRefusedReadably(page, /not valid JSON/)
    await importFile(page, 'good.json', pumpkinModelText())
    await expect(docBar(page).getByText('Valid', { exact: true })).toBeVisible()
  })
})

test.describe('import: malformed input is refused readably', () => {
  const cases: readonly { name: string; content: string | Buffer; message: RegExp }[] = [
    { name: 'an empty file', content: '', message: /not valid JSON/ },
    { name: 'a whitespace-only file', content: '   \n\t ', message: /not valid JSON/ },
    { name: 'plain text that is not JSON', content: 'this is not a model', message: /not valid JSON/ },
    { name: 'truncated JSON', content: '{"schemaVersion":"1.0","id":"x",', message: /not valid JSON/ },
    { name: 'binary data (PNG header)', content: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0xff]), message: /not valid JSON/ },
    { name: 'an empty array []', content: '[]', message: /does not look like a model|did not pass validation|E_SCHEMA/ },
    { name: 'an empty object {}', content: '{}', message: /did not pass validation|E_SCHEMA/ },
    { name: 'the JSON value null', content: 'null', message: /does not look like a model|did not pass validation|E_SCHEMA/ },
    { name: 'a bare number', content: '42', message: /does not look like a model|did not pass validation|E_SCHEMA/ },
    { name: 'a bare string', content: '"hello"', message: /does not look like a model|did not pass validation|E_SCHEMA/ },
    {
      name: 'valid JSON missing most fields',
      content: JSON.stringify({ schemaVersion: '1.0', id: 'x', name: 'x' }),
      message: /did not pass validation|E_SCHEMA/,
    },
    {
      name: 'a wrong schema version',
      content: JSON.stringify({ ...JSON.parse(pumpkinModelText()), schemaVersion: '9.9' }),
      message: /did not pass validation|E_SCHEMA/,
    },
    { name: 'a model with a dependency cycle', content: cyclicModel(), message: /E_CYCLE/ },
  ]

  for (const entry of cases) {
    test(`file: ${entry.name}`, async ({ page }) => {
      await openOracle(page)
      await importFile(page, 'input.json', entry.content)
      await expectRefusedReadably(page, entry.message)
    })
  }

  for (const entry of cases.filter((item) => typeof item.content === 'string' && item.content.trim() !== '')) {
    test(`paste: ${entry.name}`, async ({ page }) => {
      await openOracle(page)
      await importPasted(page, entry.content as string)
      await expectRefusedReadably(page, entry.message)
    })
  }

  test('paste: an empty paste box gives a readable hint and loads nothing', async ({ page }) => {
    await openOracle(page)
    await page.getByRole('button', { name: 'Load pasted text' }).click()
    await expect(page.getByRole('alert').filter({ hasText: 'There is no text to load' })).toBeVisible()
    await expect(page.getByText('No model loaded', { exact: true }).first()).toBeVisible()
  })

  test('a dependency cycle is named E_CYCLE and names the variables in the loop', async ({ page }) => {
    // D-01: the engine reports the cycle as ["accepted","accepted"], a variable that is not in the loop.
    test.fail(true, 'D-01 engine (src/core/order.ts findCycle) names the wrong variables in E_CYCLE details')
    await openOracle(page)
    await importFile(page, 'cycle.json', cyclicModel())
    const report = page.locator('.oracle-report')
    await expect(report.locator('.be-notice__code code')).toHaveText('E_CYCLE')
    await expect(report).toContainText(/season_factor|paid_visits/)
    await expect(docBar(page).getByText('Invalid', { exact: true })).toBeVisible()
  })

  test('a file over 1 MB is refused and not read', async ({ page }) => {
    await openOracle(page)
    const padded = pumpkinModelText() + ' '.repeat(ONE_MEGABYTE + 1024)
    await importFile(page, 'huge.json', padded)
    await expect(page.getByRole('alert').filter({ hasText: /larger than 1 MB/ })).toBeVisible()
    await expect(page.getByText('No model loaded', { exact: true }).first()).toBeVisible()
    await expect(docBar(page).getByText('Valid', { exact: true })).toHaveCount(0)
  })

  test('a large file under the engine limit (900,000 bytes) is still read and is Valid', async ({ page }) => {
    await openOracle(page)
    // Size is measured in bytes: the model contains non-ASCII characters, so string length is not enough.
    const padded = pumpkinModelText() + ' '.repeat(900_000 - Buffer.byteLength(pumpkinModelText(), 'utf8'))
    await importFile(page, 'big-but-ok.json', padded)
    await expect(docBar(page).getByText('Valid', { exact: true })).toBeVisible()
  })

  test('a file between the engine limit (1,000,000 bytes) and the 1 MiB upload limit gets a readable engine error', async ({ page }) => {
    // Observation O-1: the upload check uses 1 MiB (1,048,576 bytes), the engine uses 1,000,000 bytes.
    await openOracle(page)
    const padded = pumpkinModelText() + ' '.repeat(1_020_000 - Buffer.byteLength(pumpkinModelText(), 'utf8'))
    await importFile(page, 'between-limits.json', padded)
    await expectRefusedReadably(page, /E_LIMIT_EXCEEDED/)
  })

  test('a 2,000-level nested array (file) does not crash the page', async ({ page }) => {
    await openOracle(page)
    await importFile(page, 'deep.json', '['.repeat(2000) + ']'.repeat(2000))
    await expectRefusedReadably(page, /does not look like a model|did not pass validation|could not|E_[A-Z_]+/)
  })

  test('a 2,000-level nested object in an unused field is accepted or refused, never a crash', async ({ page }) => {
    await openOracle(page)
    let nested: unknown = 1
    for (let level = 0; level < 2000; level += 1) nested = { a: nested }
    const model = { ...JSON.parse(pumpkinModelText()), extra: nested }
    await importFile(page, 'deep-object.json', JSON.stringify(model))
    // Wait for the engine's verdict (either badge), then require the page to be intact.
    await expect(docBar(page).getByText(/^(Valid|Invalid)$/)).toBeVisible()
    await expect(page.getByRole('heading', { level: 1, name: 'The Oracle' })).toBeVisible()
    await expect(page.locator('.oracle-report')).toContainText(/passed validation|did not pass validation/)
  })

  /** A copy of the example whose season_factor equation is nested `depth` levels deep. */
  const deepEquationModel = (depth: number): string => {
    const model = JSON.parse(pumpkinModelText()) as { variables: { id: string; expr?: unknown }[] }
    let expr: unknown = { op: 'lit', value: 1 }
    for (let level = 0; level < depth; level += 1) expr = { op: 'add', args: [expr, { op: 'lit', value: 1 }] }
    const target = model.variables.find((entry) => entry.id === 'season_factor')
    if (!target) throw new Error('example model changed: season_factor is missing')
    target.expr = expr
    return JSON.stringify(model)
  }

  for (const [depth, accepted] of [
    [100, /E_LIMIT_EXCEEDED|E_SCHEMA/],
    // At 5,000 levels the engine throws (D-02), and the studio turns the throw into X_ENGINE_FAILURE.
    [5000, /E_LIMIT_EXCEEDED|E_SCHEMA|X_ENGINE_FAILURE/],
  ] as const) {
    test(`an equation nested ${depth} levels deep is refused readably, never a crash`, async ({ page }) => {
      await openOracle(page)
      await importFile(page, 'deep-expr.json', deepEquationModel(depth))
      await expect(docBar(page).getByText('Invalid', { exact: true })).toBeVisible()
      await expectRefusedReadably(page, accepted)
      // The rest of the studio still opens on the rejected model without crashing.
      await page.getByRole('button', { name: 'Continue to Web of Fate' }).click()
      await expect(page.getByRole('heading', { level: 1, name: 'Web of Fate' })).toBeVisible()
    })
  }

  test('an equation nested 5000 levels deep gets a coded engine verdict, not an internal failure', async ({ page }) => {
    // D-02: the engine throws "Maximum call stack size exceeded" instead of returning E_LIMIT_EXCEEDED.
    test.fail(true, 'D-02 engine (src/core) throws on very deep expressions instead of returning a coded error')
    await openOracle(page)
    await importFile(page, 'deep-expr.json', deepEquationModel(5000))
    await expectRefusedReadably(page, /E_LIMIT_EXCEEDED|E_SCHEMA/)
  })
})
