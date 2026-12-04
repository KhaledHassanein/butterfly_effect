/**
 * QA: display formatting. Missing values show an em dash; numbers are never invented.
 * Locale-tolerant: assertions look at digits only, because the default locale varies by machine.
 */
import { describe, expect, it } from 'vitest'
import {
  CENTS_PER_UNIT,
  DISPLAY_SIGNIFICANT_DIGITS,
  formatCents,
  formatCount,
  formatQuantity,
  formatShare,
  formatSigned,
  shortFingerprint,
} from '../../src/app/view/format.ts'

const digits = (text: string): string => text.replace(/\D/g, '')

describe('missing and non-finite values give an em dash', () => {
  const missing = [null, undefined, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]
  it.each(missing)('formatQuantity, formatSigned and formatCents of %s', (value) => {
    expect(formatQuantity(value)).toBe('—')
    expect(formatSigned(value)).toBe('—')
    expect(formatCents(value)).toBe('—')
  })
})

describe('formatCents', () => {
  it('shows cents as units with two decimals', () => {
    expect(digits(formatCents(12345))).toBe('12345')
    expect(formatCents(12345)).toMatch(/123.45$/)
    expect(digits(formatCents(0))).toBe('000')
    expect(digits(formatCents(5))).toBe('005')
    expect(digits(formatCents(300000))).toBe('300000')
    expect(CENTS_PER_UNIT).toBe(100)
  })

  it('keeps the sign of a negative amount', () => {
    expect(formatCents(-5)).toMatch(/[-−]/)
    expect(digits(formatCents(-5))).toBe('005')
  })
})

describe('formatQuantity', () => {
  it('shows at most six significant digits', () => {
    expect(DISPLAY_SIGNIFICANT_DIGITS).toBe(6)
    expect(digits(formatQuantity(1234567.891))).toBe('1234570')
    expect(digits(formatQuantity(0.1 + 0.2))).toBe('03')
    expect(digits(formatQuantity(1 / 3))).toBe('0333333')
    expect(digits(formatQuantity(42))).toBe('42')
  })

  it('rounds half away from zero for display', () => {
    // 1234565 sits exactly on a rounding tie at six significant digits.
    expect(digits(formatQuantity(1234565))).toBe('1234570')
    expect(formatQuantity(-1234565)).toMatch(/[-−]/)
    expect(digits(formatQuantity(-1234565))).toBe('1234570')
  })

  it('does not change zero', () => {
    expect(digits(formatQuantity(0))).toBe('0')
  })
})

describe('formatSigned', () => {
  it('marks direction for non-zero values and not for zero', () => {
    expect(formatSigned(-2.5)).toMatch(/[-−]/)
    expect(digits(formatSigned(0))).toBe('0')
    expect(formatSigned(0)).not.toMatch(/[-−+]/)
    if (new Intl.NumberFormat().resolvedOptions().locale.startsWith('en')) expect(formatSigned(2.5)).toContain('+')
  })
})

describe('formatCount and formatShare', () => {
  it('formats a count as a whole number', () => {
    expect(digits(formatCount(1000))).toBe('1000')
    expect(digits(formatCount(7))).toBe('7')
  })

  it('formats a share as a percentage with at most one decimal', () => {
    expect(digits(formatShare(0.1234))).toBe('123')
    expect(digits(formatShare(1))).toBe('100')
    expect(digits(formatShare(0))).toBe('0')
    expect(formatShare(0.5)).toMatch(/%/)
  })
})

describe('shortFingerprint', () => {
  it('drops the sha256 prefix and keeps twelve characters', () => {
    expect(shortFingerprint('sha256:0123456789abcdef0123')).toBe('0123456789ab')
  })

  it('leaves short or unprefixed input alone', () => {
    expect(shortFingerprint('abc')).toBe('abc')
    expect(shortFingerprint('sha256:')).toBe('')
    expect(shortFingerprint('0123456789abcdef')).toBe('0123456789ab')
  })
})
