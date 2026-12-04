/**
 * Keyed catalogue of every user-facing string (English, the fallback locale).
 * Components never hard-code text: they call t('key'). This keeps the app
 * translatable later without touching component code.
 */

const EN = {
  'brand.name': 'Butterfly Effect',
  'brand.tagline': 'One decision. A thousand possible futures.',
  'brand.logoAlt': 'Butterfly Effect logo',
  'scaffold.status':
    'Project scaffold ready. The simulation engine and studio are not built yet.',
} as const

/** Every valid catalogue key; a typo is a compile error. */
export type StringKey = keyof typeof EN

/**
 * Look up a user-facing string.
 * @param key catalogue key
 * @param params optional values replacing `{name}` placeholders in the text
 * @returns the English text with placeholders filled in
 */
export function t(key: StringKey, params: Record<string, string | number> = {}): string {
  let text: string = EN[key]
  for (const [name, value] of Object.entries(params)) {
    text = text.replaceAll(`{${name}}`, String(value))
  }
  return text
}
