/**
 * QA: expression display. Printing only, never evaluation. Includes malformed shapes,
 * because an imported model is shown as written even when the engine is unavailable.
 */
import { describe, expect, it } from 'vitest'
import type { Expr } from '../../src/app/engine/contract.ts'
import { TIME_LEAF_TEXT, formatExpr } from '../../src/app/view/exprFormat.ts'
import { EXAMPLES } from '../../src/examples/index.ts'

const ref = (id: string): Expr => ({ op: 'ref', id })
const lit = (value: number): Expr => ({ op: 'lit', value })
const a = ref('a')
const b = ref('b')
const c = ref('c')
const bin = (op: 'add' | 'sub' | 'mul' | 'div' | 'lt' | 'le' | 'gt' | 'ge' | 'eq' | 'ne', x: Expr, y: Expr): Expr =>
  ({ op, args: [x, y] }) as Expr

describe('leaves', () => {
  it('prints refs, prev and literals', () => {
    expect(formatExpr(a)).toBe('a')
    expect(formatExpr({ op: 'prev', id: 'stock' })).toBe('prev(stock)')
    expect(formatExpr(lit(2.5))).toBe('2.5')
    expect(formatExpr(lit(0))).toBe('0')
    expect(formatExpr(lit(1000000))).toBe('1000000')
  })

  it('applies the name lookup to ref and prev, not to operators', () => {
    const nameOf = (id: string) => id.toUpperCase()
    expect(formatExpr(bin('add', a, { op: 'prev', id: 'b' }), nameOf)).toBe('A + prev(B)')
  })

  it('prints the time leaf as TIME_LEAF_TEXT', () => {
    expect(formatExpr({ op: 'time' })).toBe(TIME_LEAF_TEXT)
  })

  it('FINDING: time and a variable called tick must not print the same text', () => {
    // The example model has a state variable with id "tick". An imported model that uses both
    // the `time` leaf and a reference to a variable `tick` would show two different things as one word.
    expect(formatExpr({ op: 'time' })).not.toBe(formatExpr(ref('tick')))
  })

  it('FINDING: a large literal is shown with every digit it has (limit allows 1e15)', () => {
    expect(formatExpr(lit(123456789012345))).toBe('123456789012345')
    expect(formatExpr(lit(1e15))).toBe('1000000000000000')
  })
})

describe('operators', () => {
  it.each([
    ['add', '+'],
    ['sub', '−'],
    ['mul', '×'],
    ['div', '÷'],
    ['lt', '<'],
    ['le', '≤'],
    ['gt', '>'],
    ['ge', '≥'],
    ['eq', '='],
    ['ne', '≠'],
  ] as const)('%s uses the %s symbol', (op, symbol) => {
    expect(formatExpr(bin(op, a, b))).toBe(`a ${symbol} b`)
  })

  it('add and mul are n-ary and print every argument in order', () => {
    expect(formatExpr({ op: 'add', args: [a, b, c] })).toBe('a + b + c')
    expect(formatExpr({ op: 'mul', args: [c, b, a] })).toBe('c × b × a')
  })

  it('min and max print as calls with every argument in order', () => {
    expect(formatExpr({ op: 'min', args: [a, b, c] })).toBe('min(a, b, c)')
    expect(formatExpr({ op: 'max', args: [c, a] })).toBe('max(c, a)')
  })

  it('clamp keeps the (lo, x, hi) argument order', () => {
    expect(formatExpr({ op: 'clamp', args: [ref('lo'), ref('x'), ref('hi')] })).toBe('clamp(lo, x, hi)')
    expect(formatExpr({ op: 'clamp', args: [lit(0), bin('sub', a, b), lit(10)] })).toBe('clamp(0, a − b, 10)')
  })

  it('if prints condition, then, else in order', () => {
    expect(formatExpr({ op: 'if', args: [bin('gt', a, lit(0)), b, c] })).toBe('if a > 0 then b else c')
  })
})

