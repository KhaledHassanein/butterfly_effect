# Engine completion audit (checkpoints 1 and 2)

**Verdict: PASS WITH NOTES. No critical or major findings.** Every benchmark and worked example in
scope reproduces exactly. The fixes for D1 to D13 and D-01 hold when tested with hostile input. The
Monte Carlo study matches the auditor's own implementation bit for bit. This audit found 10 minor
findings and 9 notes. All of them sit at the edges: extreme magnitudes, malformed calls made from
code, payload consistency, documentation and test strength. None of them changes a benchmark
number.

- Role: independent mathematical auditor. This is an AI-simulated role, not a licensed professional
  opinion. The auditor wrote none of the audited code.
- Date: 4 Dec 2026. Audited commits: `13c44ff` (checkpoint 1) and `da5d4c2` (checkpoint 2),
  compared with `8a2dc24`.
- Every number here comes from a **synthetic fixture**. It shows whether the code computes what the
  equations say, under the model's stated assumptions. It predicts nothing about a real shop, clinic
  or system, and a dependency edge is not evidence of cause.

## 1. Scope and method

**In scope:** the deterministic engine after the corrections (`input-scan`, `structure`,
`semantic*`, `schema`, `text`, `interventions`, `simulate`, `metrics`, `compare`, `selection`,
`order`, `canonical-json`, `expr`, `index`), and the uncertainty modules (`rng`, `distributions`,
`stats`, `sampling`, `session`, `montecarlo-config`, `montecarlo`). **Out of scope:** the optimiser
files (`enumerate`, `rank`, `optimize`, `optimize-eval`) and their tests.

**How the engine was run.** Each commit was exported read-only (`git archive`) into a scratch
folder, and its `src/core` was imported directly by Node 26 scripts. Nothing in the repository was
edited, and no temporary test file was created in it. Commit `6af8f32` (an evaluator speed-up)
landed on the branch during the audit. Every probe was run on both `da5d4c2` and `6af8f32`, and the
outputs were identical apart from timing lines.

