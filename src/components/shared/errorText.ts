/**
 * errorText: safe text for the structured `details` of an engine error.
 * Why: details are arbitrary data; showing them must never throw or flood the screen.
 */
import { t } from '../../app/strings.ts'

/** Longest detail value shown before it is cut, so one huge value cannot flood the screen. */
const DETAIL_MAX_CHARS = 200

/**
 * Turn any detail value into short text without ever throwing.
 * @param value anything the engine put in `details`
 * @returns text of at most 200 characters; a catalogue fallback when it cannot be written
 */
export function stringifyDetail(value: unknown): string {
  let text: string
  try {
    text = typeof value === 'string' ? value : (JSON.stringify(value) ?? String(value))
  } catch {
    return t('shared.error.valueUnreadable')
  }
  return text.length > DETAIL_MAX_CHARS ? `${text.slice(0, DETAIL_MAX_CHARS)}…` : text
}
