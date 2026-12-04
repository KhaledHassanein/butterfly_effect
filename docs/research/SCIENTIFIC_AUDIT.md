# Scientific audit of the computational-core research documents

**Scope.** Independent mathematical audit of five research documents that will become the implementation spec for `src/core`:
`MATHEMATICAL_SPECIFICATION.md` (MS), `STATISTICAL_METHODS.md` (ST), `OPTIMIZATION_METHODS.md` (OPT), `ECOMMERCE_MODEL.md` (EC), `HEALTHCARE_MODEL.md` (HC). Context: `BUILD_HANDOFF.md` sections 1-3 and 5.

**Date.** 2026-12-04. **Auditor.** Independent mathematical auditor, an AI-simulated role (Claude Opus 5.5), not a human credential. Time-boxed (~20 minutes of work); priority was given to findings that would cause a wrong implementation or a wrong expected test value.

**Method.**
- Every recomputed value comes from the auditor's own Node scripts, written from the equations and JSON as printed in the documents. The other specialists' scratch scripts were not opened or reused. Scripts (outside the repo): `C:\Users\slash\AppData\Local\Temp\claude\e8c6fd95a9b79e02\752016fa-1b8a-4cf3-9cf8-eb44c3a3d61b\scratchpad\audit\` — `engine.js` (own minimal AST evaluator: deterministic Kahn with min-id queue, `ref` = current tick, `prev` = previous tick on states only, lazy `if`, exact comparisons returning 1/0, divide-by-zero and non-finite checks), `extract.js` (parses the ```json blocks of the documents verbatim), `mathspec.js`, `stats.js`, `w.js`, `opt.js`, `ecom.js`, `health.js`, `misc.js`.
- The two domain-model JSON blocks were run **exactly as printed** (the evaluator accepts their short node forms `{"lit"}`, `{"literal"}`, `{"ref"}`, `{"prev"}` and the aliases `gte`/`lte`, which the normative schema does not; see C4).
- All numbers are **synthetic-fixture** results: they show the arithmetic is reproducible, not that any model reads correctly on real data.
- Items not recomputed are marked **NOT CHECKED** with a reason. A doc's number is never copied as a "recomputed" value.

---

## 1. Summary verdict

| Document | Recomputation result | CRITICAL | MAJOR | MINOR | NOTE |
|---|---|---|---|---|---|
| MS | All benchmarks MATCH (A, intervention table, B table and order, C, circuit breaker, D and closed form, cycle arrays, conservation, AC5.3). 4/8/12 and 0/0/0 hold. | 2 (C1, C5) | 7 | 2 | 2 |
| ST | All 34 known-answer vectors MATCH; all distribution mappings, quantile example, Wilson example, MC worked example, CRN and sensitivity numbers MATCH. One acceptance criterion is mathematically false (C2). | 1 (C2) | 4 | 3 | 2 |
| OPT | BM-A, BM-B, BM-C, BM-D: every row, optimum, ranking, frontier, simulate count and the budget-variant checks MATCH. | 1 (C5, shared) | 4 | 1 | 2 |
| EC | Baseline 5-tick tables, 12 scenario summaries, both full 14-tick tables and all conservation identities MATCH. Best pair confirmed as the true optimum among all 76 feasible subsets. JSON not loadable under the normative schema; one parameter breaks under Monte Carlo. MC table NOT CHECKED. | 2 (C1, C4) | 3 | 4 | 1 |
| HC | All tables MATCH (5-tick, 12-tick, summaries, all 10 pairs, conservation residual). "Best pair" is **not** the optimizer's answer: a triple within budget is better. MC table NOT CHECKED. | 2 (C3, C4) | 2 | 3 | 0 |

Findings are counted against every document they touch, so the per-document counts overlap.

---

## 2. Findings (ranked)

### CRITICAL — would break tests or the implementation

**C1. Same-target interventions: model-load rejection contradicts the flagship model and the optimizer.**
- MS §0 row 8, §8.1, AC8.3: two interventions on one parameter with overlapping windows are rejected **at load** (`E_INTERVENTION_CONFLICT`, phase "load" in §5.2).
- EC §4 and its JSON declare `iv_ads_peak` (ad_spend, ticks 4-7) and `iv_ads_always` (ad_spend, ticks 1-14). Overlapping, same target. Under MS the whole EC model fails validation, so no EC test can run.
- OPT §1.3 says validation "should reject such declarations unless they are levels", but also guards per candidate (`conflicting_override`); OPT §10 Q4 leaves it open.
- **Resolution.** Conflicts are a property of a *selection*, not of the model. Allow any number of interventions on one target in the model. Reject a scenario that activates two overlapping same-target interventions (`E_INTERVENTION_CONFLICT`, phase "scenario"); in the optimizer mark such candidates `conflicting_override` without simulating. Change MS §5.2 phase to "scenario" and AC8.3 accordingly. This also gives "levels" for free (C-related M10).

