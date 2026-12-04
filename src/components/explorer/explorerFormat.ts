/**
 * Explorer display helpers: safe, read-only text for parts of an unvalidated document.
 *
 * What: turn authored fields (labels, distributions, bounds, equations) into display text.
 * Why: before the engine validates a document, any field may be missing or the wrong type. These
 * helpers never throw and never compute a model quantity. They print what is written, using the
 * shared formatters, and fall back to an empty or dash value for anything unreadable.
 */
import type { Distribution, Expr, Variable } from '../../app/engine/contract.ts'
import { t } from '../../app/strings.ts'
import { formatExpr } from '../../app/view/exprFormat.ts'
import { formatQuantity } from '../../app/view/format.ts'

/** A string field as written, or an empty string when it is missing or not text. */
export function textOf(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

/** A number field as written, or undefined when it is missing or not a finite number. */
export function numberOf(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

/** The unit as written, or the "no unit" text. */
export function unitText(variable: Variable): string {
  return textOf(variable.unit) || t('explorer.unit.none')
}

/** The source kind's display name; an empty string when the kind is missing or unknown. */
export function sourceKindText(variable: Variable): string {
  const kind: unknown = variable.source?.kind
  return kind === 'assumption' || kind === 'data' || kind === 'literature' || kind === 'expert'
    ? t(`explorer.source.${kind}`)
    : ''
}

/**
 * Print an equation without ever throwing.
 * @param expr the authored expression (possibly malformed in an unvalidated document)
 * @returns infix text, or null when the tree cannot be printed
 */
export function safeFormatExpr(expr: Expr | undefined): string | null {
  try {
    return expr ? formatExpr(expr) : null
  } catch {
    return null
  }
}

/**
 * Describe an authored distribution in words, with its numbers exactly as written.
 * @param distribution the distribution from the document
 * @returns a sentence, or an empty string when its shape is unreadable
 */
export function describeDistribution(distribution: Distribution | undefined): string {
  if (!distribution) return ''
  const q = (value: unknown) => formatQuantity(numberOf(value))
  switch (distribution.kind) {
    case 'fixed':
      return t('explorer.dist.fixed', { value: q(distribution.value) })
    case 'uniform':
      return t('explorer.dist.uniform', { min: q(distribution.min), max: q(distribution.max) })
    case 'triangular':
      return t('explorer.dist.triangular', {
        min: q(distribution.min),
        mode: q(distribution.mode),
        max: q(distribution.max),
      })
    default:
      return ''
  }
}

/**
 * Describe a variable's authored bounds.
 * @param variable the variable
 * @returns text such as "From 0 to 10", or the "no bounds" text
 */
export function describeBounds(variable: Variable): string {
  const min = numberOf(variable.bounds?.min)
  const max = numberOf(variable.bounds?.max)
  if (min !== undefined && max !== undefined) {
    return t('explorer.inspector.boundsBoth', { min: formatQuantity(min), max: formatQuantity(max) })
  }
  if (min !== undefined) return t('explorer.inspector.boundsMin', { min: formatQuantity(min) })
  if (max !== undefined) return t('explorer.inspector.boundsMax', { max: formatQuantity(max) })
  return t('explorer.inspector.boundsNone')
}
