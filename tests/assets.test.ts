/**
 * Verifies the supplied asset pack: every manifest entry exists in
 * public/assets, is non-empty and has the expected file signature.
 * Owned by Claude Code (scaffold). Core engine tests are owned by Kiro.
 */
import { readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ASSETS } from '../src/app/assetManifest.ts'

const ASSET_ROOT = resolve(import.meta.dirname, '..', 'public', 'assets')

describe('supplied asset pack', () => {
  for (const [name, relativePath] of Object.entries(ASSETS)) {
    it(`${name} (${relativePath}) exists and is a valid ${relativePath.split('.').pop()}`, () => {
      const fullPath = resolve(ASSET_ROOT, relativePath)
      expect(statSync(fullPath).size).toBeGreaterThan(0)

      const bytes = readFileSync(fullPath)
      if (relativePath.endsWith('.svg')) {
        const text = bytes.toString('utf8')
        expect(text).toContain('<svg')
        expect(text).toContain('</svg>')
      } else {
        // WAV container: "RIFF" .... "WAVE"
        expect(bytes.subarray(0, 4).toString('ascii')).toBe('RIFF')
        expect(bytes.subarray(8, 12).toString('ascii')).toBe('WAVE')
      }
    })
  }
})
