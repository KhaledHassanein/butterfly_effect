# Spec reconciliation audit (S1)

- **Date:** 2026-12-04
- **Auditor:** independent mathematical auditor (AI-simulated role). I wrote none of the audited files.
- **Scope:** document conformance audit only. No code exists yet. No numbers were recomputed except
  where printed values were compared with `VERIFICATION_BENCHMARKS.md`. The one spot recomputation
  was S8 (Wilson, 12 of 100), which gave 0.06999406437 and 0.19812099427, matching R9.6.
- **Contract:** `docs/research/SCIENTIFIC_FOUNDATION.md` section 3 (resolutions 1-32, clarifications
  S1-a to S1-h); `VERIFICATION_BENCHMARKS.md`; the cited sections of MS, ST and OPT.
- **Audited:** `.kiro/specs/computational-core/{requirements,design,tasks}.md`,
  `.kiro/steering/{core-engine,scientific-integrity,agent-ownership}.md`,
  `docs/research/KIRO_K2_PROMPT.md`.

## Overall verdict: PASS WITH REQUIRED FIXES

The mathematics in the reconciled spec matches the contract. An engineer working from it would
build the right engine. There are no CRITICAL findings. Four MAJOR findings are places where two
spec files tell the engineer different things. In each case the fix is a wording change, and none
of them blocks K2 tasks 1-7 except M2 and M3, which touch tasks 1 and 7. M1 and M4 matter from
task 10 on. Fix all four before Kiro starts K2.

## Findings

### CRITICAL

None.

### MAJOR

**M1. The Monte Carlo run count contradicts S1-e, and the optimiser run count is missing.**
- `design.md` line 192: `runs: number; // integer 1..1000, else E_INVALID_RUNS (UI minimum 100)`.
- `design.md` line 502: `| Monte Carlo runs | 1..1000 (UI minimum 100) | MS §9 |`.
- `tasks.md` 10.1 (lines 145-146): `runs 1..1000 (E_INVALID_RUNS)`.
- `tasks.md` 10.2 (line 149): `deterministic model, seed 42, 10 runs → identical metric values`. This
  calls the public study with N = 10, which S1-e and R9.1 reject.
- The contract (S1-e) says the public Monte Carlo entry point accepts N from 100 to 1000, and the
  optimiser under uncertainty uses the same range. `requirements.md` R9.1 agrees with S1-e. But
  R10.9, `design.md` line 246 and task 11 never state the optimiser range. R-Open-question 9 still
  calls it "proposed".
- **Fix:**
  - design line 192 becomes `// integer 100..1000, else E_INVALID_RUNS (S1-e)`.
  - design line 502 becomes `| Monte Carlo runs | 100..1000 (study and optimiser uncertainty mode); N = 10 worked examples are tested through stats functions directly | S1-e |`.
  - task 10.1: `runs 100..1000 (E_INVALID_RUNS)`.
  - task 10.2: `10 runs` becomes `100 runs`. Add: "ST 4.4 / 5.2 N = 10 examples are tested by calling `stats.ts` directly (S1-e)".
  - R10.9: add "Under uncertainty, R is an integer in [100, 1000], else `E_INVALID_RUNS` (S1-e)".
  - design line 246: `uncertainty?: { seed: number; runs: number }; // runs 100..1000 (S1-e)`.
  - task 11.2: add a test that 99 runs is rejected.

**M2. The design adds error codes that the requirements' registry does not list.**
- `design.md` §6 line 412 adds `E_UNKNOWN_INTERVENTION`, and line 415 adds `E_UNKNOWN_OBJECTIVE` and
  `E_INVALID_BUDGET`. Tasks 5.1 (line 84) and 11.1 (lines 164-165) use them.
- `requirements.md` R11.1 lists the registry as a closed set without these three codes. R11.3 says
  "No other spelling ... may exist".
- The design's `ERROR_CODES` phase type (line 317) is `"load" | "run" | "study"`. R11.2 instead
  requires `E_INTERVENTION_CONFLICT` to carry phase `"scenario"`, while design §6 calls that group
  "Selection".