**C2. ST §7.4 AC2 ("k = 0 gives lower exactly 0 after clamp; k = n gives upper exactly 1") is false for the formula as written.**
- Evidence: with the §7.3 formula and clamp `max(0, ·)` / `min(1, ·)`, the k = 0 lower bound is a tiny **positive** residue (e.g. 6.94e-18 at n = 50, 3.47e-18 at n = 100), which `max(0, ·)` does not remove. Over n = 1..1000, lower ≠ 0 in **180** cases and upper ≠ 1 (k = n) in **298** cases. The doc's own comment ("the 0/n case gives ~7e-18 otherwise") confirms the residue is positive.
- **Fix.** Special-case: `if (k === 0) lower = 0; if (k === n) upper = 1;` then clamp. Keep AC2 as written once the special case is in the normative formula.

**C3. HC §4 / §7.4: "the optimiser's best pair within budget for O1" is not what an exhaustive optimizer returns.**
- HC brute-forced only the 10 pairs. Exhaustive enumeration of all 32 subsets (budget 60,000) gives, for O1 (minimize sum of `total_waiting`):

| rank | subset | cost | patient-hours waiting | walk-outs | max waiting |
|---|---|---|---|---|---|
| 1 | add_clinician_peak + open_extra_room_peak + room_turnover_protocol | 54,000 | **6.20** | 0.00 | 3.40 |
| 2 | add_clinician_peak + open_extra_room_peak | 42,000 | 9.20 | 0.00 | 3.40 |
| 3 | add_clinician_peak + open_extra_room_peak + wait_time_display | 50,000 | 9.20 | 0.00 | 3.40 |
| 4 | add_clinician_peak + add_triage_nurse_peak + open_extra_room_peak | 60,000 | 9.20 | 0.00 | 3.40 |

  Mechanism: with 5 rooms at 3.0 patients/room-h, peak consult capacity is min(12.8, 15) = 12.8 instead of 12.5.
- For O2 and O3 the pair does win (cost tie-break: 42,000 is cheapest at LWBS 0 / max 3.40).
- **Fix.** In HC, state that the pair is the best *pair*; the optimizer's O1 answer at budget 60,000 is the triple (6.20, 54,000). Any optimizer fixture built on HC must expect the triple for O1, the pair for O2 and O3.

**C4. Neither domain-model JSON is loadable under the normative schema (MS §11).** Each mismatch would be a load error or a silent misread:

| Item | MS §11 (normative) | EC JSON | HC JSON |
|---|---|---|---|
| `schemaVersion` | `"1.0"` | `"0.1"` -> `E_SCHEMA_VERSION` | `"0.1"` |
| model `id` pattern `^[a-z][a-z0-9_]{0,63}$` | — | `halloween-flash-sale` -> `E_INVALID_ID` | `urgent-care-walk-in-clinic` -> `E_INVALID_ID` |
| `timeStep` | `{value, unit}` | `{unit, size}` | `{unit, size}` |
| expression key | `expr` | `expression` | `expression` |
| literal | `{op:"lit", value}` | `{"lit": n}` | `{"literal": n}` |
| ref / prev | `{op:"ref", id}` / `{op:"prev", id}` | `{"ref": id}` / `{"prev": id}` | same as EC |
| comparisons | `ge`, `le` | `gte`, `lte` | `gte`, `lte` |
| parameter value | `distribution` (always) | `initial` + optional `distribution` | `distribution` |
| distribution tag | `kind` | `type` | `kind` |
| provenance | `source: {kind, note}` (required) | `assumption` string | `assumption` string |
| intervention start | `start` | `startTick` | `startTick` |
| constraints | array `[{kind:"budget", maxCents}, {kind:"metricBound", ...}]` | object `{budgetCents}` | object `{budgetCents, bounds:[{parameter,min,max}]}` |

- **Fix.** One schema (MS §11, with the additions in section 6 below). Convert both domain fixtures to it before they are committed to `src/examples/`; the auditor's evaluator shows the *equations* are correct, so conversion is mechanical. Do not add parser aliases (`gte`, `literal`, `startTick`): one spelling per concept.

**C5. "Any diagnostic rejects the candidate" (OPT) collides with warning diagnostics (MS), and would reject every candidate of both domain models.**
- OPT §1.1 ("simulation of x produced no diagnostic") and §5.1 (`simulation_error` on "engine diagnostic in any run ... bound breach of a variable").
- MS §5.2 defines `W_*` diagnostics that "never abort", including load-phase `W_UNUSED_VARIABLE` ("read by nothing and not an objective"). Recomputed: EC has an unused variable (`lost_stock`), HC has one (`operating_cost_cents`). A literal implementation of OPT therefore marks **every** EC and HC candidate `simulation_error`, and `best = null`.
- MS §4.3 says bound breaches are diagnostics (run continues, flagged); OPT treats them as rejections. The two are compatible only if stated per context.
- **Resolution.** Optimizer rejects a candidate (`simulation_error`) iff any run raises an `E_*` error **or** a `W_BOUND_VIOLATION`. All other `W_*` (unused variable, large magnitude) are reported, never rejecting. Simulation and Monte Carlo reports keep MS behaviour (flag and count bound violations, do not exclude).

### MAJOR — must be decided before implementation

**M1. Deterministic ("nominal") value of a random parameter is undefined.** MS §1.1 only defines θ_p as fixed or one draw per run. EC stores a nominal value in `initial`; HC's JSON has *no* nominal value, yet its baseline (65.11 patient-hours) needs base 8, multiplier 1.6, consult 3.2, renege 0.3. ST §9.2 says "mode/mean". Recomputed: the rule "triangular -> mode, uniform -> midpoint, fixed -> value" reproduces **both** documents' deterministic tables exactly. **Resolution:** adopt that rule as `nominalValue(distribution)`; no extra field.

