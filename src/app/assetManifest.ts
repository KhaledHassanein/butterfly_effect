/**
 * Manifest of the supplied original asset pack (public/assets).
 * The UI references assets only through this file, and tests/assets.test.ts
 * checks every entry exists on disk, so a renamed or missing file fails CI
 * instead of silently breaking the page.
 *
 * Illustrations live flat in assets/visuals (no nested image folders), large
 * artwork is stored as WebP, and artwork that depicts charts, figures or
 * dashboards is not accepted: a picture must never look like a result.
 *
 * All assets are decorative. None of them is, or may be presented as,
 * computed analytical output (see BUILD_HANDOFF.md section 7).
 */

/** Paths relative to public/assets. */
export const ASSETS = {
  logo: 'brand/logo.svg',
  wordmark: 'brand/wordmark.svg',
  hero: 'visuals/hero.svg',
  grid: 'visuals/grid.svg',
  timeline: 'visuals/timeline.svg',
  /** Cinematic landing backdrop: an observatory at night. A scene only, no data. */
  observatoryMoonlight: 'visuals/observatory-moonlight.webp',
  /** Scene for the fictional shop example: a packing workshop. A scene only, no data. */
  packingWorkshop: 'visuals/packing-workshop.webp',
  socialCover: 'social/cover.svg',
  audioReveal: 'audio/reveal.wav',
  audioResolve: 'audio/resolve.wav',
} as const

export type AssetPath = (typeof ASSETS)[keyof typeof ASSETS]

/**
 * Build a URL for a manifest asset that works wherever the static site is hosted.
 * @param path a value from ASSETS
 * @returns URL relative to the deployed base path
 */
export function assetUrl(path: AssetPath): string {
  return `${import.meta.env.BASE_URL}assets/${path}`
}
