/**
 * Playwright configuration for the browser smoke suite (`npm run smoke`).
 *
 * What: runs the specs in tests/smoke in Chromium against the PRODUCTION build, served by
 * `vite preview` on a fixed port.
 * Why: a unit test passing does not show that the built site works in a real browser. The dev
 * server is deliberately not tested, because it differs from what is shipped.
 */
import { defineConfig, devices } from '@playwright/test'

const PORT = 4179

export default defineConfig({
  testDir: 'tests/smoke',
  testMatch: '**/*.spec.ts',
  outputDir: 'test-results',
  fullyParallel: true,
  workers: 4,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    acceptDownloads: true,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // --bypass-lock: Vite 8 refuses a second preview server in the same project folder, and a
    // developer may already have one running. The test server uses its own fixed port.
    command: `npm run build && npx vite preview --port ${PORT} --strictPort --bypass-lock`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 240_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
})