describe('brackets', () => {
  it('a − (b − c) keeps its brackets; (a − b) − c does not need them', () => {
    expect(formatExpr(bin('sub', a, bin('sub', b, c)))).toBe('a − (b − c)')
    expect(formatExpr(bin('sub', bin('sub', a, b), c))).toBe('a − b − c')
  })

  it('a ÷ (b × c) keeps its brackets; (a × b) ÷ c does not need them', () => {
    expect(formatExpr(bin('div', a, bin('mul', b, c)))).toBe('a ÷ (b × c)')
    expect(formatExpr(bin('div', bin('mul', a, b), c))).toBe('a × b ÷ c')
  })

  it('(a + b) × c and a × (b + c) keep brackets; a × b + c needs none', () => {
    expect(formatExpr(bin('mul', bin('add', a, b), c))).toBe('(a + b) × c')
    expect(formatExpr(bin('mul', a, bin('add', b, c)))).toBe('a × (b + c)')
    expect(formatExpr(bin('add', bin('mul', a, b), c))).toBe('a × b + c')
  })

  it('a comparison inside arithmetic is bracketed', () => {
    expect(formatExpr(bin('add', bin('lt', a, b), c))).toBe('(a < b) + c')
  })

  it('an if inside an operator is bracketed', () => {
    expect(formatExpr(bin('add', { op: 'if', args: [a, b, c] }, c))).toBe('(if a then b else c) + c')
  })

  it('a negative literal inside an operator is bracketed', () => {
    expect(formatExpr(bin('sub', a, lit(-3)))).toBe('a − (-3)')
  })

  it('FINDING: a comparison nested on the LEFT of a comparison is bracketed (no chained reading)', () => {
    // "a < b < c" reads as a chain; the tree means (a < b) < c.
    expect(formatExpr(bin('lt', bin('lt', a, b), c))).toBe('(a < b) < c')
  })

  it('nested if (documents current output; readability observation, not asserted as wrong)', () => {
    const inner: Expr = { op: 'if', args: [b, lit(1), lit(0)] }
    expect(formatExpr({ op: 'if', args: [a, inner, lit(0)] })).toBe('if a then if b then 1 else 0 else 0')
    expect(formatExpr({ op: 'if', args: [a, lit(0), inner] })).toBe('if a then 0 else if b then 1 else 0')
  })
})

describe('malformed expressions in an imported, unvalidated document', () => {
  const malformed: [string, unknown][] = [
    ['unknown operator', { op: 'pow', args: [{ op: 'lit', value: 1 }, { op: 'lit', value: 2 }] }],
    ['operator without args', { op: 'add' }],
    ['args not a list', { op: 'mul', args: 'x' }],
    ['empty add', { op: 'add', args: [] }],
    ['literal without value', { op: 'lit' }],
    ['ref without id', { op: 'ref' }],
    ['null', null],
    ['a number', 5],
    ['an empty object', {}],
  ]

  it.each(malformed)('does not throw on %s', (_name, value) => {
    expect(() => formatExpr(value as Expr)).not.toThrow()
  })

  it('never prints the words undefined or NaN or [object', () => {
    for (const [, value] of malformed) {
      let text = ''
      try {
        text = formatExpr(value as Expr)
      } catch {
        continue
      }
      expect(text).not.toMatch(/undefined|NaN|\[object/)
    }
  })
})

describe('every expression of the shipped examples', () => {
  const collect = (value: unknown, out: Expr[]): void => {
    if (Array.isArray(value)) value.forEach((entry) => collect(entry, out))
    else if (typeof value === 'object' && value !== null) {
      if ('expr' in value) out.push((value as { expr: Expr }).expr)
      Object.values(value).forEach((entry) => collect(entry, out))
    }
  }

  it('prints without error, with balanced brackets, and without placeholders', () => {
    for (const example of EXAMPLES) {
      const exprs: Expr[] = []
      collect(JSON.parse(example.modelText), exprs)
      expect(exprs.length).toBeGreaterThan(0)
      for (const expr of exprs) {
        const text = formatExpr(expr)
        expect(text.length).toBeGreaterThan(0)
        expect(text).not.toMatch(/undefined|NaN|\[object/)
        const opens = (text.match(/\(/g) ?? []).length
        const closes = (text.match(/\)/g) ?? []).length
        expect(opens).toBe(closes)
      }
    }
  })
})