- `scientific-integrity.md` line 73 names a `MonteCarloError` type. The design has no such type; it
  uses `Result` with `E_NO_VALID_RUNS`.
- **Fix:**
  - Append to R11.1: ", `E_UNKNOWN_INTERVENTION` (selection names an id not in the model), `E_UNKNOWN_OBJECTIVE` and `E_INVALID_BUDGET` (optimiser configuration); design §6 is the full registry (S1-c)".
  - design line 317: phase type `"load" | "scenario" | "run" | "study"`. Rename the §6 group "Selection" to "Scenario (selection)".
  - scientific-integrity line 73: "Return the error `E_NO_VALID_RUNS` (design §3.5, §6), not a result object ...".

**M3. Three files give conflicting rules for how the fingerprint digest is computed.**
- `requirements.md` R5.5: "compute the same fingerprint in the browser (`crypto.subtle.digest`) and
  in tests (`node:crypto`)".
- R12.2: "the only async boundary is the SHA-256 digest".
- `design.md` §8 and task 7.1 specify a synchronous pure-TypeScript SHA-256 with no `crypto` import.
  R8.8 and `core-engine.md` line 111 forbid `crypto` in `src/core`.
- An engineer cannot satisfy R5.5 and R8.8 together. The design's choice is allowed by
  resolution 10, which does not mandate an implementation.
- **Fix:**
  - R5.5 becomes: "THE SYSTEM SHALL compute the fingerprint with a synchronous pure-TypeScript SHA-256 (design §8), verified against the FIPS 180-4 examples and against `node:crypto` in tests, and the first implementation SHALL publish a fixed fingerprint test vector for the benchmark A JSON computed independently with `node:crypto`. (F-3.1.10; MS AC7.4)"
  - R12.2: delete "; the only async boundary is the SHA-256 digest" and replace it with "; every core function is synchronous".

**M4. The run-accounting field names differ in three files.**
- R9.7 uses `N_requested`, `N_valid` and `N_excluded`.
- `design.md` §3.5 uses `requestedRuns`, `validRuns` and `failedRuns {total, byCode, firstFailures}`.
- `scientific-integrity.md` lines 80-84 use `runsAttempted`, `runsSucceeded`, `runsFailed` and
  `failureReasons`.
- R9.7 also requires "per-code counts with run indices", while the design keeps only
  `firstFailures` as a "capped list" with no cap stated.
- **Fix:**
  - scientific-integrity lines 80-84 use the design names: `requestedRuns`, `validRuns`, `failedRuns.total`, `failedRuns.byCode`.
  - R9.7: write "reported as `requestedRuns`, `validRuns`, `failedRuns.total` (= N_requested, N_valid, N_excluded)".
  - Either state the cap in design line 220 (for example "first 100 failures in run order") and change R9.7 to "per-code counts and the run indices of the first 100 failures", or drop the cap.

### MINOR (15)

