/**
 * Keyed catalogue of every user-facing string (English, the fallback locale).
 * Components never hard-code text: they call t('key'). This keeps the app
 * translatable later without touching component code.
 *
 * The catalogue is split by area under ./strings/ so that each area has one
 * owner and two people never edit the same file. This file only merges them.
 */
import { CHART_STRINGS } from './strings/charts.ts'
import { COMMON_STRINGS } from './strings/common.ts'
import { ERROR_STRINGS } from './strings/errors.ts'
import { EXPLORER_STRINGS } from './strings/explorer.ts'
import { LANDING_STRINGS } from './strings/landing.ts'
import { METHODOLOGY_STRINGS } from './strings/methodology.ts'
import { ORACLE_STRINGS } from './strings/oracle.ts'
import { PUMPKIN_CO_STRINGS } from './strings/pumpkinCo.ts'
import { STAGE_STRINGS } from './strings/stages.ts'
import { WORKSPACE_STRINGS } from './strings/workspaces.ts'

const BRAND_STRINGS = {
  'brand.name': 'Butterfly Effect',
  'brand.tagline': 'One decision. A thousand possible futures.',
  'brand.logoAlt': 'Butterfly Effect logo',
  'studio.crash.title': 'This screen could not be shown',
  'studio.crash.body':
    'Something in this screen failed while reading the model. Nothing was calculated. You can open another stage, or load a different model from the Oracle. The technical message is below.',
} as const

const EN = {
  ...BRAND_STRINGS,
  ...COMMON_STRINGS,
  ...ERROR_STRINGS,
  ...STAGE_STRINGS,
  ...METHODOLOGY_STRINGS,
  ...LANDING_STRINGS,
  ...PUMPKIN_CO_STRINGS,
  ...ORACLE_STRINGS,
  ...EXPLORER_STRINGS,
  ...WORKSPACE_STRINGS,
  ...CHART_STRINGS,
} as const

/** Every valid catalogue key; a typo is a compile error. */
export type StringKey = keyof typeof EN

/** Values that may fill a `{name}` placeholder. */
export type StringParams = Readonly<Record<string, string | number>>

/**
 * Look up a user-facing string.
 * @param key catalogue key
 * @param params optional values replacing `{name}` placeholders in the text
 * @returns the English text with placeholders filled in
 */
export function t(key: StringKey, params: StringParams = {}): string {
  // One pass over the template: a value is inserted literally and is never
  // scanned again, so text inside a value cannot act as another placeholder.
  return (EN[key] as string).replace(/\{(\w+)\}/g, (placeholder: string, name: string) =>
    Object.hasOwn(params, name) ? String(params[name]) : placeholder,
  )
}

/**
 * Type guard: is this run-time string a catalogue key?
 * @param key candidate key
 * @returns true when the catalogue contains it
 */
export function hasString(key: string): key is StringKey {
  return Object.hasOwn(EN, key)
}

/**
 * Look up a string whose key is only known at run time (for example
 * `error.<CODE>` built from an engine error code).
 * @param key candidate catalogue key
 * @param fallback key used when the candidate is not in the catalogue
 * @param params optional placeholder values
 * @returns the text for `key`, or for `fallback` when `key` is unknown
 */
export function tDynamic(key: string, fallback: StringKey, params: StringParams = {}): string {
  return t(hasString(key) ? key : fallback, params)
}