**What was run (independent of the engine's code):**

| Script (scratch) | What it does |
|---|---|
| `ref.mjs` | The auditor's own tick interpreter, which uses a naive "evaluate whatever is ready" loop instead of Kahn's sort. It also holds the auditor's own `fmix32`/FNV-1a/`drawU32`, triangular inverse CDF, type 7 quantile, two-pass standard deviation and Wilson interval, typed from ST §1.3, §3.3, §6.2 and §7.3. |
| `det.mjs` | Benchmarks A1 to A6, B, C (and the factor-1 variant), CB, D (with the closed form for 20 ticks), the MS §8.2 intervention table, `prev` and `time` semantics, overrides under a window, and window edge cases. Each is checked against the auditor interpreter (bit for bit) and against the values typed from the research text. |
| `stat.mjs` | All ST §1.5 vectors, both against the auditor's generator and the engine's. Also the ST §3.4 and MS §1.6 triangular mappings, `u` at its largest value, a dense monotonicity grid, type 7 quantiles (n = 1, n = 2, 1,999 grid sizes), two-pass variance with a large offset, and Wilson worked values and edge cases. |
| `mc.mjs`, `mc2.mjs`, `extra.mjs` | ST §4.4 and §5.2 at N = 10 and N = 1000, recomputed from scratch. Also: common random numbers, F19, failed-run accounting, pairing, zero valid runs, operators at equality, chunk sizes, cancellation, the work cap at its boundary, hostile study configurations, overflow, and timing. |
| `hostile.mjs`, `coll.mjs` | About 120 hostile or malformed inputs to every public function, including a real FNV-1a collision pair. |
| `fuzz.mjs`, `fuzz2.mjs` | A differential test on 8,000 random valid models: `8a2dc24` (before the rewrite), `da5d4c2` and the auditor interpreter. |
| `fp.mjs` | The Benchmark A fingerprint, recomputed with the auditor's own canonical JSON and `node:crypto`. |
| `ctr/check.ts` | A type check of the frontend contract (`origin/claude/c1-parallel-studio:src/app/engine/contract.ts`) against the `da5d4c2` core, using exact type-equality assertions. |

The auditor also ran the 16 in-scope existing test files with Vitest from PowerShell: 16 files and
311 tests passed. This was on the working tree at `6af8f32` with an uncommitted edit to `index.ts`
made by the optimiser session. The full suite and `npm run check` were not run, because the
optimiser files were being changed during the audit.

**Read only (not run):** the test files' assertions (reviewed for honesty, section 4), the handover
claims, and the design and specification sections listed in the brief.

## 2. Findings

Severity scale: **critical** gives wrong results on normal use. **Major** breaks a binding rule on
a realistic input. **Minor** breaks a rule only on extreme or malformed input, or weakens
traceability. **Note** needs no code change, or the decision belongs to the owner.

| Id | Severity | What is wrong | Evidence (input → observed) | Suggested owner action |
|---|---|---|---|---|
| A1 | minor | A Monte Carlo result returned as `ok` can contain non-finite statistics. Each run's metric is checked for finiteness, but the sums across runs (mean, standard deviation, paired difference) are not. This breaks MS AC5.4 ("no result ever contains a non-finite number") and the spirit of S1-a. In JSON, `Infinity` turns into `null`. A related effect: a threshold whose own aggregate overflows marks the whole run as failed for every metric. | Model `y = 1e15^20 × 1.7e8` (1.7e308 at every tick), `runMonteCarlo(seed 1, runs 100, metric y max)` → `ok: true`, `mean: Infinity, sd: Infinity, se: Infinity`. Variable `w` in ±1.7e308 → `mean: Infinity`, `p50: 2.229e307`. Only `W_LARGE_MAGNITUDE` warns. | Check every summary statistic and paired difference for finiteness. Return a coded failure (for example `E_NON_FINITE` with the metric named) instead of `ok`. Add a regression test. A realistic model needs values near 1e306 to hit this. |
| A2 | minor | Comparison helpers label an uncomputable change as "deterioration". `computeMetric` returns `undefined` (not a number) for an unknown aggregate. | `compareMetric([], [], "final", "minimize")` → values `NaN`, `interpretation: "deterioration"`. `compareMetric([1],[2],"median",…)` → same. `compareObjective(vq, {series:{}}, sim, "fb")` → `ok`, "deterioration". `computeMetric(sim, {aggregate:"median"})` → `undefined`. | When a value is not finite, return a distinct reading or an error, never "deterioration". Have `aggregateMetric` return NaN, or a coded error, for an unknown aggregate. |
| A3 | minor | `simulate` silently accepts some malformed options. Its own docstring says such values are "rejected …, never silently dropped". | `selection: null` → baseline run, `ok`. `parameterValues: new Map([["demand",99]])` → `ok` with nominal values. `parameterValues: Object.create({demand: 99})` → `ok`, nominal. `options: 5` → `ok`. `parameterValues: {demand: 1e300}` → accepted (the 1e15 literal limit is bypassed). | Reject `null` selections, and reject any `parameterValues` whose prototype is not `Object.prototype` or null. Decide whether override values follow the 1e15 magnitude limit. |
| A4 | minor | Some public functions still throw instead of returning a `Result` (design §7). JSON parsed from a file cannot trigger any of these, but code-built input can. | `canonicalJson` on a valid 100,000-deep array → `RangeError` (design says it "throws only on non-JSON input"). `computeFingerprint({})` → `TypeError`. `validateModel` on an object with a throwing getter → throws. Same for a Proxy with a throwing trap. `simulate` with a throwing getter in `parameterValues` → throws. `computeMetric(null, …)` → `TypeError`. | Either catch at the public boundary, or state in design §7 that only JSON-derived plain data is covered. Make `canonicalJson` iterative or depth-limited. |
| A5 | minor | The paired difference is dropped without a reason, and two ST §5.4 reporting items are missing. When no run is valid in both scenarios, `pairedDifference` is simply absent, which looks the same as "this is the baseline". There is no flag when the two scenarios exclude different runs, and no "share of runs in which the intervention is better". | Baseline fails when demand > 5 and the scenario fails when demand ≤ 5 (seed 2, 100 runs): baseline 46 valid, scenario 54 valid, `pairedDifference` absent with no explanation. | Add a reason (for example `pairedRuns: 0`), or an explicit asymmetry flag when `pairedRuns < min(validRuns)`. Decide whether the ST §5.4 "better in a run" share is in P0 (design §3.5 omits it). |
| A6 | minor | The Monte Carlo work cap counts scenarios × runs × horizon × AST nodes only. Metric and threshold aggregation also costs about H per run per item, and the number of metrics and thresholds is unbounded. | Horizon 1000, 1000 runs, 1 node: 0 thresholds took 254 ms; 200 thresholds took 790 ms (1,093 ms on `6af8f32`). The counted work was 1×10^6 in both cases. 2,000 thresholds were accepted. | Cap the number of metrics and thresholds, or add (metrics + thresholds) × H to the work units. (F29 is still an unmeasured assumption.) |
| A7 | minor | The design (at `da5d4c2`) does not record the API additions of checkpoints 1 and 2, as audit D10 asked. The frontend transcription is compatible, but it is not identical. | Not in design §3.4 or §4: `boundsViolated`, `totalBoundViolations`, `selectionCost`, `compareMetric`, `compareObjective`, `interpretChange`, `metricAbsoluteDiff`, `metricRelativePct`, `E_CANCELLED reason: "notFinished"`, and the optional `scenarios` and `metrics`. Type check: every Monte Carlo and session type in `contract.ts` is exactly equal to the core's, except `MonteCarloConfig`. The contract requires `scenarios` and `metrics`, while the core makes them optional; contract → core is assignable, so nothing breaks. | Record the additions in design §3.4, §3.5 and §4 (the working tree shows `design.md` being edited; that edit was not reviewed). Relax the contract's `MonteCarloConfig` when it switches to re-exports. |
| A8 | minor | The same condition is reported with differently shaped payloads, which a message catalogue cannot render consistently. | `astDepth` from the semantic check: `{variable, value: 33, max: 32}`, with no path. From the input scan (nesting above 100 JSON levels): `{path: "/variables/2/expr/args/0/…" (array index), max: 32}`. `W_BOUND_VIOLATION.details.bound` is a number (`-1`), while `E_PARAM_OUT_OF_BOUNDS.details.bound` is a word (`"min"`). | Use one payload shape per code. Record the convention in design §6. |
| A9 | minor | Free-text screening counts UTF-16 code units, not characters. It also lets invisible or direction-changing characters through. | 150 emoji (300 code units) → `textLength` limit 200 exceeded. `U+009B` (a C1 control character) and `U+202E` (right-to-left override) in a label → accepted. | Decide whether the limit is in characters. Consider refusing C1 controls and bidirectional override characters in labels. The UI shows Arabic text, where an injected override can reorder what a person reads. |
| A10 | minor | Some Monte Carlo tests are weaker than the code allows, and a few areas have no test. | `montecarlo.test.ts` accepts the failure count and the breach share within 4 binomial standard errors, although the result is deterministic: seed 42 gives exactly 140 of 1000, which the auditor recomputed independently. It also compares `wilson95` against the function under test (line 284). No test covers asymmetric failures with pairing, overflow (A1), or chunk sizes of 0, negative, NaN or fractional. | Pin the exact counts (140, the ST §4.4 values for the intervention scenario: mean 0.9269, sd 1.8709, p95 5.3542, breaches 35). Add the missing cases. |
| N1 | note | Two handover claims are inexact. | "No `?? 0` or `?? []` left in simulate": three remain (`simulate.ts` lines 112, 131 and 146). They are benign, apart from the `selection: null` effect in A3. "All 34 known-answer vectors": ST §1.5 prints 28 uint32 vectors plus 15 `u` values; the auditor confirmed every one of them is a literal in `rng.test.ts`. | Correct the wording. |
| N2 | note | D12 was deliberately left unchanged. Output key order follows declaration order, so the JSON text of a result changes when `variables` is reordered, even though every value is identical. | Reversed declaration: same fingerprint, same order, same values, different `JSON.stringify` text. | An owner decision. It matters only if result files are ever hashed. |
| N3 | note | `E_STREAM_COLLISION` is raised for fixed parameters too, although ST §1.4 limits it to random ones. | Found pair `qe5i9bjwy_` and `qve2kf4qdf` (both FNV-1a 3557651517): two `fixed` parameters → rejected. | Restrict the check to random parameters, or accept the over-strict rule (its probability is negligible). |
| N4 | note | `min` and `max` keep the first of two equal values, so a tie between 0 and −0 can give −0. This differs from `Math.min`. | 6 of 5,000 random models differed from the auditor only in the sign of a zero. | None needed. Canonical JSON writes −0 as 0. |
| N5 | note | The `mean` aggregate sums before dividing, so a series of large finite values can fail with `E_NON_FINITE` even when its mean is representable. | Series `[1.7e308, 1.7e308]`: `mean` → `Infinity`; the run is counted as failed. | Accept this (values near 1e308 are already a modelling error), or divide while summing. |
| N6 | note | Study configurations accept unknown keys, while models refuse them. A model with no objectives, studied without metrics, returns `ok` with no statistics at all. | `{seed:1, runs:100, extra:1}` → accepted. Model without objectives and `runs: 100`, no metrics → `ok`, `metrics: []`. | Decide whether to be strict, and whether an empty study is an error. |
| N7 | note | ST §6.4 asks for a warning whenever runs were excluded. The result carries the counts (`failedRuns`), but no warning flag. | Partly failing model: `validRuns 143, failedRuns {E_DIV_ZERO: 57}`; no warning field. | The UI must show it, from `failedRuns.total > 0`. |
| N8 | note | Speed, informal: a Monte Carlo study exactly at the work cap (5×10^7 node evaluations) took 3.5 s on `da5d4c2` and 1.3 s on `6af8f32`, in Node on this PC, measured once. | — | F29 stays an unmeasured assumption until it is timed in a browser worker. |
| N9 | note | The `E_SCHEMA` reason codes come from Zod (`invalid_type`, `too_small`, `unrecognized_keys`), so they may change if the Zod version changes. | `add` with 1 argument → `reason: "too_small"`. | Map them to the project's own keys if the catalogue depends on them. |

## 3. Verified and correct

Each item below was run, not read. Its expected value was typed from the research text or computed
by the auditor's own code.

**Audit defects from `8a2dc24` (all closed):**
- **D1, D-02 and F4 (deep nesting).** Depth 32 is accepted and 33 gives `astDepth`. Expression
  depths of 50, 1,000, 10,000 and 100,000 return `E_LIMIT_EXCEEDED` and never throw. So do
  200,000 nested arrays and 150,000 nested objects through `parseModel`, and cyclic objects.
- **D2 (lone surrogates).** Middle, low, end-of-string and inside a key all give `E_SCHEMA`
  `loneSurrogate`. A valid pair is accepted.
- **D3 (parameter overrides).** Out-of-bounds values, NaN, strings, bigints, unknown keys, derived
  ids and `constructor` are all refused with coded errors.
- **D4.** Unknown objective or `metricBound` variables give `E_UNKNOWN_REF`, and duplicate
  objective ids give `E_DUPLICATE_ID`.
- **D5.** Unknown keys at the top level, in an intervention (`duraton`), on a `lit` node, and a
  JSON `__proto__` key are all refused, with the key named. `prev` with `k` (AC3.3) gives `E_SCHEMA`.
- **D6.** One `W_BOUND_VIOLATION` per variable at its first violating tick, with the total count:
  `x` gives tick 1, count 3; `s` gives tick 3, count 4; `totalBoundViolations` is 7.
- **D7.** Each condition has its specific code: `E_SCHEMA_VERSION`, `E_INVALID_ID`,
  `literalMagnitude`, `E_INTERVENTION_WINDOW` (start 0, start 1.5, start beyond H, duration 0),
  `E_INVALID_COST` (12.5, −1, 2^53), `E_INVALID_BUDGET`, `horizon`, `variables`, `interventions`,
  `astNodesPerExpr`.
- **D8.** No `message` field; errors carry a `reason` key.
- **D9.** 1,000,000 ASCII bytes is accepted and 1,000,001 is refused. The limit counts UTF-8 bytes.
- **D10.** Exports match design §4, plus the additions noted in A7.
- **D11.** Malformed selections are refused, duplicates count once, and a length above 1,024 is
  refused.
- **D13.** Semantic paths use ids.
- **D-01 (cycle naming).** The MS §2.3 cycle gives `["a","c","b","a"]`, a self-loop gives
  `["x","x"]`, a smallest-id reader outside the loop gives `["x","y","x"]`, and two loops with a
  reader give `["m","n","m"]`. A `prev` self-loop is accepted.
- **F2.** Variables named `constructor`, `prototype`, `valueof` and `tostring` load, simulate and
  run in Monte Carlo correctly.

**Deterministic engine.**
- Benchmarks match the research text exactly:
  - A1: backlog 4, 8, 12; served 6, 6, 6; load 10, 14, 18. Order
    `[capacity, demand, load, served, backlog]`.
  - A2: backlog 0, 0, 0.
  - A3: backlog 4, 4, 8.
  - A4: 30 = 18 + 12.
  - A5: 24 request-ticks.
  - A6: backlog 8, 4, 0.
  - B: backlog, replicas, capacity and order as in MS §3.2, with the order exactly as in MS §11.2.
  - C: failed 2, 6, 14, 30; with factor 1, failed 2, 4, 6, 8.
  - CB: open 0, 0, 1, 0; failed 2, 6, 2, 6.
  - D: replicas 6, 8, 9, 9.5, matching the closed form to 0 error over 20 ticks.
  - MS §8.2: all four rows.
  - MS §11.1: the JSON verbatim, cost 5,000.
- **Tick semantics are unchanged by the rewrite.** At t = 1, `prev` returns `initial`. A state
  reports its end-of-tick value, and `time` runs 1..H. Inside an intervention window the override
  applies; outside it the caller's base value applies (capacity 7, 10, 10, 7, 7). Windows (2,2),
  (4,10), (5,1), (3,–) and (–,2) behave as defined, and start 6 > H is refused.
- **Differential test.** `8a2dc24` and `da5d4c2` gave bit-identical series, identical errors
  (codes and payloads) and identical diagnostics on 3,000 + 5,000 random valid models. The auditor
  interpreter matched every value apart from N4.
- **Fingerprint.** The Benchmark A fingerprint `sha256:4d09b305…f0e10f` is identical between the
  engine and the auditor's own canonical JSON with `node:crypto`. A label edit changes it, and a
  declaration-order change does not.

**Random streams and distributions.**
- All 28 uint32 vectors and all 15 `u` values of ST §1.5 match, in both the auditor's generator and
  the engine's. The largest `u` is 0.9999999997671694, below 1. Seed validation refuses −1, 1.5,
  2^32, NaN, "5" and 5n, and accepts 0 and 2^32 − 1.
- Triangular sampling matches every value of ST §3.4 and MS §1.6 to 1e-12. Most match bit for bit:
  both branches, mode = min, mode = max, and continuity at F_c (2,3,10: 2.9999999990686774 just
  below 0.125, then 3). At the largest `u`, every result stays below max. On a 100,001-point grid
  for five shapes the output is monotone and inside its support.
- Uniform(4,8) gives 4, 5, 6, 7.996. Nominal values (F18) are the uniform midpoint and the
  triangular mode.

**Statistics.**
- Type 7 quantiles: S7 gives 1.035, 5.1 and 9.125. With n = 1 every percentile is the value. With
  n = 2, percentiles 0/5/50/95/100 give 1, 1.1, 2, 2.9, 3. On the grid 0..n−1 for n = 2..2,000 and
  percentiles 5, 50 and 95, the error is 0. A non-integer or out-of-range percentile returns null.
- Two-pass variance is exact with a 1e9 offset (30).
- Wilson interval: 12/100 gives [0.06999406437, 0.19812099427]. Also 0/50 → [0, 0.0713],
  50/100 → [0.4038, 0.5962] and 3/10 → [0.1078, 0.6032]. The lower bound is exactly 0 at k = 0 and
  the upper bound exactly 1 at k = n. Without the special case the raw lower bound at k = 0 is not
  exactly 0 for 290 of n = 1..1000, so the special case is needed. z = 1.959963984540054.

**Monte Carlo.**
- **ST §4.4 at N = 10**, recomputed by the auditor from scratch: runs 3 and 5 give 7.684081 and
  7.712121. Baseline mean 1.5396, sd 3.2458, p95 7.6995. Intervention mean 0.9396, sd 1.9809,
  p95 4.6995. Breaches 2/10 and 0/10. Paired difference −0.6000, se 0.4000, against an unpaired
  se of 1.2025 (printed 1.202; exact 1.20247).
- **N = 1000 through `runMonteCarlo`**: p05/p50/p95 = 0 / 0.2745 / 8.3542, mean 2.1423, sd 2.9375,
  paired difference −1.2154, se 0.0426. Mean, sd, p95 and the paired mean are bit-identical to the
  auditor's own study, as are the breach count (140) and its Wilson interval.
- **Common random numbers (F20) and F19.** An intervention that overrides capacity from tick 2
  leaves the demand draws identical (paired difference exactly 0 over 100 runs). The capacity draw
  is still used at tick 1: the mean of the sum equals the auditor's draw + 198. Adding an unrelated
  random parameter leaves the other statistics byte-identical. A `fixed` model gives sd 0, se 0 and
  every quantile equal to the mean.
- **F22 (failed runs).** Valid + failed = requested (143 + 57 = 200). Failures are counted by code,
  and the first 100 are listed (100 of 993). Statistics use valid runs only and match the auditor.
  The paired difference uses runs valid in both: 143 pairs, mean 6.130010907414493, identical to
  the auditor's.
- **S1-a.** When a scenario has zero valid runs, the call returns `E_NO_VALID_RUNS` with per-scenario
  counts by code. This holds both for an override of the whole horizon and for a window from tick 2.
- **F23.** Operators at equality behave as defined: on a metric equal to 1, `ge` 143/143, `gt` 0,
  `le` 143, `lt` 0.
- **Chunking.** Chunk sizes 1, 7, 100 and N, and also 0, −3, NaN, 0.5 and 10^9, give byte-identical
  JSON. Calling `result()` early gives `E_CANCELLED` with `notFinished`. A cancel freezes progress,
  and a cancel after the end keeps the result.
- **Work cap.** 50 nodes × 1000 × 1000 = 5×10^7 is accepted, and 51 is refused with every factor
  named. With two scenarios, 25 nodes is accepted and 26 refused.
- **Study configuration.** Every malformed configuration probed (null, an array, a bad seed, bad
  runs, a scenario named "baseline", a duplicate id, an unknown intervention, a string selection, an
  unknown aggregate, the operator `eq`, a NaN threshold, a duplicate threshold id) returns a coded
  error and never throws.

**Honesty.**
- No `if (!x.ok) return;` and no `toBeCloseTo` remain in the in-scope tests.
- Expected values in the rng, stats and Monte Carlo tests are literals from the research
  documents, with tolerances of half a unit of the last printed digit. The exceptions are A10.
- The KIRO_USAGE attribution of checkpoint 1 and 2 work to Claude Code is consistent with the
  commits.
- The 16 in-scope test files pass (311 tests). The handover's 17 files and 319 tests include
  `tests/assets.test.ts`, which this audit did not run.

## 4. Not verified

- Browser execution, Web Worker transfer, and bit-identical results across browsers. Everything
  here ran in Node 26.
- Speed in a browser and the F29 work cap. Only the informal Node timings of N8 exist.
- `npm run check` and the full test suite (the optimiser files were changing during the audit).
  `tests/assets.test.ts` was not run.
- The domain models (Pumpkin & Co., clinic) on this commit. Hypothesis, not a fact: the earlier
  audit's bit-identical Pumpkin results carry over, because the differential test shows unchanged
  semantics on random models. This was not rerun.
- ST §5.2 independent-seed figure (−1.3561, se 0.1059), ST §4.3 seed-to-seed spread, and the ST §6.5
  NumPy cross-check.
- The release-checklist items F2, F3, F4 and F6 were checked against the handover's description
  only. Their source text was not found on this branch.
- The uncommitted `design.md`, `ENGINE_HANDOVER.md` and `KIRO_USAGE.md` edits in the working tree,
  and the optimiser (out of scope).
- Property-test catalogues beyond the tests already in the repository.

## 5. Open questions for the project director

1. A1 and A3: should these be fixed before release, or recorded as accepted limits? Both need input
   that the studio does not produce today.
2. A5: is the "share of runs in which the intervention is better" (ST §5.4) part of P0?
3. A9: should labels be limited in characters rather than code units, and should bidirectional
   override characters be refused, given that the studio ships in Arabic?