| # | Where | Evidence | Required fix |
|---|---|---|---|
| m1 | R9.7 vs design §12 line 515 | R9.7 "SHALL attach a warning whenever `N_excluded > 0`"; design "P0 reports counts only and adds no warning code" | Resolution 22 needs counts only. Change R9.7 to "...and the UI SHALL show a notice whenever `failedRuns.total > 0` (no core warning code)" |
| m2 | R1.8 vs design line 115 vs scientific-integrity line 45 | R1.8 accepts `resample: "run"`; design says there is "no `resample` field in P0"; MS §11 has no such field | Following resolution 1, R1.8 becomes "IF a distribution carries a `resample` field THEN `E_SCHEMA` (not in MS §11; per-tick resampling is P1)". Make the steering line match |
| m3 | requirements Open questions 8-10 (lines 621-628) | Still say "proposed here and needs ... confirmation" | Replace with "Resolved by S1-a/S1-c (`E_NO_VALID_RUNS`)", "Resolved by S1-e" and "Resolved by S1-e (stats functions tested directly)" |
| m4 | R10 (missing), tasks 11 | S1-g lets an optimiser call name the subset to search. Only `design.md` line 245 (`candidateIds`) has it | Add R10.17: "THE SYSTEM SHALL accept an optional subset of the model's intervention ids to search (default all); the 4096 cap applies to that subset; unknown ids give `E_UNKNOWN_INTERVENTION`. (S1-g)". Add a test to task 11.2 |
| m5 | design §11 line 501; R12.6; task 10.1 | The Monte Carlo work cap `scenarios × runs × horizon × AST nodes ≤ 5×10^7` appears only in the design. MS §9 says `runs × H × nodes` per batch. Task 10.1 says only "work cap" | Add to R9.1: "IF scenarios × N × H × totalAstNodes > 5e7 THEN `E_LIMIT_EXCEEDED {limit: "monteCarloWork"}` (MS §9, unmeasured)". Name the limit in design and task 10.1. Note that the design multiplies by the number of scenarios, which is stricter than MS §9 |
| m6 | design line 287 | `runnerUp?: { index; meanDifference; standardError }` has no sd, no 95% interval and no "not distinguishable" outcome, all required by R10.12 and OPT 6.4 | Add `sdDifference`, `interval95: {lower, upper}` and `distinguishable: boolean`. The UI supplies the wording |
| m7 | design line 317 vs R11.2 | Phase type has no selection phase (see M2) | Covered by the M2 fix |
| m8 | task 10.2 vs R8.9 | "mean within 3 SE of 10" vs "within 4 standard errors" | Use 4 SE in both |
| m9 | scientific-integrity lines 117-118, 133-134 | Work cap written as "candidates x runs ..." without S1-b. The "for this seed and run count" statement is mandatory even in deterministic mode | Write "candidates that reach simulation (after budget and conflict checks) × runs × ...". Add "(the seed clause only under uncertainty)" |
| m10 | task 8.2 | Says "every remaining `u` vector" but not the count (34) or the "capacity" stream draws | Write "all 34 known-answer vectors of ST §1.5, including the `u` values and the "capacity" stream draws" |
| m11 | KIRO_K2_PROMPT.md line 51, lines 23-24 | "Fingerprint: SHA-256 of RFC 8785 canonical JSON, independent of key order" leaves out the `sha256:` prefix and the id sort (S1-h). Error codes point to MS 5.2 only | Line 51 becomes "Fingerprint: "sha256:" + hex SHA-256 of RFC 8785 canonical JSON of the model with variables and interventions sorted by id, labels included; pure TypeScript, no crypto import (design §8)". Line 23 becomes "error codes in design.md §6 (extends MS 5.2)" |
| m12 | tasks 1, 4 vs 7 | `ValidatedModel.fingerprint` (task 1) and `SimulationResult.modelFingerprint` (task 4) need the fingerprint, which only exists in task 7 | Either move task 7 to 1.5, or state in tasks 1.3 and 4.1 that the fingerprint field is filled from task 7 and asserted only from task 7 |
| m13 | design line 203 vs R9.3 | Design returns `sd`/`se` as `null` when validRuns < 2; requirements are silent | Add to R9.3: "sd and se are null when fewer than 2 valid runs (two-pass sample variance undefined)". This is consistent with the n − 1 denominator |
| m14 | design §8 line 436 | "hashed as authored: defaults are not filled in" goes beyond the contract. Two models with the same meaning (explicit `start: 1` vs omitted) get different fingerprints | Acceptable, and consistent with MS 7.3 "the model". Record it as an ADR in `docs/DECISIONS.md` and add one fingerprint test asserting it |
| m15 | R3.7 | "order states and derived variables together", yet the A1 order quoted includes the parameters `capacity` and `demand`. Design line 125 says "all variables" | R3.7 becomes "order all variables (parameters have no incoming current edges) ..." |

## Resolution coverage matrix

R = requirements.md, D = design.md, T = tasks.md.

