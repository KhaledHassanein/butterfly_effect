// Deterministic converter: Pumpkin & Co. model from the research spelling to the normative schema.
//
// Why it exists: docs/research/ECOMMERCE_MODEL.md section 8 holds the audited model in a short,
// NON-normative spelling (audit finding C4). This script reads that JSON block and writes the
// normative form (MATHEMATICAL_SPECIFICATION section 11), so the conversion is reproducible and
// reviewable instead of hand-edited. It also applies the audit M2 rewrite of `receipts`.
//
// Usage (from the repository root):
//   node docs/product/tools/convert-ecommerce.mjs [outModelPath]
// Default output: src/examples/pumpkin-co.model.json
//
// Failure cases: exits non-zero if the section 8 block is missing, if an unknown node shape is met,
// or if a clamp is not (x, literal lo, literal hi), or if `receipts` no longer has the expected `eq(tick, 1 + restock_lead)` shape (so a changed
// source cannot be rewritten silently).

import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const srcPath = resolve(root, 'docs/research/ECOMMERCE_MODEL.md')
const outPath = process.argv[2] ? resolve(process.argv[2]) : resolve(root, 'src/examples/pumpkin-co.model.json')

const fail = (msg) => { console.error('convert-ecommerce: ' + msg); process.exit(1) }

// ---- 1. Pull the JSON block out of section 8 -------------------------------------------------
const md = readFileSync(srcPath, 'utf8').replace(/\r\n/g, '\n')
const sec = md.indexOf('\n## 8. Complete model JSON')
if (sec < 0) fail('section 8 not found')
const open = md.indexOf('```json\n', sec)
const close = md.indexOf('\n```', open + 8)
if (open < 0 || close < 0) fail('section 8 JSON block not found')
const old = JSON.parse(md.slice(open + 8, close))

// ---- 2. Expression conversion ----------------------------------------------------------------
const OP_ALIAS = { gte: 'ge', lte: 'le' }
const ops = new Set(['add', 'sub', 'mul', 'div', 'min', 'max', 'clamp', 'lt', 'le', 'gt', 'ge', 'eq', 'ne', 'if'])
function conv(n) {
  if (typeof n !== 'object' || n === null) fail('bad node ' + JSON.stringify(n))
  if ('lit' in n) return { op: 'lit', value: n.lit }
  if ('literal' in n) return { op: 'lit', value: n.literal }
  if ('ref' in n) return { op: 'ref', id: n.ref }
  if ('prev' in n) return { op: 'prev', id: n.prev }
  if (typeof n.op === 'string') {
    const op = OP_ALIAS[n.op] ?? n.op
    if (!ops.has(op)) fail('unknown op ' + n.op)
    let args = n.args.map(conv)
    // Audit F-1: the source writes clamp(x, lo, hi); the normative order is clamp(lo, x, hi)
    // (SCIENTIFIC_FOUNDATION item 1, MS section 11). Bounds must be literals so the swap is safe.
    if (op === 'clamp') {
      if (args.length !== 3 || args[1].op !== 'lit' || args[2].op !== 'lit') fail('clamp is not (x, lit lo, lit hi)')
      args = [args[1], args[0], args[2]]
    }
    return { op, args }
  }
  return fail('unknown node shape ' + JSON.stringify(n))
}
const lit = (v) => ({ op: 'lit', value: v })
const ref = (id) => ({ op: 'ref', id })

// Audit M2: "on or after arrival" test, exactly the structure the audit gives.
const arrival = { op: 'add', args: [lit(1), ref('restock_lead')] }
const RECEIPTS_M2 = {
  op: 'if', args: [
    { op: 'ge', args: [ref('tick'), arrival] },
    { op: 'if', args: [
      { op: 'lt', args: [{ op: 'sub', args: [ref('tick'), lit(1)] }, arrival] },
      ref('restock_qty'), lit(0)] },
    lit(0)],
}
const RECEIPTS_OLD = { op: 'if', args: [{ op: 'eq', args: [ref('tick'), arrival] }, ref('restock_qty'), lit(0)] }