**M2. EC `restock_lead ~ triangular(4, 5, 8)` breaks under Monte Carlo.** `receipts = if(eq(tick, 1 + restock_lead), restock_qty, 0)` with exact equality (MS §5.1 rule 6) and continuous draws: across a 1000-point u-grid, **0** draws give an integer lead, so the restock never arrives. Example: lead 5.3 -> Σ receipts 0, cum_profit 120,936 (baseline 626,964), 209.2 orders lost to stockout. EC's MC table rounded the lead *outside* the model (EC §10 gap 2) with its own LCG, so the engine cannot reproduce it. **Resolution (no new operator):** rewrite the trigger as "first tick at or after arrival": `if(ge(ref(tick), add(1, ref(restock_lead))), if(lt(sub(ref(tick), 1), add(1, ref(restock_lead))), ref(restock_qty), 0), 0)`. Identical to the current numbers for integer leads (5 and the 2 of `iv_expedite`); continuous leads arrive on tick ⌈1 + lead⌉. Defer `discretize` (ST §3.5) to P1.

**M3. Windowed override of a random parameter: ST §2.3 is wrong for partial windows.** ST says the overridden parameter's "stream is simply not read" and it has "zero spread in the intervention scenario". With a window (e.g. EC `iv_ads_peak` ticks 4-7, HC `add_clinician_peak` ticks 4-7) the base value is still needed outside the window. **Resolution:** always draw every random parameter's per-run value (OPT §6.2 already says "still derived"); the override replaces it only inside its window. Remove the zero-spread sentence or restrict it to whole-horizon overrides.

**M4. Failed Monte Carlo runs: excluded (MS §5.2, ST §4.2, §6.4) vs. candidate rejected (OPT §5.1).** Both are defensible in their own context. **Resolution:** MC report: exclude, count (`N_valid`, `N_excluded`, per-code counts), warn. Optimizer: one failed run rejects the candidate. State both explicitly in one place.

**M5. `resample: "tick"` (ST §2.1) contradicts MS §1.4 / AC1.4 ("parameters are constant within a run").** **Resolution:** P0 accepts only per-run sampling; `resample` is either absent or `"run"`; `"tick"` -> `E_SCHEMA` until P1 (stream keys already reserve `tick`).

**M6. Degenerate distributions.** MS §1.6 / §5.2 rejects `min >= max` (`E_INVALID_DISTRIBUTION`); ST §3.1 accepts `min == max` with a warning `DEGENERATE_DISTRIBUTION`. **Resolution:** reject (use `fixed` for constants). Drop the `min == max` clauses from ST P6 and §3.6.

**M7. Breach operator.** ST §7.1 uses `metric >= T`; EC and HC ask `P(max > 60)` and `P(max > 15)`. **Resolution:** a threshold is `{objectiveOrMetric, aggregate, op: "gt" | "ge" | "lt" | "le", value}` with `op` **required**; no default.

**M8. Limits disagree.** MS §9: optimizer candidates 1024, work = runs × H × total AST nodes ≤ 5e7. OPT §2.2: `MAX_CANDIDATES` 4096, work = N_eval × R × H × V ≤ 5e7. OPT AC-2.1 (13 interventions refused) assumes 4096. **Resolution:** 4096 candidates (n ≤ 12 on/off); one work formula, `N_eval × R × H × totalAstNodes`, cap 5e7, both marked "not measured" until calibrated.

**M9. Error-code registry is split.** ST uses `DEGENERATE_DISTRIBUTION`, `DIVISION_BY_ZERO`; OPT uses `OPTIMIZER_CANDIDATE_CAP`, `OPTIMIZER_WORK_CAP`, `OBJECTIVE_SCALE`; MS §5.2 has `E_DIV_ZERO`, `E_LIMIT_EXCEEDED`. **Resolution:** MS §5.2 is the only registry. Map: `DIVISION_BY_ZERO` -> `E_DIV_ZERO`; caps -> `E_LIMIT_EXCEEDED {limit: "optimizerCandidates" | "optimizerWork", value, max}`; add `E_OBJECTIVE_SCALE`; add `E_INVALID_SEED`, `E_INVALID_RUNS`, `E_STREAM_COLLISION` (ST §1.4). Optimizer row reasons (`over_budget`, ...) stay as status reasons, not error codes.

**M10. Intervention levels (OPT §1.1) do not exist in the MS schema.** **Resolution:** P0 is on/off only (OPT §10 Q3 says that suffices for G5). A "level" is modelled as several interventions on one target, made mutually exclusive by the C1 selection rule.

**M11. Objective and constraint shape.** Models declare several objectives (EC 2, HC 3); the optimizer optimizes one. HC puts parameter value limits in `constraints.bounds`; MS puts them in each variable's `bounds` and uses `constraints` for budget and metric bounds. **Resolution:** `objectives[]` is a list; an optimizer call names one `objectiveId`; others can be added as `metricBound` constraints. Parameter limits live only in `variable.bounds`.