| Res | R | D | T | Verdict |
|---|---|---|---|---|
| 1 Schema spelling, clamp(lo,x,hi), `expr` | R1.1-1.2, R2.3 | §3.1 | 1.2 | CONFORMS |
| 2 Ticks 1..H, ref, prev state-only, initial at t=1 | R3.1-3.5 | §5 Tick loop | 4.1 | CONFORMS |
| 3 Delays as state chains; lagged prev P1 | R1.12 | §3.1 | 1.3 | CONFORMS |
| 4 `time` in P0 | R2.1, R3.6 | §3.1 | 2.2 | CONFORMS |
| 5 Kahn, smallest id, cycle named | R3.7-3.9 | §5 | 3.1-3.2 | CONFORMS (m15 wording) |
| 6 Lazy if, exact comparisons | R2.4-2.5 | §5 Evaluator | 2.1 | CONFORMS |
| 7 E_DIV_ZERO, E_NON_FINITE, no silent clamp, W_BOUND_VIOLATION | R2.6-2.7, R3.11, R1.10, R4.4 | §5 | 2.1, 4.1 | CONFORMS |
| 8 timeStep is a label | R3.10 | §3.1 | 4.3 | CONFORMS |
| 9 One registry | R11 | §6 | 1.1 | WEAKER: the R11.1 and design §6 lists differ (M2) |
| 10 SHA-256 RFC 8785 fingerprint | R5.3-5.5 | §8 | 7 | CONFORMS to the contract. Internal conflict on implementation (M3) |
| 11 Parameter override window, defaults | R4.1-4.2 | §5 | 5.1 | CONFORMS |
| 12 costCents integer, budget only | R4.5-4.6 | §3.6 | 1.3, 5.1 | CONFORMS |
| 13 Selection conflict, model valid | R1.14, R4.7 | §5, §6 | 1.3, 5.1 | CONFORMS |
| 14 On/off, levels P1 | R4.8 | (§3.6) | n/a | CONFORMS |
| 15 fmix32-chain-v1, vectors, rngVersion, no Math.random | R8.1-8.2, R8.8, R8.10 | §2, §5 | 8 | CONFORMS (m10) |
| 16 Once per run | R8.5, R1.8 | §3.1 | 10.1 | CONFORMS (m2 on the `resample` field) |
| 17 min ≥ max rejected; triangular min ≤ mode ≤ max | R1.7 | §5 | 1.3 | CONFORMS |
| 18 Nominal values | R5.1 | §3.3, §5 | 4.1, 9.1 | CONFORMS |
| 19 Always draw even when overridden | R8.6 | §5 | 10.1 | CONFORMS |
| 20 CRN by keys | R7.1, R8.3, R10.9 | §5 | 10.1, 11.1 | CONFORMS |
| 21 Type 7, integer percents, everywhere | R9.4 | §3.5, §5 | 9.1 | CONFORMS |
| 22 Failed runs excluded and counted; bound-only kept | R9.7, R9.9 | §3.5 | 10.1-10.2 | CONFORMS (M4 names, m1 warning) |
| 23 Breach k/N_valid, operator, study config, Wilson edges | R9.5-9.6 | §3.3, §3.5 | 9, 10 | CONFORMS |
| 24 Wording | R9.11 | §1, §7 | (steering) | CONFORMS |
| 25 One objective, sorted enumeration, empty set candidate 0 | R10.1-10.2 | §3.6, §5 | 11.1 | CONFORMS |
| 26 Rejection rules; other warnings never reject | R10.6-10.8 | §5 | 11.2 | CONFORMS |
| 27 Mean over valid runs; one failure rejects | R10.9 | §5 | 11.1 | CONFORMS |
| 28 Tie-break | R10.10 | §5 | 11.1 | CONFORMS |
| 29 Caps 4096 and 5e7, refuse, unmeasured | R10.3-10.5 | §3.6, §11 | 11.1-11.2 | CONFORMS |
| 30 Pareto frontier; paired difference and SE | R10.11-10.12 | §3.6, §5 | 11.1 | CONFORMS (m6 design fields) |
| 31 Only cents are integers; display rounding | R12.4 | (steering) | n/a | CONFORMS |
| 32 Tolerances | R12.5 | §9 | conventions | CONFORMS |
| S1-a E_NO_VALID_RUNS | R9.8 | §3.5 | 10.2 | CONFORMS (m3 stale open question) |
| S1-b Work cap counts post-pre-check candidates; 4096 overrides 1024 | R10.4, R10.3 | §3.6, §11 | 11.1 | CONFORMS (steering weaker, m9) |
| S1-c Statistics and optimiser code names | R11.1, R11.3 | §6 | 8.1, 10, 11 | CONFORMS for the named codes; registry mismatch (M2) |
| S1-d min = max examples become rejections | R1.7, R8.7, S11 row | §5 | 9.2 | CONFORMS |
| S1-e N 100..1000; small-N via stats functions; optimiser same N; deterministic one run | R9.1 (study), R10.9 (deterministic only) | §3.5 line 192, §11 line 502 | 10.1, 10.2 | **CONTRADICTS** in D and T (M1); **MISSING** for optimiser N in R, D and T |
| S1-f Mean only | R10.9 | §3.6 | 11.1 | CONFORMS |
| S1-g Subset to search; 32 declared, 12 enumerated | R1.11 (32), R10.3 (12) | §3.6 `candidateIds` | n/a | **WEAKER** in R (no subset clause), MISSING in T (m4) |
| S1-h Sort before hashing; snake-case fixture ids | R5.3, R1.4 | §8 | 7.1 | CONFORMS (K2 prompt omits it, m11) |

