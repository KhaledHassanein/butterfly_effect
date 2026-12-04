/**
 * Expression display: turns a model's expression tree into readable text.
 *
 * What: prints the authored AST as conventional infix notation, for example
 * `min(load, capacity)` or `prev(backlog) + demand`.
 * Why: users must be able to read exactly which equation the modeller wrote.
 * This only PRINTS the tree. It never evaluates anything; evaluation belongs
 * to the engine alone. It is also used on documents the engine has not
 * validated, so it must cope with a malformed tree without throwing.
 */
import type { Expr, Id } from '../engine/contract.ts'

const INFIX: Readonly<Record<string, string>> = {
  add: '+',
  sub: '−',
  mul: '×',
  div: '÷',
  lt: '<',
  le: '≤',
  gt: '>',
  ge: '≥',
  eq: '=',
  ne: '≠',
}

/** Binding strength, used only to decide where brackets are needed. */
const PRECEDENCE: Readonly<Record<string, number>> = {
  lt: 1,
  le: 1,
  gt: 1,
  ge: 1,
  eq: 1,
  ne: 1,
  add: 2,
  sub: 2,
  mul: 3,
  div: 3,
}

const COMPARISON_PRECEDENCE = 1
const ATOM_PRECEDENCE = 9
const FUNCTION_OPS = new Set(['min', 'max', 'clamp'])

/** Shown in place of a node that is not a readable expression (unvalidated documents only). */
export const UNREADABLE_EXPR = '⟨unreadable⟩'
/**
 * Text for the current-tick leaf. The brackets keep it distinct from any
 * variable, since ids can only contain lower-case letters, digits and underscores.
 */
export const TIME_LEAF_TEXT = 'time()'

interface Printed {
  readonly text: string
  readonly precedence: number
}

const UNREADABLE: Printed = { text: UNREADABLE_EXPR, precedence: ATOM_PRECEDENCE }

/**
 * Print an expression.
 * @param expr the authored expression tree (possibly malformed when the document is not validated)
 * @param nameOf optional lookup turning a variable id into the text to show (defaults to the id)
 * @returns one line of infix text; unreadable parts are shown as a marker, never as a guess
 */
export function formatExpr(expr: Expr, nameOf: (id: Id) => string = (id) => id): string {
  return print(expr, nameOf).text
}

function print(node: unknown, nameOf: (id: Id) => string): Printed {
  if (typeof node !== 'object' || node === null) return UNREADABLE
  const expr = node as { op?: unknown; value?: unknown; id?: unknown; args?: unknown }
  if (typeof expr.op !== 'string') return UNREADABLE

  if (expr.op === 'lit') {
    if (typeof expr.value !== 'number' || !Number.isFinite(expr.value)) return UNREADABLE
    // String() gives the shortest text that reads back as the same number: every authored digit, none invented.
    return { text: String(expr.value), precedence: expr.value < 0 ? 0 : ATOM_PRECEDENCE }
  }
  if (expr.op === 'ref' || expr.op === 'prev') {
    if (typeof expr.id !== 'string') return UNREADABLE
    const name = nameOf(expr.id)
    return { text: expr.op === 'ref' ? name : `prev(${name})`, precedence: ATOM_PRECEDENCE }
  }
  if (expr.op === 'time') return { text: TIME_LEAF_TEXT, precedence: ATOM_PRECEDENCE }

  if (!Array.isArray(expr.args) || expr.args.length === 0) return UNREADABLE
  const args = expr.args.map((arg) => print(arg, nameOf))

  if (FUNCTION_OPS.has(expr.op)) {
    return { text: `${expr.op}(${args.map((arg) => arg.text).join(', ')})`, precedence: ATOM_PRECEDENCE }
  }
  if (expr.op === 'if') {
    if (args.length !== 3) return UNREADABLE
    const [condition, whenTrue, whenFalse] = args.map((arg) => arg.text)
    return { text: `if ${condition} then ${whenTrue} else ${whenFalse}`, precedence: 0 }
  }

  const symbol = INFIX[expr.op]
  const precedence = PRECEDENCE[expr.op]
  if (symbol === undefined || precedence === undefined) return UNREADABLE
  const parts = args.map((arg, index) => {
    // Bracket a looser operand; a same-strength operand on the right (a − (b − c));
    // and any comparison inside a comparison, which must not read as a chain (a < b < c).
    const needsBrackets =
      arg.precedence < precedence ||
      (arg.precedence === precedence && (index > 0 || precedence === COMPARISON_PRECEDENCE))
    return needsBrackets ? `(${arg.text})` : arg.text
  })
  return { text: parts.join(` ${symbol} `), precedence }
}