**M12. Optimizer seeding.** OPT §2.4 uses `deriveRunSeeds(baseSeed, runs)`; ST keys draws by `(seed, runIndex, streamId, tick)`. OPT AC-6.2 (baseline per-run outputs equal a standalone MC run) only holds if both use the same keys. The "fresh seed set" `hash(baseSeed, "recheck")` (OPT §6.4) is undefined. **Resolution:** the optimizer passes `(seed, r)` straight to the ST keying, no seed list. Recheck seed = `fmix32((seed ^ fnv1a32("recheck")) >>> 0)`.

**M13. Money rounding and currency comparisons.** MS §5.1 rule 7: never round inside dynamics, round half-away-from-zero only for display/export. ST §7.1: for currency metrics "integer cents are compared", which implies rounding before a threshold test. OPT §3.1 quantises with `Math.round` (half toward +∞, not half-away-from-zero). **Resolution:** only `costCents` and the budget are integers. Objectives, metric bounds and thresholds compare raw doubles. Display rounding is half-away-from-zero (`Math.sign(x) * Math.round(Math.abs(x))`); optimizer quantisation keeps `Math.round(J / tol)` because it is only an ordering key.

### MINOR

- **m1 (EC §6, HC §6).** Conservation identities are written as exact equalities, but floats leave residuals: EC stock identity -5.7e-14 (baseline), -1.1e-13 (pair_plus_qty); HC 1.4e-14 to 2.8e-14. Tests must use the MS §4.2 tolerance `1e-9 · max(1, Σ|in|)`.
- **m2 (ST §6.5).** "Same as numpy within 1e-12" is absolute; money-valued metrics (~1e5-1e6 cents) can differ by more after rounding. Use `|a − b| ≤ 1e-12 · max(1, |b|)`. The integer formula itself is exactly type 7 in real arithmetic (h = (n−1)q/100); the float `floor((n−1)·p)` and the integer `j` agreed for all n = 1..2000, q ∈ {5, 50, 95}.
- **m3 (ST §9.3).** The printed floats (13.799999999999999, 10.199999999999996) are reproduced only when x± are computed as `x0 * (1 ± δ)` (6 × 1.1 = 6.6000000000000005); a literal 6.6 gives 10.200000000000001. Elasticity: auditor -1.500000000000001 vs doc -1.5000000000000013. Normative: compute x± as `x0 * (1 ± δ)` and test with 1e-9, as ST already says.
- **m4 (OPT §8, MS §3.2 prose).** Identifiers `perInstance`, `retryRate`, `eA`..`eD`, `perReplica`, `retryFactor` violate the id pattern; fixtures must use snake_case. OPT AC-3.3 (ids "differing only in case/diacritics") cannot be built from valid ids; replace with ids that differ by `_` vs digits (code-unit vs locale order differ there).
- **m5 (EC model).** Revenue applies `discount_rate` on the **shipment** day, while the discount drives conversion on the **order** day. Orders accepted on day 7 and shipped later pay full price; backlog shipped during days 5-7 gets the discount. The `discount` scenario numbers reflect this timing artefact. Document it or move the price onto accepted orders.
- **m6 (EC §1, §4).** "The two moves only pay off together" is overstated: `iv_ads_peak` alone is +3,771 cents (recomputed 630,735 vs 626,964). The interaction claim (+98,095) is correct.
- **m7 (HC §3, EC §3).** Queue carry-over (`prev(q) -> load -> q`, gain exactly 1) is called "reinforcing while overloaded" (HC) and B2 "balancing" (EC). A unit-gain carry-over is an accumulator, not a reinforcing loop. Follow MS §6.1: do not label polarity in P0.
- **m8 (HC).** `overtime_hours = consult_queue / consult_rate` is one clinician's hours, not "one clinician team"; `close_tick` must be kept equal to the horizon by hand (silently zero overtime if the horizon changes). EC `lead_time = prev(backlog)/capacity` has no guard: an intervention setting `pick_cap_base` to 0 would raise `E_DIV_ZERO`; declare `bounds.min > 0` on capacity parameters.
- **m9 (EC §5, HC §7.6).** MC tables used a private LCG (EC) and mulberry32 with 2,000 draws (HC); mulberry32 is the generator ST §1.2 rejected and N = 2,000 is outside ST's allowed [100, 1000]. Label these tables "illustrative, not engine output" and regenerate them with the engine.
- **m10 (ST §3.3).** States as fact that `Math.sqrt` makes the sampler "bit-reproducible across engines"; MS §7.4 flags the same claim UNVERIFIED. Keep the flag and add a cross-browser known-answer test (Playwright) for the §3.4 triangular values.

### NOTE