## Director's mandatory list

| Item | Present and unambiguous? | Where |
|---|---|---|
| fmix32-chain-v1 and all 34 known-answer vectors | Yes | R8.1-8.2; T8.2 (count missing, m10) |
| Keyed, order-independent CRN | Yes | R8.3, R7.1; D §5 |
| Normative op-based AST schema | Yes | R1.1-1.2, R2.1; D §3.1 |
| Mandatory lazy `if` | Yes | R2.5 (with test) |
| `clamp(lo, x, hi)` | Yes | R2.3; T2.2 |
| Ticks t = 1..H | Yes | R3.1 |
| `prev` on states only | Yes | R3.5 (`E_PREV_NOT_STATE`) |
| One stable shared error registry | Ambiguous until M2 is fixed | R11 vs D §6 |
| Parameter-only interventions | Yes | R4.1 |
| Overlapping selections rejected, not declarations | Yes | R1.14, R4.7 |
| Empty set is candidate 0 | Yes | R10.2 |
| Maximum 4096 candidates | Yes | R10.3; D §11 |
| Explicit refusal, never greedy | Yes | R10.3-10.5 |
| Tie-break objective, cost, count, id | Yes | R10.10 |
| SHA-256 RFC 8785 fingerprint | Yes on the definition; implementation conflict (M3) | R5.3 |
| Cost/objective Pareto frontier | Yes | R10.11 |
| Type 7 quantiles | Yes | R9.4 |
| Wilson boundary handling | Yes | R9.6 |
| Explicit zero-valid-runs failure | Yes | R9.8; D §3.5 |
| Failed-run reporting | Yes (field names, M4) | R9.7 |
| 49-variable ecommerce flagship, later schema conversion | Yes | requirements "Flagship scenario" |
| No domain mathematics in `src/core` | Yes | R12.1; D §10; hygiene test |

## Benchmark coverage

All 30 ids appear in the requirements traceability table and in at least one task. Every printed
value equals `VERIFICATION_BENCHMARKS.md`.

