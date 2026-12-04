/**
 * Hand-written accessibility checks (no axe-core: no new packages).
 *
 * What: one h1 per screen, accessible names on every button, input, select and textarea, alt
 * text on images, no positive tabindex, landmarks, language, and reduced-motion behaviour.
 * Why: these are the cheap, high-value rules that catch most real problems. They are NOT a
 * full accessibility audit: contrast, screen-reader speech and zoom are not verified here.
 * Synthetic model only.
 */
import { expect, goStage, openExample, SELECTIONS, STAGES, test } from './fixtures.ts'
import type { Page } from '@playwright/test'

/** Visible interactive elements whose accessible name cannot be worked out. */
async function unnamedControls(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const text = (node: Element | null) => (node?.textContent ?? '').replace(/\s+/g, ' ').trim()
    const nameOf = (element: Element): string => {
      const label = element.getAttribute('aria-label')
      if (label && label.trim()) return label.trim()
      const by = element.getAttribute('aria-labelledby')
      if (by) {
        const joined = by.split(/\s+/).map((id) => text(document.getElementById(id))).join(' ').trim()
        if (joined) return joined
      }
      const labels = (element as HTMLInputElement).labels
      if (labels && labels.length > 0) {
        const joined = Array.from(labels).map((entry) => text(entry)).join(' ').trim()
        if (joined) return joined
      }
      if (element.tagName === 'BUTTON' || element.getAttribute('role') === 'tab') {
        const inner = text(element)
        if (inner) return inner
        const img = element.querySelector('img[alt]:not([alt=""])')
        if (img) return img.getAttribute('alt') ?? ''
      }
      return element.getAttribute('title')?.trim() ?? ''
    }
    const visible = (element: Element) => {
      if (element.closest('[aria-hidden="true"], [hidden]')) return false
      const style = getComputedStyle(element)
      const box = element.getBoundingClientRect()
      return style.visibility !== 'hidden' && style.display !== 'none' && box.width > 0 && box.height > 0
    }
    const selector = 'button, input:not([type=hidden]), select, textarea, [role=button], [role=tab], [role=checkbox], [role=switch], summary, a[href]'
    return Array.from(document.querySelectorAll(selector))
      .filter(visible)
      .filter((element) => nameOf(element) === '' && text(element) === '')
      .map((element) => `${element.tagName.toLowerCase()}.${String((element as HTMLElement).className).slice(0, 40)}`)
  })
}

/** Every structural rule in one pass: returns a list of human-readable problems. */
async function structuralProblems(page: Page): Promise<string[]> {
  const problems = await page.evaluate(() => {
    const found: string[] = []
    const h1 = Array.from(document.querySelectorAll('h1')).filter((el) => !el.closest('[hidden]'))
    if (h1.length !== 1) found.push(`expected exactly one h1, found ${h1.length}`)
    for (const image of Array.from(document.querySelectorAll('img'))) {
      if (!image.hasAttribute('alt')) found.push(`img without alt attribute: ${image.getAttribute('src')}`)
      // alt="" is correct for decorative art (it is skipped by screen readers); a missing alt is the defect.
    }
    for (const element of Array.from(document.querySelectorAll('[tabindex]'))) {
      if (Number(element.getAttribute('tabindex')) > 0) found.push(`positive tabindex on ${element.tagName.toLowerCase()}`)
    }
    if (document.querySelectorAll('main').length !== 1) found.push(`expected exactly one main landmark, found ${document.querySelectorAll('main').length}`)
    if (!document.documentElement.lang) found.push('html element has no lang attribute')
    if (!document.title.trim()) found.push('document has no title')
    const ids = Array.from(document.querySelectorAll('[id]')).map((el) => el.id)
    const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index)
    if (duplicates.length > 0) found.push(`duplicate ids: ${Array.from(new Set(duplicates)).join(', ')}`)
    // Charts must be exposed as images with a description.
    for (const chart of Array.from(document.querySelectorAll('.chart-host[role=img]'))) {
      if (!(chart.getAttribute('aria-label') ?? '').trim()) found.push('chart without aria-label')
    }
    for (const table of Array.from(document.querySelectorAll('table'))) {
      if (!table.querySelector('caption')) found.push('table without caption')
    }
    return found
  })
  return [...problems, ...(await unnamedControls(page)).map((entry) => `control without accessible name: ${entry}`)]
}