- **n1 PRNG construction (ST §1).** Sound for P0. Each single-coordinate change (run, stream, tick) is a bijection, as claimed. Cross-coordinate collisions are possible (32-bit keys, birthday bound): about (N·P)²/2³³ ≈ 4.7 colliding (run, parameter) pairs per study at N = 1000, P = 200 — harmless, since a collision only reuses a u for an unrelated pair. Reproduced: 0 duplicates in 1000 × 100 keyed draws; KS D = 0.00146 (critical 0.00304); mean 0.4995, variance 0.0835; demand/capacity correlation 0.0005. The doc correctly calls these sanity checks, not a test battery.
- **n2 Stream-id collision rejection (ST §1.4).** Sound and cheap; probability ≈ n²/2³³ (≈ 4.7e-6 at n = 200). Acceptable, because the alternative (index-based ids) would break "inserting a variable never shifts another stream".
- **n3 Tie-break (OPT §3).** A strict total order: keys 1-3 are integers, key 4 is lexicographic over unique sorted ids, so distinct candidates always differ. `Math.round` is asymmetric for negative halves, which is harmless (still a deterministic function). The `OBJECTIVE_SCALE` guard matters: tol 1e-6 caps |J| at about 9e9.
- **n4 EC lead_time "Little-style".** Little's law is a long-run average relation; using it per tick in a transient is a modelling heuristic, not an application of the theorem. Fine if labelled.
- **n5 EC optimality.** The best pair (`iv_ads_peak` + `iv_temps`, 686,589.6 cents, cost 100,000) is the true optimum over all 76 feasible subsets (budget 300,000, same-target exclusion). The runner-up (ads_peak + discount + restock_qty + temps, 686,029.58) is only 560 cents behind with peak backlog 107: under uncertainty the ranking is fragile, so report the paired difference (OPT §6.4).
- **n6** MS's optional `time` leaf and the domain models' `tick` state counters are both legal; the counters work unchanged if `time` is added.

---

## 3. Recomputation tables (expected = document, recomputed = auditor)

### 3.1 MATHEMATICAL_SPECIFICATION

| Item | Expected | Recomputed | Result |
|---|---|---|---|
| A order | capacity, demand, load, served, backlog | same | MATCH |
| A backlog / served / load | 4,8,12 / 6,6,6 / 10,14,18 | same | MATCH |
| A `scale_to_10` whole horizon | 0,0,0 | 0,0,0 | MATCH |
| A capacity 10, start 2, duration 1 | 4,4,8 | 4,4,8 | MATCH |
| A identical-value override | 4,8,12 | 4,8,12 | MATCH |
| A demand 11 (P7) | 5,10,15 | 5,10,15 | MATCH |
| A conservation Σd = Σs + b_H | 30 = 18 + 12 | 30 = 30 | MATCH |
| A backlog-time | 24 | 24 | MATCH |
| B order | demand, load, per_replica, capacity, order, replicas, served, backlog | same | MATCH |
| B capacity / load / served | 6,6,10,14,14,14,14,14 / 10,14,18,18,14,10,10,10 / 6,6,10,14,14,10,10,10 | same | MATCH |
| B backlog / order / replicas | 4,8,8,4,0,0,0,0 / 2,2,0… / 3,5,7,7… | same | MATCH |
| B Σbacklog, Σserved | 24, 80 | 24, 80 | MATCH |
| Cycle a,b,c | ["a","c","b","a"] | same | MATCH |
| Self-cycle | ["x","x"] | same | MATCH |
| C retry storm offered/served/failed | 10,14,22,38 / 8×4 / 2,6,14,30 | same | MATCH |
| C retryFactor 1 | 2,4,6,8 | same | MATCH |
| Circuit breaker open/offered/failed | 0,0,1,0 / 10,14,10,14 / 2,6,2,6 | same | MATCH |
| D replicas t1-4 | 6, 8, 9, 9.5 | same | MATCH |
| D closed form, t = 1..20 | ≤ 1e-12 | max error 0 | MATCH |
| AC5.3 overflow | E_NON_FINITE at tick 2 | E_NON_FINITE at tick 2 | MATCH |
| Triangular(4,6,10) u = 0.5 / 0.2 / 0 | 6.535898384862246 / 5.549193338482967 / 4 | same | MATCH |
| 0.1 + 0.2 | 0.30000000000000004 | same | MATCH |

### 3.2 STATISTICAL_METHODS

| Item | Expected | Recomputed | Result |
|---|---|---|---|
| fmix32(0), (1), (0xDEADBEEF), (0xFFFFFFFF) | 0, 1364076727, 233162409, 2180083513 | same (fmix32(1) = 0x514E28B7) | MATCH ×4 |
| fnv1a32 demand / capacity / a | 2479221182 / 1780010889 / 3826002220 | same | MATCH ×3 |
| drawU32 table, 3 seeds × 5 runs | 15 values | all 15 identical; u values to 10 dp identical | MATCH ×15 |
| Per-tick seed 42 ticks 1-3 | 4171292347, 1264100193, 3452470608 | same | MATCH ×3 |
| capacity stream, seed 42 runs 0-2 | 3913055953, 2890895221, 2893441784 | same | MATCH ×3 |
| Triangular / uniform worked mappings (§3.4, 17 values) | as printed | identical (all bit-equal) | MATCH |
| Type-7 quantiles of the 10-value sample | 1.035, 5.1, 9.125 | 1.035, 5.1, 9.125 | MATCH |
| Wilson 12/100 | [0.06999406437, 0.19812099427] | same to 11 dp | MATCH |
| Wilson 0/50, 50/100, 3/10 | [0, 0.0713], [0.4038, 0.5962], [0.1078, 0.6032] | same (0/50 lower is 6.9e-18, see C2) | MATCH (values) / AC FALSE |
| MC worked example N = 10, seed 42 (u, demand, backlogs, all 10 rows) | as printed | identical to 6 dp | MATCH |
| Baseline mean / sd / p95 | 1.5396 / 3.2458 / 7.6995 | 1.5396 / 3.2458 / 7.699503 | MATCH |
| Intervention mean / sd / p95 | 0.9396 / 1.9809 / 4.6995 | same | MATCH |
| N = 1000 baseline p05/p50/p95, mean, sd | 0 / 0.2745 / 8.3542, 2.1423, 2.9375 | same | MATCH |
| CRN paired, N = 10 | -0.60, se 0.400, unpaired 1.202 | -0.6000, 0.4000, 1.2025 | MATCH |
| CRN paired, N = 1000 | -1.2154, se 0.0426 | same | MATCH |
| Independent seed 777 | -1.3561, se 0.1059 | same | MATCH |
| Triangular(6,10,14) N = 1000 mean / variance | 10.0954 / 2.679 | same | MATCH |
| Duplicates, 1000 × 100 keyed draws | 0 | 0 | MATCH |
| KS D over 200,000 draws | 0.00146 | 0.00146 | MATCH |
| Mean / variance / correlation | 0.4995 / 0.0835 / 0.0005 | same | MATCH |
| Sensitivity swings / elasticities | 3.6, 6.0 / -1.5, 2.5 | 3.6, 6 / -1.5, 2.5 (within 1e-9) | MATCH |
| MC sensitivity (cap 9 / 10 / 11, elasticity) | 4.0602 / 2.1423 / 0.9269, -7.31 | same | MATCH |
| mulberry32 duplicates (23,800), KS 0.00311 | — | NOT CHECKED (abandoned design) | — |
| p95 seed variability over 300 seeds | sd 0.787 / 0.276 | NOT CHECKED (time box) | — |