| Id | R table | Task | Values vs VB |
|---|---|---|---|
| A1 | R3.14 | 4 | equal (4,8,12; 6,6,6; 10,14,18) |
| A2 | R3.14, R4.9 | 4 | equal |
| A3 | R4.9 | 5 | equal (4,4,8) |
| A4 | R3.15 | 4 | equal (30 = 18 + 12) |
| A5 | R3.15 | 4 | equal (24) |
| A6 | R3.14 | 4 | equal (8,4,0) |
| B | R3.14 | 4, 6 | equal |
| C | R3.14 | 4 | equal (2,6,14,30) |
| CB | R3.14, R2.5 | 4 | equal; R adds failed 2,6,2,6 / open 0,0,1,0, which matches MS §6.3 |
| D | R3.14 | 4 | equal (6,8,9,9.5) |
| CY | R3.8 | 3 | equal |
| S1-S6 | R8.2 | 8 | all digits equal |
| S7 | R9.4 | 9 | equal (1.035, 5.1, 9.125) |
| S8 | R9.6 | 9 | equal; extra digits verified |
| S9 | R9.6 | 9 | equal |
| S10 | R13.2 | 12 | equal |
| S11 | R8.7 | 9 | by reference to ST §3.4; min = max now a rejection (S1-d) |
| BM-A | R10.6, R10.10, R10.11, R10.16 | 11 | equal (optimum, cost 50,000, frontier, 33, 13 sims) |
| BM-B | R10.16 | 11 | equal (30, 80,000, 7 sims, 40,000 case) |
| BM-C | R10.10, R10.16 | 11 | equal (`{alpha_extra}`, 6 sims) |
| BM-D | R10.7, R10.16 | 11 | equal (`{faster_instance, shed_load}`, 10 sims) |
| VB §5 properties 1-10 | P1-P10 | 4, 5, 9, 10, 11, 13 | all present |

No benchmark id is missing.

## Leftovers of Kiro's superseded content (grep over `.kiro/`)

| File:line | Hit | Status |
|---|---|---|
| core-engine.md:21-22 | Mulberry32, `S + i`, 10,000 cap, greedy, FNV-1a fingerprint, `@prev`, t = 0 | Legitimate (a "ignore it" list) |
| core-engine.md:71-72 | `type: "binary"`, Mulberry32 | Legitimate (prohibitions) |
| core-engine.md:150, scientific-integrity.md:107 | "confidence interval" | Legitimate (banned wording) |
| scientific-integrity.md:24, 38 | Mulberry32, xorshift, `S + i` | Legitimate (prohibitions) |
| scientific-integrity.md:136, requirements.md:382, tasks.md:162 | greedy | Legitimate (prohibitions) |
| tasks.md:13-14 | Mulberry32, 10,000 cap, greedy, non-empty subsets | Legitimate (provenance of removed items) |
| requirements.md:75, 578-580 | `{id}@prev`, Pumpkin & Co. | Legitimate (alias rejection list; marked superseded) |
| requirements.md:359 | "confidence interval" | Legitimate (prohibition) |
| design.md:168, requirements.md:42, 146 | t = 0 | Legitimate (state initial values only) |
| design.md:499 | 1024 | Legitimate (superseded by F29) |
| design.md:498, requirements.md:96 | 10,000 | Legitimate (total AST node limit, not a candidate cap) |
| design.md:192, 502; tasks.md:145 | runs 1..1000 | **Live contradiction** (M1) |
| fnv1a32 hits (several) | FNV | Legitimate (stream-id hash of ST §1, not a fingerprint) |
| `clamp(x, min, max)`, intervention on state | none found | n/a (R4.1 rejects state targets) |

## Not checked

- No code exists, so nothing was executed. Property catalogues and benchmarks were not re-run.
  Values were compared as printed, apart from the S8 spot recomputation.
- Whether every acceptance criterion in MS §10, ST §10 and OPT §9 that the spec cites by number says
  what the spec claims. I sampled MS §6.3, §7.3 and §9 only.
- Whether ST §1.5 contains exactly 34 vectors. I took the count from VB and the earlier audit.
- Whether the A1 order `[capacity, demand, load, served, backlog]` matches MS AC2.1. I hand-checked
  it against Kahn with smallest-id tie-break and it is consistent.
- `docs/KIRO_USAGE.md` authorisation records, `CLAUDE.md`, and anything outside the listed files.
- Git history. Only the working tree on `claude/s1-spec-reconciliation` was read.

## Re-check after fixes (4 Dec 2026)

I re-read the relevant lines of the six edited files as they are now, and grepped for every finding's
key terms. This is a document check only; nothing was executed.

