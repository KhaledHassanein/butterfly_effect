/**
 * Tiny class-name joiner used by the UI primitives.
 * Why: avoids a new dependency for a one-line job.
 */

/**
 * Join class names, skipping falsy values.
 * @param parts class names, or false/undefined/null/'' to skip
 * @returns one space-separated class string
 */
export function cx(...parts: readonly (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ')
}