### 3.3 OPTIMIZATION_METHODS

| Item | Expected | Recomputed | Result |
|---|---|---|---|
| BM-A 16 rows (cost, J, final/max, status) | table 8.1 | identical | MATCH |
| BM-A optimum / full ranking / frontier | {faster_instance, shed_load}, J 0, 50,000 / 13-item order / {}→{shed_load}→{faster_instance, shed_load} | identical | MATCH |
| BM-A budget 50,000 | same optimum, 8 feasible | same, 8 | MATCH |
| BM-B 8 rows, final backlogs (12/0, 0/12, 0/0, 0/6) | table 8.2 | identical | MATCH |
| BM-B optimum / ranking / frontier | {downstream, upstream} 30 / … / {}→pair | identical | MATCH |
| BM-B budget 40,000 | baseline best, frontier {} | identical | MATCH |
| BM-C 16 rows, ranking, frontier, optimum (declared out of order) | {alpha_extra} | identical | MATCH |
| BM-D 16 statuses, ranking, frontier | table 8.4 | identical | MATCH |
| Simulate counts BM-A/B/C/D | 13 / 7 / 6 / 10 | 13 / 7 / 6 / 10 | MATCH |
| Drain fixture | 8, 4, 0 | 8, 4, 0 | MATCH |
| AC-3.4 quantisation of 0.1+0.2 and 0.3 | 300000, 300000 | 300000, 300000 | MATCH |
| CRN example 6.3 (Park-Miller) | — | NOT CHECKED (analytic result is trivially correct: difference ≡ 2) | — |

### 3.4 ECOMMERCE_MODEL (JSON as printed)

| Item | Expected | Recomputed | Result |
|---|---|---|---|
| Variable counts | 49 = 24 + 4 + 21 | 49 = 24 + 4 + 21 | MATCH |
| Current-tick DAG | acyclic | acyclic | MATCH |
| prev() only on states; exactly 5 links | 5 | 5, all on states | MATCH |
| Baseline ticks 1-5, flow and money tables | as printed | identical | MATCH |
| 12-scenario summary (cum_profit, max/final backlog, lost, refunds, accepted, shipped, received, final stock) | table 7.2 | identical (cum_profit to the cent after rounding, e.g. 686,589.6 → 686,590) | MATCH |
| Worse-case 14-tick table | as printed | identical (rounded) | MATCH |
| Best-pair 14-tick table | as printed | identical (rounded) | MATCH |
| Stock / orders / profit identities | hold | residual ≤ 1.1e-13 | MATCH (tolerance needed, m1) |
| Best pair vs all subsets | "best among those tried" | true optimum of 76 feasible subsets | MATCH (stronger) |
| MC table (seed 12345, LCG) | — | NOT CHECKED (private RNG, rounding outside model; not reproducible by spec) | — |

### 3.5 HEALTHCARE_MODEL (JSON as printed)

| Item | Expected | Recomputed | Result |
|---|---|---|---|
| Variable counts | 30 = 15 + 3 + 12 | 30 = 15 + 3 + 12 | MATCH |
| Current-tick DAG; prev only on states | yes | yes | MATCH |
| Baseline ticks 1-5 (15 columns) and 12-tick list | as printed | identical | MATCH |
| Single-intervention summary (7 rows, 10 columns incl. residual) | table 7.3 | identical (add_clinician residual 1.5e-14 vs 2.8e-14, float noise) | MATCH |
| All 10 pairs | table 7.4 | identical | MATCH |
| Best pair ticks 1-5 | as printed | identical | MATCH |
| "Optimiser's best within budget for O1" | pair, 9.20 | triple, 6.20 (C3) | MISMATCH |
| MC table (seed 42, mulberry32, 2,000 draws) | — | NOT CHECKED (private RNG, N outside spec) | — |

---