test.describe('accessibility basics', () => {
  test('landing page passes the structural rules', async ({ page }) => {
    await page.goto('/#/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect(await structuralProblems(page)).toEqual([])
  })

  for (const stage of STAGES) {
    test(`${stage}: exactly one h1, named controls, alt text, no positive tabindex`, async ({ page }) => {
      await openExample(page)
      await goStage(page, 'realities')
      await page.getByRole('button', { name: SELECTIONS.adsAndTemps, exact: true }).click()
      await expect(page.locator('.chart-host[role=img]')).toBeVisible()
      await goStage(page, stage)
      if (stage === 'web') {
        await page.getByRole('tab', { name: 'Dependency graph' }).click()
        await expect(page.locator('.graph-canvas')).toBeVisible()
      }
      expect(await structuralProblems(page)).toEqual([])
    })
  }

  test('studio screens with no model loaded also pass the structural rules', async ({ page }) => {
    for (const stage of STAGES) {
      await page.goto(`/#/studio/${stage}`)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect(await structuralProblems(page), `stage ${stage}`).toEqual([])
    }
  })

  test('status messages use live regions and the nav marks the current stage', async ({ page }) => {
    await openExample(page)
    await expect(page.getByRole('navigation', { name: 'Studio stages' }).locator('[aria-current=page]')).toHaveCount(1)
    await goStage(page, 'realities')
    await expect(page.getByRole('navigation', { name: 'Studio stages' }).getByRole('button', { name: /^Parallel Realities/ })).toHaveAttribute('aria-current', 'page')
    await page.getByRole('checkbox', { name: /Double ad spend for the whole 14 days/ }).check()
    await page.getByRole('checkbox', { name: /Double ad spend during pre-peak and peak/ }).check()
    // The engine's refusal is announced (role=alert) rather than appearing silently.
    await expect(page.getByRole('alert').filter({ hasText: 'E_INTERVENTION_CONFLICT' }).first()).toBeVisible()
  })
})

test.describe('reduced motion', () => {
  test.use({ colorScheme: 'dark', reducedMotion: 'reduce' })

  test('charts and graph still work with prefers-reduced-motion: reduce', async ({ page }) => {
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true)
    await openExample(page)
    await page.getByRole('tab', { name: 'Dependency graph' }).click()
    const canvas = page.locator('.graph-canvas')
    await expect(canvas).toBeVisible()
    expect((await canvas.boundingBox())?.height ?? 0).toBeGreaterThan(100)
    await goStage(page, 'realities')
    await page.getByRole('button', { name: SELECTIONS.adsAndTemps, exact: true }).click()
    const chart = page.locator('.chart-host[role=img]')
    await expect(chart.locator('svg path').first()).toBeAttached()
    expect(await chart.locator('svg path').count()).toBeGreaterThan(2)
  })

  test('no long CSS animations or transitions run under reduced motion', async ({ page }) => {
    await openExample(page)
    await goStage(page, 'realities')
    await page.getByRole('button', { name: SELECTIONS.adsAndTemps, exact: true }).click()
    await expect(page.locator('.chart-host[role=img]')).toBeVisible()
    const offenders = await page.evaluate(() => {
      const seconds = (value: string) => Math.max(0, ...value.split(',').map((part) => Number.parseFloat(part) * (part.trim().endsWith('ms') ? 0.001 : 1)))
      const found: string[] = []
      for (const element of Array.from(document.querySelectorAll('*'))) {
        const style = getComputedStyle(element)
        const animates = style.animationName !== 'none' && seconds(style.animationDuration) > 0.05
        const transitions = style.transitionProperty !== 'none' && seconds(style.transitionDuration) > 0.05
        if (animates || transitions) found.push(`${element.tagName.toLowerCase()}.${String((element as HTMLElement).className).slice(0, 40)}`)
      }
      return Array.from(new Set(found)).slice(0, 15)
    })
    expect(offenders).toEqual([])
  })
})
