/**
 * Vite + Vitest configuration.
 * One file configures both the dev/build pipeline and the test runner so they
 * resolve modules identically (the core engine is tested exactly as it ships).
 */
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  // Relative base lets the static build be hosted from any sub-path.
  base: './',
  test: {
    // The analytical core is pure TypeScript: no DOM needed, so tests stay fast.
    environment: 'node',
    include: ['tests/**/*.test.ts', 'src/**/*.test.ts'],
    // Playwright browser smoke tests live in tests/smoke and run via `npm run smoke`.
    exclude: ['tests/smoke/**', 'node_modules/**', 'dist/**'],
  },
})