## 4. Cross-document consistency: decisions an implementer must not have to make

| # | Topic | Conflicting or missing passages | Recommended resolution |
|---|---|---|---|
| 1 | `prev()` on non-states | MS §0/§2.1 states only; handoff "variables that have an initial value"; domain models comply | States only (`E_PREV_NOT_STATE`) |
| 2 | `ref(state)` | HC Q1 asks; MS §1.1 implies end-of-tick | `ref(s)` at tick t = end-of-tick value of s at t |
| 3 | Truthiness, comparison results | HC Q2 asks; MS §5.1 rules 6, 8 | Comparisons return 1/0; a condition is true iff ≠ 0 |
| 4 | Equality | MS exact; ST exact; EC `eq` on a random lead (M2) | Exact IEEE; no tolerance in the engine |
| 5 | `if` | MS lazy | Lazy |
| 6 | Window | MS `[start, start+duration−1] ∩ [1, H]`; EC/HC same in words | Keep MS; field name `start` |
| 7 | Cost semantics | MS one-off (assumption); EC/HC budget-only; OPT selection-only | `costCents` counts against the budget only, never enters model variables; one-off |
| 8 | Same-target interventions | C1 | Selection-level conflict, not model-level |
| 9 | Schema field names | C4 | MS §11 spelling everywhere |
| 10 | Nominal value | M1 | mode / midpoint / value |
| 11 | resample | M5 | P0 per-run only |
| 12 | Failed MC runs | M4 | Report: exclude and count; optimizer: reject candidate |
| 13 | Integer-valued random parameter | EC §10 gap 2; ST §3.5 (P1 `discretize`) | P0: no discretize; write arrival tests with `ge`/`lt` (M2) |
| 14 | Error codes | M9 | MS §5.2 is the registry |
| 15 | Optimizer quantile | OPT §6.1 "single definition"; ST §6 type 7 with integer percent | ST §6 integer-percent type 7; non-integer percentiles rejected |
| 16 | Money rounding | M13 | Raw doubles everywhere except costs/budget |
| 17 | Breach operator | M7 | `op` required |
| 18 | Bounds in optimizer | C5 | `W_BOUND_VIOLATION` rejects a candidate; elsewhere flag only |
| 19 | Limits | M8 | 4096 candidates; one work formula |
| 20 | Degenerate distributions | M6 | Reject |
| 21 | Intervention levels | M10 | On/off only in P0 |
| 22 | Objectives / constraints | M11 | Optimizer call selects one objective id |
| 23 | Seeds in optimizer | M12 | Use ST keys directly |

---

## 5. Methods and claims challenged

- **Units.** MS, OPT, EC and HC are dimensionally consistent at tick = 1 (checked by reading every equation in the JSON). EC `load = prev(backlog) + accepted` adds a stock and one tick of flow; valid only because the engine never scales by Δ (MS §1.2), which is the right contract.
- **Negative stocks.** None can go negative under the given parameters: EC `on_hand`, `backlog` and HC `triage_queue` are protected by `min`; HC `consult_queue = backlog − renege_rate·max(0, backlog − tol) ≥ 0` only while `renege_rate ≤ 1`. Declare `bounds: {min: 0, max: 1}` on `renege_rate` and `bounds.min: 0` on all stocks so MS §4.3 diagnostics can fire.
- **Identities.** All stated identities hold algebraically and numerically (residual ≤ 1.1e-13), with tolerance (m1).
- **Claim strength.** All five documents carry the right caveats (not causal, not a prediction, best among enumerated). Overstatements: EC "only pay off together" (m6); HC "optimiser's best pair" (C3); HC and EC loop-polarity labels (m7); ST "bit-reproducible across engines" stated as fact (m10). OPT's "normal approximation 95% interval" for the paired difference is labelled correctly, but ST §8 bans "confidence"; keep OPT's label "approximate 95% interval (normal approximation), Monte Carlo error only".
- **PRNG and quality tests.** Construction sound, claims correctly limited (n1). Stream-id hashing with collision rejection is sound (n2).
- **Quantile formula.** Exactly type 7 for all N in real arithmetic; the integer form removes the floor-flip risk. Bit-identity with NumPy is not guaranteed (different lerp form), so compare with a relative tolerance (m2).
- **Tie-break order.** A strict total order (n3).
- **Domain optimality.** EC confirmed optimal (n5); HC not (C3).

---

## 6. References audit

| Document | VERIFIED | UNVERIFIED | Fabrication suspected | Remarks |
|---|---|---|---|---|
| MS | 3 (Kahn 1962 CACM; RFC 8785; PySD docs) | 4 (Sterman 2000; Forrester 1961; IEEE 754 / ECMA-262; Hyndman & Fan 1996) + inline flags (§7.4 Math precision, §9 work-time estimate) | None. Bibliographic details match the auditor's knowledge. | The cross-engine `Math.sqrt` claim leans on an unverified source (m10). |
| ST | 3 (NumPy `quantile`; Vigna PRNG page; Ettinger gist) | 5 (Hyndman & Fan; Wilson 1927 JASA 22:209-212; Law; Saltelli 2008; Murmur3/FNV constants) + inline (rule of three, Excel PERCENTILE.INC, Morris, Saltelli N(P+2)) | None | The gist is informal documentation, correctly classified. The constants are normative by definition and fully pinned by the known-answer vectors (all MATCH). |
| OPT | 3 (Martello & Toth record only; Resing lecture notes; Harchol-Balter book page) | 2 (Law; Fu 2015) + inline (knapsack additivity, M/M/c conditions) | None | VERIFIED items support only bibliographic existence, as the doc honestly states. The non-additivity argument rests on the doc's own counterexample (MATCH), not on a source. |
| EC | 2 (Wikipedia "Little's law", "Diminishing returns") | 3 (Little 1961; Sterman; Hopp & Spearman) | None | Encyclopedia sources used only for concepts; no numbers taken. Little's law used heuristically (n4). |
| HC | 2 (Laskowski et al. 2009 PLoS ONE; Wiler et al. 2011 Acad Emerg Med) | 2 (general queueing facts) | None | Used as background only; no number depends on them. |

