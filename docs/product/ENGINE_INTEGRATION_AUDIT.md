# Real engine on the Pumpkin & Co. model: independent audit (C1 integration)

Auditor: independent mathematical auditor (an AI-simulated role, not a licensed professional). Date: 4 Dec 2026.
Engine audited: `src/core` at commit `8a2dc240a9675fb038853138736453672984cf26` (K2A CP1, tasks 1 to 7), no local
changes under `src/core`. Model: `src/examples/pumpkin-co.model.json` (the F-1 `clamp` order fix is in place).
Authorities: `SCIENTIFIC_FOUNDATION.md` (F), `MATHEMATICAL_SPECIFICATION.md` (MS), `VERIFICATION_BENCHMARKS.md` (VB),
`.kiro/specs/computational-core/design.md` (design), `ECOMMERCE_MODEL.md` (EC), `ECOMMERCE_MODEL_AUDIT.md`.

**Where the numbers come from.** "Engine" numbers come from the real `src/core` exports (`parseModel`,
`validateModel`, `simulate`, `compareScenarios`, `nominalParameterValues`, `deriveGraph`, `canonicalJson`), called
from a temporary Vitest file that was deleted afterwards. "Auditor" numbers come from the auditor's own interpreter,
written from MS sections 1, 2, 5, 8, 9 and 11 and F section 3 before the engine existed. It shares no code with the
engine. Fingerprints were recomputed with `node:crypto` and the auditor's own canonical JSON. All results depend on
the model's invented assumptions. They predict nothing about a real shop, and a graph edge is not evidence of cause.

## Verdict: ENGINE MATCHES WITH NOTES

On this model every number the engine produces is **bit-identical** to the auditor's interpreter. That covers all
96 non-conflicting selections, every variable at every tick, the deltas and the objectives. Conflicts are rejected
for exactly the 32 selections the rule predicts. Every research benchmark reproduces, up to the rounding printed in
the research text. The semantics probes pass. The core has 5 major and 6 minor contract defects. All of them sit at
the input edges (hostile or malformed input, overrides, error codes), and none of them changes a Pumpkin number.

## 1. Load

| Item | Engine | Auditor / prediction | Result |
|---|---|---|---|
| `parseModel` | ok | ok, no errors | match |
| Load diagnostics | `W_UNUSED_VARIABLE` on `lost_stock` only | the same single warning (previous audit) | match |
| `totalAstNodes` | 142 | 142 = 56 operator nodes + 86 leaves | match, now verified |
| How the engine counts | every node of every `state` and `derived` expression, leaves included; parameters add 0 | same convention | — |
| Evaluation order (49 ids) | Kahn, smallest id first | auditor's Kahn order | identical |
| Fingerprint | `sha256:efb1b603ae0d26dee5f9ae5608a5affb1a79c7bec35c0f58a3132b49f4b82774` | same, via `node:crypto` | match |
| Benchmark A fingerprint (MS §11.1 JSON) | — | `sha256:4d09b305…f0e10f`, equal to the vector committed in `tests/core/sha256.test.ts` | match |
| Nominal values (24 parameters) | `nominalParameterValues` | fixed value, uniform midpoint, triangular mode | identical |

## 2. Full cross-check (engine against auditor, every number)

| Quantity | Value |
|---|---|
| Selections run | 128 (all subsets of 7 interventions), each through `simulate` and `compareScenarios` |
| Rejected with `E_INTERVENTION_CONFLICT` | 32 from the engine, 32 predicted by the auditor's rule (F items 11 and 13: same target and `a0 ≤ b1 ∧ b0 ≤ a1`). Same set. All 32 contain `iv_ads_peak` + `iv_ads_always` (both on `ad_spend`, ticks 4–7 and 1–14). `simulate` and `compareScenarios` agree on every one. Payload: `{target: "ad_spend", interventions: ["iv_ads_always","iv_ads_peak"]}` |
| Compared selections | 96 |
| Series cells (49 variables × 14 ticks × 96) | 65,856 from `simulate`, also checked against `compareScenarios().scenario` |
| Delta cells (scenario minus baseline) | 65,856 |
| Objective records (baseline, scenario, `difference`) | 192 (2 objectives × 96) |
| Maximum absolute difference | **0** |
| Maximum relative difference | **0** (tolerance `1e-9 × max(1, Σ|inputs|)` never used) |
| Bit-identical (`Object.is` on every value) | **yes**, for series, deltas and objectives |
| Run diagnostics | none in any selection; `boundsViolated` false throughout |
| Declaration-order independence | 20 seeded shuffles of `variables`, `interventions` and every object's key order: fingerprint, order, graph, load diagnostics, baseline values and best-pair values all identical (see note D12 on key order of the output object) |
| Determinism | repeated runs deep-equal; selection order `[a,b]` and `[b,a]` give identical results |

