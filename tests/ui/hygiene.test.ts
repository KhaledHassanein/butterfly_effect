/**
 * QA: source hygiene scan. Reads every file under src/ and checks the project's hard rules:
 * no test code in production, no eval, no Math.random, no inline colours, no physical CSS
 * properties (RTL safety), no fixture or mock wording, no network calls.
 *
 * A failure here lists the file, line and text so it can be fixed or argued; the test is not
 * weakened to make it pass. Comments are stripped first, so comments that explain an absence
 * ("there is no mock engine") do not count.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '../..')
const SRC = join(ROOT, 'src')

function listFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = join(directory, entry.name)
    return entry.isDirectory() ? listFiles(full) : [full]
  })
}

const ALL_FILES = listFiles(SRC)
const isCode = (file: string) => /\.(ts|tsx)$/.test(file)
const CODE_FILES = ALL_FILES.filter(isCode)
const CSS_FILES = ALL_FILES.filter((file) => file.endsWith('.css'))
const TOKENS_CSS = join(SRC, 'styles', 'tokens.css')

/**
 * Remove comments from TypeScript source, leaving string and template literals intact.
 * Line structure is preserved (comments become blanks) so reported line numbers stay right.
 */
function stripCodeComments(source: string): string {
  let out = ''
  let index = 0
  while (index < source.length) {
    const char = source[index]!
    const next = source[index + 1]
    if (char === '/' && next === '/') {
      while (index < source.length && source[index] !== '\n') index += 1
    } else if (char === '/' && next === '*') {
      index += 2
      while (index < source.length && !(source[index] === '*' && source[index + 1] === '/')) {
        if (source[index] === '\n') out += '\n'
        index += 1
      }
      index += 2
    } else if (char === '"' || char === "'" || char === '`') {
      const quote = char
      out += char
      index += 1
      while (index < source.length && source[index] !== quote) {
        if (source[index] === '\\') {
          out += source[index]!
          index += 1
        }
        out += source[index] ?? ''
        index += 1
      }
      out += quote
      index += 1
    } else {
      out += char
      index += 1
    }
  }
  return out
}

const stripCssComments = (source: string): string =>
  source.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '))

const stripped = (file: string): string => {
  const source = readFileSync(file, 'utf8')
  return isCode(file) ? stripCodeComments(source) : stripCssComments(source)
}

/** Every line of the given files that matches, as "path:line: text". */
function scan(files: readonly string[], pattern: RegExp): string[] {
  const hits: string[] = []
  for (const file of files) {
    stripped(file)
      .split('\n')
      .forEach((line, index) => {
        if (pattern.test(line)) hits.push(`${relative(ROOT, file).replaceAll('\\', '/')}:${index + 1}: ${line.trim().slice(0, 140)}`)
      })
  }
  return hits
}

describe('what was scanned', () => {
  it('finds the source tree (guards against scanning nothing)', () => {
    expect(CODE_FILES.length).toBeGreaterThan(30)
    expect(CSS_FILES.length).toBeGreaterThan(3)
    expect(CODE_FILES.some((file) => file.endsWith('StudioProvider.tsx'))).toBe(true)
  })
})

describe('production code stays independent of tests and of unsafe features', () => {
  it('no file under src imports from tests/', () => {
    expect(scan(CODE_FILES, /(from\s+|import\s*\(|import\s+|require\()\s*['"][^'"]*\btests\//)).toEqual([])
  })

  it('no eval or Function constructor', () => {
    expect(scan(CODE_FILES, /(^|[^.\w$])eval\s*\(|\bnew\s+Function\b|(^|[^.\w$])Function\s*\(/)).toEqual([])
  })

  it('no Math.random', () => {
    expect(scan(CODE_FILES, /\bMath\.random\b/)).toEqual([])
  })

  it('no network calls (no login, no server, no tracking)', () => {
    expect(scan(CODE_FILES, /(^|[^.\w$])fetch\s*\(|\bXMLHttpRequest\b|\bsendBeacon\b|\bWebSocket\b|\bEventSource\b/)).toEqual([])
  })

  it('no dangerouslySetInnerHTML', () => {
    expect(scan(CODE_FILES, /dangerouslySetInnerHTML/)).toEqual([])
  })
})

describe('design tokens: no inline colours', () => {
  it('no hex colour literal (#rgb, #rrggbb, #rrggbbaa) in any .ts or .tsx file', () => {
    expect(scan(CODE_FILES, /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?![0-9a-zA-Z_-])/)).toEqual([])
  })

  it('no rgb(), rgba(), hsl() or hsla() colour literal in .ts or .tsx files', () => {
    expect(scan(CODE_FILES, /\b(?:rgba?|hsla?)\s*\(/)).toEqual([])
  })

  it('no hex colour literal in css outside tokens.css', () => {
    const files = CSS_FILES.filter((file) => file !== TOKENS_CSS)
    expect(scan(files, /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?![0-9a-zA-Z_-])/)).toEqual([])
  })

  it('no rgb(), rgba(), hsl() or hsla() colour literal in css outside tokens.css', () => {
    const files = CSS_FILES.filter((file) => file !== TOKENS_CSS)
    expect(scan(files, /\b(?:rgba?|hsla?)\s*\(/)).toEqual([])
  })
})

describe('RTL safety: logical properties only', () => {
  const PHYSICAL_CSS = new RegExp(
    [
      String.raw`(?<![\w-])(?:margin|padding)-(?:left|right)\b`,
      String.raw`(?<![\w-])border-(?:left|right)(?:-[a-z]+)?\b`,
      String.raw`(?<![\w-])border-(?:top|bottom)-(?:left|right)-radius\b`,
      String.raw`(?<![\w-])(?:left|right)\s*:`,
      String.raw`text-align\s*:\s*(?:left|right)\b`,
      String.raw`(?<![\w-])(?:float|clear)\s*:\s*(?:left|right)\b`,
      String.raw`(?<![\w-])(?:scroll-margin|scroll-padding|overflow)-(?:left|right)\b`,
    ].join('|'),
  )

  it('no physical CSS properties in src/styles/*.css or component css', () => {
    expect(scan(CSS_FILES, PHYSICAL_CSS)).toEqual([])
  })

  it('no physical properties in inline styles inside .tsx or .ts', () => {
    const physicalInline = /\b(?:margin|padding)(?:Left|Right)\b|\bborder(?:Left|Right)\b|\btextAlign\s*:\s*['"](?:left|right)['"]|\bfloat\s*:\s*['"](?:left|right)['"]/
    expect(scan(CODE_FILES, physicalInline)).toEqual([])
  })
})

describe('no fake engine or demo data in the app code', () => {
  const APP_FILES = CODE_FILES.filter((file) => {
    const path = relative(SRC, file).replaceAll('\\', '/')
    return path.startsWith('app/') || path.startsWith('components/')
  })

  it('no code in src/app or src/components mentions fixture, mock, sample data or demo data', () => {
    expect(scan(APP_FILES, /\bfixtures?\b|\bmock(?:s|ed|ing)?\b|sample[ _-]?data|demo[ _-]?data/i)).toEqual([])
  })

  it('the comment stripper keeps string contents and removes comments (self-check)', () => {
    const sample = "const a = 'http://x' // mock\n/* fixture\n */ const b = `//mock`"
    const result = stripCodeComments(sample)
    expect(result).toContain("'http://x'")
    expect(result).toContain('`//mock`')
    expect(result).not.toMatch(/fixture/)
    expect(result.split('\n')).toHaveLength(3)
  })
})