---

## 7. Binding recommendations for the implementation prompt

1. Evaluate states and derived variables in deterministic Kahn order (min id, code-unit compare). `ref(x)` = value at the current tick (for a state, its end-of-tick value); `prev(s)` = state value at t−1, `initial` at t = 1; `prev` on non-states -> `E_PREV_NOT_STATE`.
2. `if` is lazy. Comparisons are exact and return 1/0. Truth = value ≠ 0. Division by ±0 -> `E_DIV_ZERO`; non-finite -> `E_NON_FINITE`.
3. Use the MS §11 schema spelling only (`expr`, `{op:"lit",value}`, `{op:"ref",id}`, `{op:"prev",id}`, `ge`/`le`, `distribution.kind`, `start`, `timeStep {value, unit}`, `source {kind, note}`, `constraints[]`, `schemaVersion "1.0"`, snake_case ids). No aliases. Convert the EC and HC fixtures before committing them.
4. Deterministic runs use `nominalValue`: triangular -> mode, uniform -> midpoint, fixed -> value.
5. P0 sampling is per run only (`resample` absent or `"run"`). Reject `min >= max`.
6. Implement the ST §1.3 PRNG verbatim and pin all §1.5 vectors. Always draw every random parameter per run, even if an intervention overrides it in some window.
7. An intervention overrides its target for ticks `start ≤ t ≤ min(H, start + duration − 1)`. Its `costCents` counts against the budget only, once; it never enters model variables.
8. Allow several interventions per target in a model. Reject a scenario or candidate that activates two overlapping same-target interventions (`E_INTERVENTION_CONFLICT` / `conflicting_override`, not simulated). P0 interventions are on/off; no levels.
9. Monte Carlo report: exclude failed runs, report `N_requested`, `N_valid`, `N_excluded` and per-code counts, warn when `N_excluded > 0`. Flag runs with `W_BOUND_VIOLATION`, do not exclude them.
10. Optimizer: reject a candidate if any run raises an `E_*` error or `W_BOUND_VIOLATION`. Other `W_*` never reject. Use the ST keys `(seed, r)` for every candidate. Recheck seed = `fmix32((seed ^ fnv1a32("recheck")) >>> 0)`.
11. Quantiles: ST §6 integer-percent type 7 everywhere (report and optimizer). Wilson: set lower = 0 when k = 0 and upper = 1 when k = n before clamping.
12. Thresholds carry a required `op` (`gt|ge|lt|le`). Objectives, metric bounds and thresholds compare raw doubles. Only `costCents` and the budget are integers. Round half-away-from-zero for display only.
13. One error registry (MS §5.2) with the additions in M9. Caps: 4096 candidates, work = `N_eval × R × H × totalAstNodes ≤ 5e7` (calibrate, record in DECISIONS).
14. An optimizer call names one `objectiveId`; other objectives can be added as `metricBound` constraints. Parameter limits live in `variable.bounds`.
15. Tests: integer benchmarks use exact equality; float identities use `1e-9 · max(1, Σ|in|)`; float comparisons with references use a relative tolerance.
16. Fixture expectations: the MS A/B/C/D tables and the OPT BM-A..BM-D tables as printed (all recomputed). HC optimizer at budget 60,000: O1 -> {add_clinician_peak, open_extra_room_peak, room_turnover_protocol} (6.20, 54,000); O2 and O3 -> {add_clinician_peak, open_extra_room_peak} (42,000). EC: rewrite `receipts` with the `ge`/`lt` arrival test before any Monte Carlo test.

---

## 8. What was not checked

- MC tables of EC (seed 12345, LCG) and HC (seed 42, mulberry32, 2,000 draws): private generators and rounding outside the model; not reproducible from the spec.
- ST §1.2 mulberry32 measurements (abandoned design) and ST §4.3 p95 seed variability over 300 seeds (time box).
- OPT §6.3 Park-Miller CRN script numbers (the analytic claim, difference ≡ 2, is trivially correct).
- SHA-256 / RFC 8785 fingerprint vector (none is printed in MS to check).
- Cross-browser bit-identity of `Math.sqrt` and of whole runs (needs a browser test).
- Performance claims (`MAX_WORK`, "1-3 s in a worker"): not measured.
- References were not re-opened (by instruction); the audit relies on the documents' own VERIFIED/UNVERIFIED labels plus the auditor's knowledge of the bibliographic details.
- Fast-check property catalogues were reviewed for plausibility only, not executed.
