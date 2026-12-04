/**
 * Display formatting: turning engine numbers into text.
 *
 * What: locale-aware number, money and share formatting, used by every view.
 * Why: one place decides display precision, so two screens never show the same
 * engine value differently. These functions only format; they never derive a
 * new model quantity. Rounding is for display only (foundation item 31) and
 * `Intl.NumberFormat` rounds half away from zero by default, as required.
 */

/** Significant digits shown for model quantities. */
export const DISPLAY_SIGNIFICANT_DIGITS = 6
/** Cents in one currency unit; costs and budgets are integer cents in the engine. */
export const CENTS_PER_UNIT = 100

const quantityFormat = new Intl.NumberFormat(undefined, { maximumSignificantDigits: DISPLAY_SIGNIFICANT_DIGITS })
const integerFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 })
const moneyFormat = new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const shareFormat = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 })
const signedFormat = new Intl.NumberFormat(undefined, {
  maximumSignificantDigits: DISPLAY_SIGNIFICANT_DIGITS,
  signDisplay: 'exceptZero',
})

/**
 * Format a model quantity.
 * @param value a finite number from the engine or the model document
 * @returns text with at most six significant digits; an em dash for a missing value
 */
export function formatQuantity(value: number | null | undefined): string {
  return value === null || value === undefined || !Number.isFinite(value) ? '—' : quantityFormat.format(value)
}

/** Format a difference with an explicit sign (for example an engine `delta` or `difference`). */
export function formatSigned(value: number | null | undefined): string {
  return value === null || value === undefined || !Number.isFinite(value) ? '—' : signedFormat.format(value)
}

/** Format a count (runs, ticks, candidates). */
export function formatCount(value: number): string {
  return integerFormat.format(value)
}

/**
 * Format integer cents as currency units with two decimals (a unit conversion for display).
 * The model is fictional, so no currency symbol is attached.
 */
export function formatCents(cents: number | null | undefined): string {
  return cents === null || cents === undefined || !Number.isFinite(cents) ? '—' : moneyFormat.format(cents / CENTS_PER_UNIT)
}

/** Format a share between 0 and 1 (for example the engine's breach `probability`) as a percentage. */
export function formatShare(share: number): string {
  return shareFormat.format(share)
}

/** Characters of the fingerprint hash shown in compact places; the full value is always available. */
const FINGERPRINT_PREVIEW_LENGTH = 12

/**
 * Shorten a model fingerprint for display.
 * @param fingerprint the engine's "sha256:<hex>" string
 * @returns the first twelve hex characters
 */
export function shortFingerprint(fingerprint: string): string {
  return fingerprint.replace(/^sha256:/, '').slice(0, FINGERPRINT_PREVIEW_LENGTH)
}