| Finding | Status | Evidence now |
|---|---|---|
| M1 run count | CLOSED | design lines 192, 246 and 503 say 100..1000 (S1-e); R9.1 and R10.9 say [100, 1000]; task 10.1 says 100..1000; task 10.2 uses 100 runs; task 11 adds tests that 99 runs is rejected and 100 accepted; open question 9 is marked resolved |
| M2 registry | CLOSED | R11.1 lists all three added codes and names design §6 as the authoritative registry; design line 318 phase type is `"load" \| "scenario" \| "run" \| "study"`; the §6 group is "Scenario (selection)"; scientific-integrity line 73 returns `E_NO_VALID_RUNS` |
| M3 fingerprint digest | CLOSED | R5.5 specifies a synchronous pure-TypeScript SHA-256 with `node:crypto` in tests only; R12.2 says "every core function is synchronous"; this agrees with R8.8, design §8 and core-engine line 111 |
| M4 field names | CLOSED | R9.7, design §3.5 and scientific-integrity lines 82-88 all use `requestedRuns` / `validRuns` / `failedRuns{total, byCode, firstFailures (first 100)}` / `flaggedRuns` |
| m1 warning on excluded runs | CLOSED | R9.7 and design §12 both say no core warning code; the UI shows a notice |
| m2 `resample` | CLOSED | R1.8, design line 115, task 1.3 and scientific-integrity line 46 all reject the field with `E_SCHEMA` |
| m3 stale open questions | CLOSED | requirements open questions 8-10 are marked "Resolved by S1-a/S1-c / S1-e" |
| m4 S1-g subset | CLOSED | R10.17, design line 245 and tasks 11.1-11.2 (with tests) |
| m5 Monte Carlo work cap | CLOSED | R9.1, design line 502 and task 10.1 all use `monteCarloWork` and note that the cap is stricter than MS §9 |
| m6 runner-up fields | CLOSED | design lines 287-288 add `sdDifference`, `interval95` and `distinguishable` |
| m7 phase | CLOSED | covered by M2 |
| m8 3 vs 4 SE | CLOSED | task 10.2 now says 4 SE |
| m9 steering work cap and seed clause | CLOSED | scientific-integrity line 139 adds the S1-b qualifier; line 127 makes the seed clause apply under uncertainty only |
| m10 34 vectors | CLOSED | task 8.2 names all 34 vectors, including the `u` values and the capacity stream |
| m11 K2 prompt | CLOSED | prompt lines 51-52 give the `sha256:` prefix, the sort by id, labels included and no crypto import; line 23 points error codes to design §6 |
| m12 fingerprint task order | CLOSED | tasks 1.3 and 4.1 say the fingerprint field is populated once task 7 lands and is not asserted before then |
| m13 sd/se for n < 2 | CLOSED | R9.3 (line 340) says null when fewer than 2 valid runs |
| m14 "hashed as authored" ADR | STILL OPEN (the lead owns it; the spec text is done) | task 7.2 now tests that explicit and omitted defaults give different fingerprints. Remaining fix: add an ADR to `docs/DECISIONS.md` recording that the fingerprint hashes the model as authored, without filling in defaults |
| m15 R3.7 ordering | CLOSED | R3.7 now says "order all variables (parameters have no incoming current edges)" |

**Check for new contradictions with foundation section 3.** None found. The edits only bring the
spec into line with resolutions 9, 10 and 22 and with S1-a, S1-b, S1-c, S1-e and S1-g.

One informational note, not a finding: rejecting any `resample` field means that worked examples in
`STATISTICAL_METHODS.md` which write `resample: "run"` (for example §5) must have that field removed
when they are turned into fixtures. This follows from resolution 1, which says the schema is exactly
MS §11, and MS §11 has no such field. It does not contradict the contract.

**Final verdict: PASS.** All four MAJOR and 14 of the 15 MINOR findings are closed in the spec text.
The only open item is the m14 ADR, which is a governance record outside the audited files and is
assigned to the lead.