// ---- 3. Choices that are additions to the source (listed in the conversion record) -------------
// Bounds guard bad intervention values and let the engine's bound warnings fire. They never
// change a nominal number: every nominal value sits inside its bounds.
const BOUNDS = {
  ad_spend: { min: 0 }, organic_visits: { min: 0 }, ad_cpc: { min: 1 }, ad_knee: { min: 0 },
  ad_eff_after_knee: { min: 0, max: 1 }, season_peak: { min: 1 }, base_conv: { min: 0, max: 1 },
  delay_sens: { min: 0 }, discount_rate: { min: 0, max: 1 }, price_elast: { min: 0 },
  list_price: { min: 0 }, order_cap: { min: 0 }, restock_qty: { min: 0 }, restock_lead: { min: 1 },
  pick_cap_base: { min: 1 }, temp_pickers: { min: 0 }, picks_per_temp: { min: 0 }, unit_cost: { min: 0 },
  labour_base: { min: 0 }, temp_wage: { min: 0 }, holding_cost: { min: 0 }, refund_per_wait: { min: 0 },
  on_hand: { min: 0 }, backlog: { min: 0 },
}
const NOTE_OVERRIDE = {
  restock_lead: 'Nominal 5 days; random in a Monte Carlo run. Stock arrives on the first whole tick at or after 1 + lead (ceil(1 + lead) in binary64). Any override must cover the whole horizon, or stock can arrive 0 or 2 times.',
  revenue: 'Recognised when shipped, at the price in force on the shipment day. A discount lifts conversion on the order day, so orders accepted on a discount day but shipped later pay full price.',
  tick: 'Day counter built from prev(); equals the time leaf. Kept as a state so the receipts and season formulas stay as audited.',
  receipts: 'Stock arrives on the first tick at or after 1 + restock_lead, once (audit M2), so a sampled non-integer lead time still delivers.',
}
const PREFIX = 'Illustrative assumption, fictional, not calibrated. '
const STALE = /; a 2-4% shop range is commonly quoted but NOT verified here/
function note(v) {
  if (NOTE_OVERRIDE[v.id]) return PREFIX + NOTE_OVERRIDE[v.id]
  const raw = String(v.assumption).replace(STALE, '')
  return raw.startsWith('ILLUSTRATIVE ASSUMPTION')
    ? 'Illustrative assumption, fictional, not calibrated' + raw.slice('ILLUSTRATIVE ASSUMPTION (fictional, not calibrated)'.length)
    : PREFIX + raw
}

function convertDistribution(v) {
  const d = v.distribution
  if (!d) return { kind: 'fixed', value: v.initial }
  if (d.type === 'uniform') return { kind: 'uniform', min: d.min, max: d.max }
  if (d.type === 'triangular') return { kind: 'triangular', min: d.min, mode: d.mode, max: d.max }
  return fail('unknown distribution ' + d.type)
}

// ---- 4. Build the normative model ------------------------------------------------------------
const variables = old.variables.map((v) => {
  const out = { id: v.id, label: v.label, type: v.type, unit: v.unit, source: { kind: 'assumption', note: note(v) } }
  if (BOUNDS[v.id]) out.bounds = BOUNDS[v.id]
  if (v.type === 'parameter') {
    out.distribution = convertDistribution(v)
  } else {
    if (v.type === 'state') out.initial = v.initial
    let e = conv(v.expression)
    if (v.id === 'receipts') {
      if (JSON.stringify(e) !== JSON.stringify(RECEIPTS_OLD)) fail('receipts is not the expected eq() form')
      e = RECEIPTS_M2
    }
    out.expr = e
  }
  return out
})

const interventions = old.interventions.map((iv) => {
  const out = { id: iv.id, label: iv.label.replace('(lead 5 -> 2 days)', '(lead → 2 days)'), target: iv.target, value: iv.value }
  if (iv.startTick !== undefined) out.start = iv.startTick
  if (iv.duration !== undefined) out.duration = iv.duration
  out.costCents = iv.costCents
  return out
})

const model = {
  schemaVersion: '1.0',
  id: 'pumpkin_co_halloween',
  name: 'Pumpkin & Co. Halloween flash sale (fictional shop)',
  timeStep: { value: old.timeStep.size, unit: old.timeStep.unit },
  horizon: old.horizon,
  variables,
  interventions,
  objectives: old.objectives.map((o) => ({ id: o.id, variable: o.variable, aggregate: o.aggregate, direction: o.direction })),
  constraints: [{ kind: 'budget', maxCents: old.constraints.budgetCents }],
}

writeFileSync(outPath, JSON.stringify(model, null, 2) + '\n')
console.log(`wrote ${outPath}: ${variables.length} variables, ${interventions.length} interventions`)
