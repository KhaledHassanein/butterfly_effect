/**
 * Responsive layout at phone, tablet and laptop sizes.
 *
 * What: at 390x844, 768x1024 and 1366x900, with the example loaded and a selection active, visits
 * all six stages and checks that the page never scrolls sideways, that every stage is reachable
 * through the navigation, and that the chart and the graph have a real size inside the screen.
 * Why: a studio that only works at one width is not usable on a phone. Layout is checked by
 * measurement, not by screenshot comparison. Synthetic model only.
 */
import { expect, goStage, openExample, SELECTIONS, STAGES, test } from './fixtures.ts'
import type { Page } from '@playwright/test'

const VIEWPORTS = [
  { name: 'phone 390x844', width: 390, height: 844 },
  { name: 'tablet 768x1024', width: 768, height: 1024 },
  { name: 'laptop 1366x900', width: 1366, height: 900 },
] as const

/** Elements that stick out past the right edge of the page (the usual cause of sideways scrolling). */
async function overflowReport(page: Page): Promise<{ overflow: number; offenders: string[] }> {
  return page.evaluate(() => {
    const root = document.documentElement
    const limit = root.clientWidth
    const offenders: string[] = []
    for (const element of Array.from(document.body.querySelectorAll('*'))) {
      if (element.closest('.be-table-wrap, .chart-host, [hidden]')) continue
      const box = element.getBoundingClientRect()
      if (box.width > 0 && box.right > limit + 1) {
        offenders.push(`${element.tagName.toLowerCase()}.${String((element as HTMLElement).className).slice(0, 40)} right=${Math.round(box.right)}`)
      }
    }
    return { overflow: root.scrollWidth - root.clientWidth, offenders: offenders.slice(0, 6) }
  })
}

/**
 * Count drawn pixels in the outermost 3 columns of each graph canvas layer. Ink there means the
 * drawing runs past the edge of its box, that is, the graph is cropped.
 */
async function graphEdgeInk(page: Page): Promise<{ left: number; right: number }> {
  return page.evaluate(() => {
    const total = { left: 0, right: 0 }
    const edge = 3
    for (const canvas of Array.from(document.querySelectorAll('.graph-canvas canvas')) as HTMLCanvasElement[]) {
      const context = canvas.getContext('2d')
      if (!context || canvas.width === 0) continue
      const ink = (x: number) => {
        const data = context.getImageData(x, 0, edge, canvas.height).data
        let count = 0
        for (let index = 3; index < data.length; index += 4) if ((data[index] ?? 0) > 0) count += 1
        return count
      }
      total.left += ink(0)
      total.right += ink(canvas.width - edge)
    }
    return total
  })
}

for (const viewport of VIEWPORTS) {
  test.describe(`responsive: ${viewport.name}`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } })

    test('landing has no horizontal overflow and shows both actions', async ({ page }) => {
      await page.goto('/#/')
      await expect(page.getByRole('button', { name: 'Open the example scenario' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Import your own model' })).toBeVisible()
      const report = await overflowReport(page)
      expect(report.overflow, JSON.stringify(report.offenders)).toBeLessThanOrEqual(0)
    })

    for (const stage of STAGES) {
      test(`${stage}: no horizontal overflow, reachable from the navigation`, async ({ page }) => {
        await openExample(page)
        await goStage(page, 'realities')
        await page.getByRole('button', { name: SELECTIONS.adsAndTemps, exact: true }).click()
        await expect(page.locator('section.be-objective').first()).toBeVisible()

        await goStage(page, stage)
        if (stage === 'realities') await expect(page.locator('.chart-host[role=img] svg').first()).toBeAttached()
        const report = await overflowReport(page)
        expect(report.overflow, `${stage}: ${JSON.stringify(report.offenders)}`).toBeLessThanOrEqual(0)
      })
    }

    test('chart has a real size and fits the screen', async ({ page }) => {
      await openExample(page)
      await goStage(page, 'realities')
      await page.getByRole('button', { name: SELECTIONS.adsAndTemps, exact: true }).click()
      const chart = page.locator('.chart-host[role=img]')
      await expect(chart.locator('svg path').first()).toBeAttached()
      const box = await chart.boundingBox()
      expect(box?.width ?? 0).toBeGreaterThan(200)
      expect(box?.height ?? 0).toBeGreaterThan(150)
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(viewport.width + 1)
    })

    test('dependency graph has a real size and fits the screen', async ({ page }) => {
      await openExample(page)
      await page.getByRole('tab', { name: 'Dependency graph' }).click()
      const canvas = page.locator('.graph-canvas')
      await expect(canvas).toBeVisible()
      await expect(canvas.locator('canvas').first()).toBeAttached()
      const box = await canvas.boundingBox()
      expect(box?.width ?? 0).toBeGreaterThan(200)
      expect(box?.height ?? 0).toBeGreaterThan(150)
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(viewport.width + 1)
      // The graph's text list is also on the page for small screens and screen readers.
      await expect(page.getByRole('list', { name: 'Variables and the variables their equations read' })).toBeVisible()
    })

    test('dependency graph drawing is not cropped at the edge of its box', async ({ page }) => {
      // D-04: at 390 px wide the graph runs past both edges of its box and "Fit" does not help.
      await openExample(page)
      await page.getByRole('tab', { name: 'Dependency graph' }).click()
      await expect(page.locator('.graph-canvas canvas').first()).toBeAttached()
      await page.getByRole('button', { name: 'Fit the graph to the view' }).click()
      // Poll, so a layout that is still settling gets a moment before it is judged.
      await expect.poll(() => graphEdgeInk(page), { timeout: 3000, message: 'drawn pixels in the outer 3 columns' }).toEqual({ left: 0, right: 0 })
    })

    test('the dependency graph tab and the Oracle import panel stay within the screen', async ({ page }) => {
      await openExample(page)
      await page.getByRole('tab', { name: 'Dependency graph' }).click()
      await expect(page.locator('.graph-canvas')).toBeVisible()
      const graphReport = await overflowReport(page)
      expect(graphReport.overflow, JSON.stringify(graphReport.offenders)).toBeLessThanOrEqual(0)
      await goStage(page, 'oracle')
      await expect(page.getByLabel('Or paste model JSON')).toBeVisible()
      const oracleReport = await overflowReport(page)
      expect(oracleReport.overflow, JSON.stringify(oracleReport.offenders)).toBeLessThanOrEqual(0)
    })
  })
}