## 3. Research benchmarks (expected from the research text, not adjusted)

| Benchmark | Expected | Engine | Auditor | Engine − expected | Engine − auditor |
|---|---|---|---|---|---|
| Baseline cumulative profit | 626,964 | 626,964 | 626,964 | 0 | 0 |
| Doubled advertising, 14 days | 487,954 | 487,953.76300637086 | same | −0.237 (rounding) | 0 |
| Peak advertising alone, Δ | +3,771 | +3,770.7625741017982 | same | −0.237 (rounding) | 0 |
| Temporary pickers alone, Δ | −42,240 | −42,240 | −42,240 | 0 | 0 |
| Both together, Δ | +59,626 | +59,625.60000000021 | same | −0.40 (rounding) | 0 |
| Interaction term | +98,095 | +98,094.837… | same | rounding | 0 |
| Discount alone | 577,267 | 577,266.623109449 | same | −0.377 (rounding) | 0 |
| Discount peak backlog | 98.0 | 97.95479999999998 | same | −0.045 (printed to 1 decimal) | 0 |
| Peak backlog: baseline / always / pair | 31.2 / 86.1 / 1.7 | 31.19999999999999 / 86.091648 / 1.6800000000000068 | same | rounding | 0 |
| Budget search, 300,000 cents (auditor's arithmetic over `compareScenarios`) | 76 feasible | 76 feasible, 52 over budget, 0 conflicting within budget | 76 | 0 | — |
| Best feasible subset | `iv_ads_peak` + `iv_temps`, 686,589.6 | same subset, 686,589.6000000002, cost 100,000 | same | 0 | 0 |
| Runner-up | 686,029.58 | ads_peak + discount + restock_qty + temps, 686,029.5831264, cost 115,000, peak backlog 107.139 | same | 0.003 (rounding) | 0 |
| `obj_backlog` optimum (not in VB) | — | `iv_temps`, peak backlog 0, cost 20,000 | same | — | 0 |

**EC tables, cell by cell from the engine** (pass = within half a unit of the printed last digit):
EC §7.1 flows (ticks 1–5, 12 columns): 60 cells, 0 mismatches. EC §7.1 money: 35 cells, 0 mismatches. EC §7.3 doubled
advertising (14 ticks × 10 columns): 140 cells, 0 mismatches. EC §7.3 best pair (14 × 9): 126 cells, 0 mismatches.
No mismatch needed investigating. Every difference from the research text is rounding in the text, so tests must use
the unrounded values (previous audit F-8).

## 4. Semantics probes (engine, tiny models written by the auditor)

| Probe | Expected | Observed (engine) | Pass |
|---|---|---|---|
| `prev` at t = 1, tick loop | `s = prev(s)+1`, `initial 5` → 6,7,8; `prev(s)` → 5,6,7; `ref(s)` → 6,7,8; `time` → 1,2,3 | exactly that | pass |
| Kahn order independent of declaration order | 20 shuffles identical | identical order, values, fingerprint | pass |
| Lazy `if` | `if(0, 1/0, 7)` → 7; `if(2, 7, 1/0)` → 7; guarded `if(gt(b,0), 1/b, 0)`, b = 0 → 0 | 7, 7, 0 | pass |
| `clamp(lo, x, hi)` | (0,5,3) → 3; (0,−1,3) → 0; (0,2,3) → 2 | 3, 0, 2 | pass |
| `E_CLAMP_RANGE` | (4,1,2) → error at tick 1; `clamp(time,1,1)` → error at tick 2 | tick 1; tick 2 | pass |
| `E_DIV_ZERO` | `1/0` and `1/(−1×0)` | both, tick 1, path `…/args/1` | pass |
| `E_NON_FINITE` | `x = prev(x)·1e15`, `x0 = 1e15` overflows at tick 20 (1e15^21 > 1.8e308); `1/1e−320` at tick 1 | tick 20; tick 1 | pass |
| `W_LARGE_MAGNITUDE` | `x = prev(x)·10` from 1e14: once, tick 2 | once, tick 2, value 1e16 | pass |
| `E_CYCLE` names the cycle | MS AC2.2: `["a","c","b","a"]`; self-loop `["x","x"]`; `prev(x)` self-loop accepted | exactly those | pass |
| `prev` on a non-state | derived and parameter → `E_PREV_NOT_STATE` | both | pass |
| Out-of-bounds values at load | parameter `E_PARAM_OUT_OF_BOUNDS`; intervention `E_INTERVENTION_OUT_OF_BOUNDS`; support outside bounds `E_INVALID_DISTRIBUTION`; target a state `E_INTERVENTION_TARGET` | all four | pass |
| Distributions `min = max` (F item 17, S1-d) | uniform(2,2), triangular(5,5,5) rejected | both `E_INVALID_DISTRIBUTION` | pass |
| `W_BOUND_VIOLATION`, run continues | `s` = 1..5 with max 2: warning, series unchanged | series 1..5, one warning at tick 3, `boundsViolated` true | pass (payload defect D6) |
| Intervention window, H = 5 | default → all; (2,2) → t2–3; (4,10) → t4–5; (5,1) → t5; start 3 only → t3–5; duration 2 only → t1–2; start 6 → `E_INTERVENTION_WINDOW` | all as expected | pass |
| Nominal values | fixed 3, uniform(2,6) → 4, triangular(1,2,9) → 2, triangular(1,1,9) → 1 | 3, 4, 2, 1 | pass |
| Metrics | `x = 5 − t`, H = 4: mean 2.5, max 4, sum 10, final 1 | same | pass |
| Benchmark A1 (demand 10, capacity 6) | backlog 4, 8, 12; served 6,6,6; load 10,14,18 | same; order `[capacity, demand, load, served, backlog]` (MS AC2.1) | pass |
| Benchmark A2 (capacity 10, as parameter and as intervention) | 0, 0, 0 | 0, 0, 0 both ways | pass |
| A3 pulse (capacity 10, tick 2) | 4, 4, 8 | 4, 4, 8 | pass |
| Conflict per selection | overlapping → `E_INTERVENTION_CONFLICT`; disjoint (t2 and t3) accepted | as expected | pass |
| Unknown intervention | `E_UNKNOWN_INTERVENTION` | yes | pass |
| `timeStep` is a label (AC1.3) | 5 minutes gives identical series | identical | pass |
| Fingerprint: key order, array order | unchanged | unchanged | pass |
| Fingerprint: label edit; explicit `start: 1` | both change it (design §8) | both change | pass |
| Limits | depth 32 ok, 33 → `E_LIMIT_EXCEEDED astDepth`; 256 nodes ok, 257 → `astNodesPerExpr` | as expected | pass |
| Caller's object not mutated; model deep-frozen | yes | input not frozen; stored model frozen | pass |

## 5. Graph

`deriveGraph`: 49 nodes (24 parameter, 4 state, 21 derived), sorted by id. 64 edges (59 `current`, 5 `previous`),
no duplicates. The auditor's own extraction of `ref` and `prev` occurrences gives the **same 64-edge set**.
Direction: `from` is the variable that is read and `to` is the variable whose expression reads it (for example
`conv → demand`). That matches MS §2.1 (`ref(u)` adds `u → v`). Design §3.7 does not state the direction; add one
sentence there.

## 6. Core defects and contract deviations (for Kiro)

None of these changes a Pumpkin number. Each one was observed by running the engine.

| Id | Severity | Defect | Evidence (engine) | Suggested owner action |
|---|---|---|---|---|
| D1 | major | `parseModel` and `validateModel` **throw** on deeply nested expressions instead of returning a `Result` (design §7). The depth-32 limit is checked only after Zod's recursive parse, which overflows the stack first. | Nesting 500: `E_LIMIT_EXCEEDED`. Nesting 1,000 (a file of about 30 KB, far below 1 MB) and above: `RangeError: Maximum call stack size exceeded` is thrown. | Measure depth iteratively before Zod and return `E_LIMIT_EXCEEDED {limit: "astDepth"}`. Add a regression test. |
| D2 | major | Lone surrogates. A lone surrogate in the middle of a string, or a lone low surrogate, makes `validateModel` **throw** `TypeError` from `canonicalJson`. A lone high surrogate at the **end** of a string is accepted, because `charCodeAt(i+1)` is `NaN` and passes the check. Design §8 requires `E_SCHEMA`. | label `"a\ud800b"` → throws; `"\udc00"` → throws; `"\ud800"` → ok, fingerprint `sha256:7987372f…`. | Validate strings during the schema step (`E_SCHEMA` with path). Fix the end-of-string test. |
| D3 | major | `simulate({parameterValues})` does not validate values. Out-of-bounds values are used (F item 7, design §5 "Bounds", MS `E_PARAM_OUT_OF_BOUNDS` load/run). A `NaN` on a parameter nobody reads ends up in `series`, which breaks MS AC5.4 / P10. Unknown keys are ignored silently. | Benchmark A with `capacity: −5` runs and gives served −5, backlog 15, 30, 45 with no diagnostic. `{p: NaN}` on an unread `p` gives series `[NaN, NaN, NaN]`, `ok: true`. | Check that each key is a known parameter, that the value is finite and inside its bounds. Return `E_PARAM_OUT_OF_BOUNDS` / `E_NON_FINITE_INPUT`. Monte Carlo will depend on this. |
| D4 | major | An objective (or `metricBound`) that names an unknown variable loads, and `compareScenarios` reports **0 / 0 / 0** for it. That number is not computed from the model. | Objective `variable: "ghost"` → `{baseline: 0, scenario: 0, difference: 0}`, `ok: true`. | Reject at load with `E_UNKNOWN_REF` (payload names the objective or constraint). Also reject duplicate objective ids (currently accepted). |
| D5 | major | Unknown keys are silently stripped (Zod objects are not strict) at the top level, in variables, in interventions and in expression nodes, and the fingerprint ignores them. A misspelt optional field changes results with no diagnostic. | Benchmark A pulse written with `"duraton": 1`: it loads, capacity is 10 from tick 2 to the end, and backlog is 4, 4, 4 instead of 4, 4, 8. Extra keys on a variable, at the top level and on a `lit` node are all accepted. | Use `.strict()` objects and return `E_SCHEMA` with the path. Optional fields that the UI needs (for example `ui`) should be declared explicitly. |
| D6 | minor | `W_BOUND_VIOLATION` payload: `count` is always 1 and only the first violation per variable is recorded (MS §5.2 payload `count`, design §5 "first tick plus count"). | `s` = 1..5 with max 2 violates on ticks 3, 4 and 5; payload `count: 1`. `x` from −2 to 3 with bounds [−1, 1] violates on ticks 1, 5 and 6; one diagnostic, `count: 1`. | Update `count` in place to the total. |
| D7 | minor | Specific load codes collapse into `E_SCHEMA`, because Zod rejects first. | wrong `schemaVersion` → `E_SCHEMA` (MS: `E_SCHEMA_VERSION {found}`); id `"Bad"` → `E_SCHEMA` (`E_INVALID_ID`); literal 1e16 → `E_SCHEMA` (`E_LIMIT_EXCEEDED`); `start` 0 or 1.5, `duration` 0 → `E_SCHEMA` (`E_INTERVENTION_WINDOW`); `costCents` 12.5, −1, 2^53 → `E_SCHEMA` (`E_INVALID_COST`; MS AC5.5 fails). | Loosen these fields in Zod and emit the specific code in the semantic pass, or map the Zod issue to the code. |
| D8 | minor | Prose in the core. `E_SCHEMA.details.message` carries English Zod or `JSON.parse` text (design §6: "no prose in the core"). | `"Invalid input: expected \"1.0\""`, `"Invalid JSON: Expected property name…"`. | Replace with a structured reason key. The UI catalogue owns the text. |
| D9 | minor | The 1 MB limit counts UTF-16 code units, not bytes (`LIMITS.MODEL_JSON_BYTES`). The `parseModel` docstring says it throws, but it returns a `Result`. | A model of 600,302 characters and 1,200,302 UTF-8 bytes is accepted; 1,000,303 ASCII characters → `E_LIMIT_EXCEEDED`. | Count bytes (`TextEncoder`) or rename the limit. Fix the docstring. |
| D10 | minor | The public surface differs from design §4. `checkSelection` and `computeMetric` are not exported. Extra exports: `CoreFailure` (design §7: must never cross module boundaries), `ok`, `err`, `topologicalOrder`, `extractEdges`. `SimulationResult.boundsViolated` is not in design §3.4. `compareScenarios` takes an extra `options` argument. | `Object.keys(core)`: `CoreFailure, ERROR_CODES, LIMITS, canonicalJson, compareScenarios, computeFingerprint, deriveGraph, err, extractEdges, nominalParameterValues, ok, parseModel, simulate, topologicalOrder, validateModel`. | Export `checkSelection` and `computeMetric` (the UI needs the conflict check without a run). Either remove the extras or record them in the design. `boundsViolated` is useful for the optimiser rejection rule: keep it and add it to design §3.4. |
| D11 | minor | Selection edge cases. A non-array `selection` makes `simulate` **throw** `TypeError`. A duplicated id is reported as a conflict with itself. | `selection: "pulse"` → `TypeError: … .sort is not a function`; `["pulse","pulse"]` → `E_INTERVENTION_CONFLICT {interventions: ["pulse","pulse"]}`. | Validate that the selection is an array of strings, and deduplicate or reject duplicates with a clear code. |
| D12 | note | The key order of `series` and `scenario.parameterValues` follows the declaration order, so `JSON.stringify` of a result changes when `variables` is shuffled, although every value is bit-identical. MS §7.2 asks for internal indexing by sorted id. | 20 of 20 shuffles: same values, different key order. | Build output records in sorted-id order, so exported result files hash the same. |
| D13 | note | Error paths use the variable id (`/variables/x/expr`), not the array index of the MS §5.2 example, and `E_UNKNOWN_REF` has `path: "/"`. | probes above | Settle one path convention in the design and use it everywhere. |

Research-text note (not an engine defect): MS AC5.3 (`x = prev(x) · 1e200`) cannot run, because MS §9 limits literals
to 1e15, and the engine correctly rejects the literal at load. A runnable form is `x = prev(x) · 1e15` from
`x0 = 1e15`, which gives `E_NON_FINITE` at tick 20 (verified above).

## 7. Not verified

- Monte Carlo (`fmix32-chain-v1`), sampling, statistics and the optimiser: not published in this commit, `not verified`. The budget search above is the auditor's arithmetic, not an engine feature.
- Browser execution, Web Worker transfer, and bit identity across browsers: `not verified` (all runs were in Node through Vitest).
- Speed and the 5×10^7 work cap: not timed. The full 128-selection run took about 1 second inside Vitest, an informal observation.
- The engine's own test suite (`tests/core`) was not re-run or reviewed by this audit.
- Any UI use of these results: `not verified`.

## 8. Commands run

```
node <scratch>/audit2/compare.mjs <repo> <scratch>/audit2        (engine dump vs auditor interpreter, benchmarks, EC tables, graph, shuffles)
node <scratch>/audit2/fingerprint.mjs <repo> <scratch>/audit2    (independent SHA-256 of canonical JSON)
node <scratch>/audit2/fpA.mjs <repo>/docs/research/MATHEMATICAL_SPECIFICATION.md
AUDIT_OUT=<scratch>/audit2 npx vitest run tests/domain/zz-audit-tmp.test.ts --disable-console-intercept   (3 runs; temporary file, deleted)
git -C <repo> log -1 --format=%H -- src/core
```
The engine dump is in `<scratch>/audit2/engine.json` and `probes.json`. The auditor interpreter is
`<scratch>/audit2/interp.mjs`, an unchanged copy of the one used for `ECOMMERCE_MODEL_AUDIT.md`.
