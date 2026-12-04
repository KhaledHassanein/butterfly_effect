# Engine handover status (core completion)

Status file for the computational core after Kiro reached its monthly usage limit on 4 Dec 2026.
Owner of this file: the Claude Code session completing the core on branch `claude/core-completion`.
It complements `docs/BUILD_STATUS.md`, which this session does not edit (other sessions own it
today). Authorship is recorded in `docs/KIRO_USAGE.md`.

All roles named here are AI-simulated. Every number below comes from a **synthetic fixture** (it
shows the code computes what the equations say), never from real use.

## Branches

| Branch | Content | Merge |
|---|---|---|
| `kiro/k2a-recovery-snapshot` (`bf24b08`) | Kiro's uncommitted work exactly as found, unreviewed | Never merged on its own; kept as the record |
| `claude/core-completion` | Recovery plus the three checkpoints below | By the director only, after review |

## What existed before the takeover (Kiro's work)

- Published: commit `8a2dc24`, deterministic engine tasks 1 to 7 (117 tests at that commit).
- Uncommitted in the working tree, preserved unchanged in `bf24b08`:
  - `src/core/simulate.ts` (modified): parameter override validation, a variable lookup map, a
    bound-violation diagnostic on every violating tick, `totalBoundViolations`, and an explicit
    error instead of a silent zero for an unevaluated variable.
  - `src/core/selection.ts` (new): `selectionCost`, `metricAbsoluteDiff`, `metricRelativePct`,
    `interpretChange`, `compareMetric`.
  - `tests/core/selection.test.ts` (new): 23 tests.
  - `npm run check` on that tree: 140 tests passed. It had not been reviewed against the spec.
- Not present, although `tasks.md` task 5.1 was ticked: `src/core/interventions.ts`,
  `checkSelection`, `computeMetric`; and the test files `metrics.test.ts`, `compare.test.ts`,
  `canonical-json.test.ts`, `fingerprint.test.ts` named in tasks 4.3, 5.2 and 7.2.
- Nine untracked images in `assets/visuals/` were in the working tree. They are not engine work;
  this session left them untouched and uncommitted.

## Checkpoint 1: recovered work and deterministic corrections

Evidence: `npm run check` green on the checkpoint 1 tree alone: 13 test files, 218 tests (140 before). The frontend's example
model (`pumpkin-co.model.json` from `claude/c1-parallel-studio`) was loaded once through the
corrected engine in a temporary test: same fingerprint (`sha256:efb1b603…2774`), 142 nodes, same
single warning, and bit-identical objectives (626,964; 686,589.6000000002). That probe was deleted
and is not part of the suite, because the example belongs to the frontend branch.

| Audit item | Fix | Test |
|---|---|---|
| D1, D-02, F4 deep nesting throws | `input-scan.ts`: iterative scan before any recursive step; `E_LIMIT_EXCEEDED` (`astDepth` or `inputNesting`); parser stack overflow caught | `hardening.test.ts` D1 (up to 50,000 levels, self-referencing object) |
| D2 lone surrogates | Rejected in the scan with `E_SCHEMA` `reason: loneSurrogate`; end-of-string case fixed in `canonical-json.ts` | D2 |
| D3 parameter overrides | Kiro's validation kept and completed: unknown key, non-number, non-finite, out of bounds, non-object | D3 |
| D4 unknown objective reference | `E_UNKNOWN_REF` at load for objectives and `metricBound`; duplicate objective ids; `E_INVALID_BUDGET` | D4 |
| D5 unknown keys | Every schema object is strict; `E_SCHEMA` `reason: unrecognized_keys` | D5 (includes `__proto__`) |
| D6 bound-violation count | One diagnostic per variable at its first violating tick, `count` = violating ticks (design §5, MS §5.2). Kiro's per-tick variant was not kept: it contradicts the design and would produce up to 200,000 records per run. `totalBoundViolations` kept | D6 |
| D7 specific codes | Value rules moved out of Zod into `semantic.ts`: `E_SCHEMA_VERSION`, `E_INVALID_ID`, `E_INVALID_COST`, `E_INTERVENTION_WINDOW`, `E_NON_FINITE_INPUT`, `E_LIMIT_EXCEEDED` (`literalMagnitude`, `horizon`) | D7, `schema.test.ts` (8 expectations changed from `E_SCHEMA` to the MS §5.2 code) |
| D8 prose in errors | `details.message` removed; `details.reason` is a key | D7/D8 |
| D9, F3 size in bytes | UTF-8 bytes counted before parsing | D9 |
| D10 public surface | `checkSelection`, `computeMetric`, `selectionCost`, comparison helpers exported; `CoreFailure`, `ok`, `err`, `topologicalOrder`, `extractEdges` no longer exported | `metrics.test.ts` |
| D11 malformed selections | Shared `checkSelection`: array of strings, length limit, duplicates count once | D11, `metrics.test.ts` |
| D13 paths | Semantic errors use ids (`/variables/load/expr/args/1`); structural errors use array positions | D7 |
| D-01 wrong cycle | `findCycle` walks predecessors as MS §2.2 says | D-01 |
| F2 id-keyed tables | Working tables have no prototype; lookups on caller data use `Object.hasOwn`/`Map` | F2 (`constructor`, `prototype`, …) |
| F6 free text | Length limits (200 single-line, 2,000 notes) and no control characters | F6 |
| Silent fallbacks | No value-defaulting fallback left in simulate, compare or metrics (three `??` remain in `simulate.ts`, none of which invents a model value: sort key, list initialiser); a metric that cannot be computed is NaN | `metrics.test.ts` |
| False-positive tests | 84 `if (!x.ok) return;` in Kiro's tests replaced by a throw; `toBeCloseTo` removed | whole suite |

### Changes the frontend should know about (public API)

- New exports: `checkSelection`, `computeMetric`, `selectionCost`, `compareObjective`,
  `compareMetric`, `metricAbsoluteDiff`, `metricRelativePct`, `interpretChange`, types `Selection`,
  `MetricSpec`, `MetricComparison`, `ChangeInterpretation`. Removed exports: `CoreFailure`, `ok`,
  `err`, `topologicalOrder`, `extractEdges` (the studio did not import them).
- `E_SCHEMA.details` is now `{ path, reason, expected?, keys? }`; there is no `message`.
- Unknown keys in a model file are now errors. A model that relied on an extra field must declare
  it in the schema first.
- `simulate` and `parseModel`/`validateModel` no longer throw for any input tested; the studio's
  `guardResult` wrapper is now a second line of defence only.
- `W_BOUND_VIOLATION.details` is `{ value, bound, count }` (first violating tick in `tick`).
- `SimulationResult` has two fields beyond design §3.4: `boundsViolated`, `totalBoundViolations`.

### Deliberately not changed

- D12 (output key order): `series` keeps declaration order. The studio uses the first key as its
  default variable, so sorting keys today would change what it shows. Values are unaffected.
- The 5×10^7 work cap is still an unmeasured assumption (F29).

## Checkpoint 2: random streams, statistics and Monte Carlo (tasks 8, 9, 10)

Written by Claude Code. `rng.ts`, `distributions.ts`, `stats.ts` and their tests were written by
a statistician-role subagent (Claude Sonnet) and reviewed by the lead session; `session.ts`,
`sampling.ts`, `montecarlo-config.ts`, `montecarlo.ts` and `montecarlo.test.ts` by the lead session
(Claude Fable 5.2). None of this is Kiro's work.

Evidence: `npm run check` on the checkpoint 2 tree: 17 test files, 319 tests.

| Item | Where | Evidence (synthetic fixtures) |
|---|---|---|
| `fmix32-chain-v1` streams, seed validation | `rng.ts` | S1 to S6 and the known-answer vectors of ST §1.5 as literals (the auditor counts 28 uint32 values and 15 `u` values; the task list calls them 34); 37 tests |
| Fixed, uniform, triangular (inverse CDF, one `u`) | `distributions.ts` | S11 worked examples incl. degenerate modes, MS AC1.5; 16 tests |
| Mean, two-pass sd, SE, type 7 quantiles, Wilson | `stats.ts` | S7 (1.035, 5.1, 9.125), S8 ([0.0700, 0.1981]), S9 for n = 1, 10, 100, 1000; 17 tests |
| Common random numbers | `sampling.ts` | ST §4.4 table (10 runs, seed 42) reproduced run by run through the sampler and `simulate` |
| Seeded Monte Carlo | `montecarlo.ts` | ST §4.4 at N = 1000, seed 42, through `runMonteCarlo`: p05 0, p50 0.2745, p95 8.3542, mean 2.1423, sd 2.9375; ST §5.2 paired difference −1.2154, SE 0.0426. All match to the printed digits |
| Chunking, progress, cancellation | `session.ts` | Chunk sizes 1, 7, 100, N give byte-identical JSON; cancel gives `E_CANCELLED {completedRuns}`; a restart reproduces the full result |
| Failed-run accounting | `montecarlo.ts` | Partly failing model: failures counted by code, first failures listed, statistics over valid runs only |
| Zero valid runs | `montecarlo.ts` | `E_NO_VALID_RUNS` with per-scenario counts by code; no statistics returned |
| Workload safeguard | `montecarlo-config.ts` | scenarios × runs × horizon × nodes above 5×10^7 refused before any run, every factor stated |

Notes for the frontend:
- `createMonteCarloStudy`, `runMonteCarlo`, `RNG_VERSION` and the types of design §3.5 are exported
  with the exact field names of `src/app/engine/contract.ts`. `scenarios` and `metrics` are optional
  in the engine's config type (defaults: baseline only; the model's objectives).
- The baseline is always scenario 0 with id `baseline`; a configured scenario may not use that id.
- `session.result()` before the last unit returns `E_CANCELLED` with `reason: "notFinished"`.
- A run whose metric overflows to a non-finite number counts as a failed run (`E_NON_FINITE`).
- Speed: measured once after checkpoint 2, see checkpoint 3.

## Checkpoint 3: optimiser, speed, final review (task 11)

Written by Claude Code. `enumerate.ts`, `rank.ts`, `optimize.ts`, `optimize-eval.ts`, their three
test files and fixtures `bm-a..d.json` were written by an operations-research-role subagent
(Claude Opus) and reviewed line by line by the lead session (Claude Fable 5.2), which also wrote
`optimize-montecarlo.test.ts`, the evaluator speed-up and the exports. None of this is Kiro's work.

Evidence: `npm run check` on the checkpoint 3 tree: 22 test files, 380 tests, build green.

| Item | Where | Evidence (synthetic fixtures) |
|---|---|---|
| Exhaustive enumeration, integer-cent costs, budget and conflict pre-pass | `enumerate.ts` | Kiro's budget case kept: costs 5, 10, 15, budget 12 gives 8 candidates, 3 simulated |
| Benchmarks BM-A to BM-D | `optimize.test.ts` | Every row, ranking and frontier of OPT section 8 as literals; simulated counts 13, 7, 6, 10; BM-C deep-equal with declaration order reversed |
| Total order and tie-breaking | `rank.ts` | 0.1 + 0.2 ties with 0.3; strict-total-order property; `E_OBJECTIVE_SCALE` |
| Pareto frontier | `rank.ts` | Non-dominated, covers every feasible candidate, last point is the winner (property, 200 cases) |
| Equals brute force; budget monotonic | `optimize.test.ts` | fast-check properties VB 5.8, 5.9 (200 cases each) |
| Uncertainty mode | `optimize-eval.ts` | Same seed gives the same result; one failing run rejects; runner-up paired difference; "do nothing" and single interventions give bit-identical mean and percentiles to `runMonteCarlo` on the same seed |
| Workload safeguards | `enumerate.ts` | 13 interventions refused (8192 > 4096); work above 5x10^7 refused before any simulation, with every factor |
| Chunking and cancellation | `optimize.ts` | advance(1), advance(7) and `optimize` deep-equal; cancel gives `E_CANCELLED {completedCandidates}` |

Speed, measured once on the development laptop (i7-10750H, Node 26; synthetic fixtures stretched to
horizon 1000, 1000 runs): 6.4 to 10.5 s per 5x10^7 work units after the evaluator change in commit
`6af8f32` (9.3 s before, on a comparable probe). The specification guessed 1 to 3 s. The cap was
not changed.

Notes for the frontend:
- `createOptimization`, `optimize` and the types `OptimizationConfig`, `OptimizationResult`,
  `CandidateRecord`, `RejectionReason`, `ParetoPoint`, `CapDiagnostics`, `RunnerUp` are exported
  with the field names of design section 3.6.
- Session units are candidates (all 2^n, in index order); progress key `completedCandidates`.
- With no budget constraint and no `budgetCents`, `budgetCents` in the result is
  `Number.MAX_SAFE_INTEGER` (unlimited): show it as "no budget", not as a number.
- `runnerUp` exists only under uncertainty with at least two feasible candidates. `distinguishable`
  refers to Monte Carlo sampling error for this seed and run count only.

## Independent audit of the optimiser (`docs/ENGINE_OPTIMISER_AUDIT.md`)

Done by a separate auditor-role subagent (Claude Opus, AI-simulated role) that did not write the
code. It rebuilt BM-A to BM-D with its own brute force, without engine code: every row, ranking and
frontier matched. No critical finding.

| Finding | Severity | Outcome |
|---|---|---|
| OA-1 `distinguishable` could be true when cost, not score, decided the ranking, or on floating-point noise | major | **Fixed.** True only when the score keys differ and the whole interval is on the winner's side; regression test added |
| OA-2 maximising J and minimising -J can differ at exact half-resolution points | minor | Not changed: the code follows OPT section 3.1 literally. Director or spec decision |
| OA-3 runner-up re-simulation (2 x runs) is outside the work cap and progress | minor | Not changed; documented in design section 13 |
| OA-4 unlimited budget reported as `Number.MAX_SAFE_INTEGER` | minor | Not changed (the result type is shared with the frontend); the frontend must show "no budget" |
| OA-5 test gaps | minor | `non_finite_metric` and `distinguishable: false` now tested; a call-count spy and per-row brute-force reasons not added |
| OA-6 cancel returns no partial table (design section 4) although R10.15 asks for marked rows | note | Not changed; documents disagree, director decision |
| OA-7 to OA-12 | notes | Recorded in the audit file; no change |

## Independent audit of checkpoints 1 and 2 (`docs/ENGINE_COMPLETION_AUDIT.md`)

Same arrangement (separate Claude Opus auditor role, own interpreter, random-number generator and
statistics code). Verdict: pass with notes; no critical or major finding. Benchmarks A to D, the
ST section 1.5 vectors, quantiles, Wilson and the ST section 4.4 / 5.2 example at N = 10 and 1000
were recomputed independently and match; 8,000 random models give bit-identical results before
and after the `simulate.ts` rewrite; earlier defects D1 to D13, D-01 and F2 are closed.

| Finding | Outcome |
|---|---|
| A1 study could return ok with an infinite mean | **Fixed:** `E_NON_FINITE {reason: "statisticOverflow"}`; test added |
| A3 `simulate` ignored `selection: null`, a Map of parameter values, and accepted 1e300 | **Fixed:** all three are errors; tests added |
| A2 comparison of empty series reads "deterioration" | Not changed: the engine never produces an empty series (horizon is at least 1) |
| A4 `canonicalJson` / `computeFingerprint` can throw on hand-built input (never on parsed JSON) | Not changed; documented |
| A5 no reason when no run is valid in both scenarios; ST 5.4 "share of runs better" missing | Not done; director to say whether it is P0 |
| A6 number of metrics and thresholds is not capped | Not done |
| A7 design not updated | Done in design section 13 |
| A8 payload shapes differ between a few codes | Not changed (the frontend already reads them) |
| A9 label length counts UTF-16 units; U+202E and U+009B accepted | Not changed; the interface must render labels as plain text. Director decision |
| A10 some loose test tolerances | Not changed |

## Final checkpoint: director's rulings and targeted corrections (4 Dec 2026)

The director accepted checkpoints 1 to 3 and ruled: keep the 5x10^7 work cap provisionally
(subject to browser responsiveness and cancellation tests); allow optimisation with no budget;
reject dangerous directional and control characters; Kiro's credit figure stays "unverified" until
confirmed; sensitivity analysis is deferred until after the P0 release.

Evidence: `npm run check`: 24 test files, 404 tests, build green (synthetic fixtures).

| Correction | Behaviour now | Contract change for the frontend |
|---|---|---|
| Limits on metrics and thresholds | More than 32 metrics or 32 thresholds in one study: `E_LIMIT_EXCEEDED {limit: "metrics" or "thresholds", value, max}` | None unless the screen sends more than 32 |
| No jointly valid paired runs | The scenario metric carries `pairedDifferenceUnavailable: "noJointlyValidRuns"` instead of `pairedDifference` | **Additive field.** The paired table should show an "unavailable" row; today it would silently drop the scenario |
| Share of flagged runs | `flaggedRuns.share` = flagged / valid | Additive field |
| Runner-up workload | `caps.workUnits` counts two extra candidates under uncertainty when at least two reach simulation, so the cap covers the real work | None; a search very near the cap may now be refused |
| Cancelled optimisation (R10.15) | `E_CANCELLED` details also carry `candidates`: every row with its status so far, unevaluated rows marked `not_evaluated`, no winner, no ranking | Additive detail; may be ignored |
| Unsafe text | Model text containing U+202A to U+202E, U+2066 to U+2069 is refused (`E_SCHEMA`, `reason: "directionalControl"`); C1 controls U+0080 to U+009F, and U+2028 / U+2029 in single-line text, are refused (`reason: "controlCharacter"`). Arabic and other right-to-left text, U+200E, U+200F and U+061C are accepted | A model file that used such characters no longer loads |
| Property tests | `tests/core/properties/`: 11 fast-check properties (same input same output, declaration-order independence, intervention equal to base changes nothing, window causality, fingerprint invariance, queue conservation, Monte Carlo counts and quantile order, unrelated parameter) | None |

Final regression review (read only, separate auditor role): no critical or major finding. Its five
minor points were handled: scenario and threshold ids now get the same text safety rules as labels;
tests added for joiners, emoji and multi-line separators staying accepted, for the single-candidate
work figure and for the 1024-scenario limit; one test header corrected.

Authorship: corrections by the lead session (Claude Fable 5.2); property tests by a QA-role
subagent (Claude Sonnet); API contract review by an architect-role subagent (Claude Opus, read
only); final regression review by an auditor-role subagent (Claude Opus, read only). All roles are
AI-simulated.

## Security checkpoint: workload safeguards (4 Dec 2026, after the release team's review)

The release assurance review of `43f819a` reported two release-blocking gaps (its findings N9 and
N10) and the director authorised targeted corrections before pull request 5 is merged.

Evidence: `npm run check`: 25 test files, 418 tests, build green (synthetic fixtures; Node 26 on
the development laptop, not a browser).

| Gap | Behaviour now | Contract change for the frontend |
|---|---|---|
| Objectives and constraints were unbounded; a study with default metrics tracked every objective | At most 32 objectives and 32 constraints per model, refused at load: `E_LIMIT_EXCEEDED {limit: "objectives" or "constraints", value, max}`. `planStudy` also refuses a defaulted metric list above 32 | A model file with more than 32 of either no longer loads. The shop example has 2 and 1 |
| The work estimate multiplied by expression nodes only, so a parameter-only model scored zero and escaped the cap (a 19.7 s uninterrupted run was accepted) | Both estimates multiply by **work per tick = max(expression nodes, variables, 8)** (`src/core/workload.ts`, `LIMITS.WORK_PER_TICK_MIN`) | Refusal details keep `astNodes` / `totalAstNodes` and add `variables` and `workPerTick`. `caps.workUnits` is unchanged for every model with at least as many nodes as variables and at least 8 nodes (the shop: 142 nodes, 49 variables) |
| Found by the timing review of this change: each simulated run has a cost and a memory reservation the per-tick estimate cannot see (1,025 scenarios x 1,000 runs of a two-variable model stayed under the cap, ran 16 to 26 s and reserved about 0.5 GB) | At most **200,000 simulated runs** per study or search (`LIMITS.SIMULATED_RUNS`): (scenarios + baseline) x runs, or (simulated candidates + runner-up comparison) x runs. Refused before any run: `E_LIMIT_EXCEEDED {limit: "simulatedRuns", value, max, scenarios or simulatedCandidates, runs}` | **New refusal the screens can meet:** more than 200 scenarios at 1,000 runs; a search under uncertainty that simulates more than 2,000 candidates at 100 runs (a full 12-intervention search). The shop search (78 candidates) and the deterministic 4,096-candidate search are unaffected |

Why this unit (measured, lead session, Monte Carlo on synthetic models): about 90 to 100 ns per
variable per tick whatever its kind (200 parameters, no expression: 17.7 microseconds per tick; 1
parameter and 199 one-node variables: 19.9); the shop example 12.5 to 17.8 microseconds per tick.
With max(nodes, variables) the cost was 85 to 126 ns per unit across those shapes. Tracked
metrics and thresholds made no measurable difference on an ordinary model (2 against 64 tracked:
250 ms against 249 ms), so they stay capped in number and outside the formula. The minimum of 8
was added after the independent audit: a one-parameter model with 32 objectives, 32 thresholds
and 50 scenarios, exactly at the cap under max(nodes, variables), ran 21.4 s (a fixed cost per
tick plus per-run aggregation, which only matter for a tiny model). With the minimum that study
is refused, and the largest version still allowed ran 2.0 s.

Checks after the change: the release lead's 30 black-box checks on the shop example all pass with
unchanged figures; both reported reproductions are now refused in under a millisecond; the
auditor compared the complete JSON output of `simulate`, the fingerprint, `runMonteCarlo` and
`optimize` (nominal and under uncertainty) between `43f819a` and the changed tree on the shop
example and BM-A to BM-D: byte-identical (169,946 bytes each), before the minimum was added; the
minimum changed no existing test expectation.

Independent audit (auditor role, Claude Opus, AI-simulated, did not write the code): pass with
notes, no scientific regression.

| Finding | Outcome |
|---|---|
| W1 estimate still 2 to 4 times too low for tiny models with many tracked quantities (21.4 s at the cap) | **Fixed:** minimum work per tick of 8, then the simulated-run limit; regression tests added |
| W2 the foundation and the Kiro specification still state the old formula | Design section 13 and the foundation's item 29 now record the as-built formula. `requirements.md` (R10, limits list) is **not** changed: director's decision |
| W3 optional arguments of `checkWorkCap` could report a wrong factor | **Fixed:** both are required |
| W4 stale comment in `limits.ts` | **Fixed** |
| W5 the 32-constraint test only loaded the model; a wall-clock assertion could be flaky | **Fixed:** the optimiser now runs with 32 metric bounds; the timing assertion is removed |
| W6 a model with several faults may now report the objectives limit first | No change; noted |

Authorship: design, measurements and the corrections after audit by the lead session (Claude
Fable 5.2); implementation and tests by a TypeScript-engineer-role subagent (Claude Sonnet);
audit by an auditor-role subagent (Claude Opus). A separate timing review by a
performance-engineer-role subagent (Claude Sonnet) is recorded below. None of this
is Kiro's work.

Timing review (performance-engineer role, Claude Sonnet, AI-simulated; ran the engine on about
25 model shapes, one laptop, Node, best of two, noise about 25%): cost per work unit for models
of 8 or more units per tick was 17 to 107 ns (the shop example 77 to 123 ns, 3.8 to 6.1 s at the
cap); no operator, bound check, `prev` chain or intervention-window scan cost more per unit than
the shop mix; overlapping windows on one parameter are refused at load. Its verdict on
max(nodes, variables) was "yes, with a residual factor" from the per-run cost above, which led to
the simulated-run limit. Measured by the lead after that limit: the largest tiny-model studies
still accepted (200 scenarios x 1,000 runs x horizon 31, and 1,025 x 195 x 31, each with 64
tracked quantities) ran 5.2 s and 4.5 s and reserved about 100 MB. That is the same order as the
shop example at the cap. The timing reviewer did not re-run after the simulated-run limit was
added; the auditor's byte-identical comparison was made before the minimum and that limit were
added (neither can change a computed value: both only refuse).

### Final public API (`src/core/index.ts`)

- Model: `parseModel`, `validateModel`, `computeFingerprint`, `canonicalJson`, `deriveGraph`, `LIMITS`, `ERROR_CODES`.
- Scenarios: `checkSelection`, `simulate`, `nominalParameterValues`, `computeMetric`, `compareScenarios`,
  `selectionCost`, `metricAbsoluteDiff`, `metricRelativePct`, `interpretChange`, `compareMetric`, `compareObjective`.
- Uncertainty: `createMonteCarloStudy`, `runMonteCarlo`, `RNG_VERSION`.
- Optimisation: `createOptimization`, `optimize`.
- Every function returns a `Result`; sessions expose `advance`, `cancel`, `result`.

### Notes from the contract review, for the frontend session

- No call or field the interface uses today fails against the core. The review read the frontend
  worktree, not a pushed commit, and ran nothing.
- `src/app/engine/contract.ts` copies the core's types by hand; re-exporting them from
  `src/core/index.ts` would let the compiler catch drift such as the new optional fields above.
- R9.7 asks the interface to show a notice whenever `failedRuns.total > 0`.
- The optimiser runs on the main thread there; under uncertainty one candidate can be a long step,
  so `advance(1)` or a worker is advisable. This is what the provisional work cap depends on.
- No budget anywhere: `budgetCents` is `Number.MAX_SAFE_INTEGER`; show "No budget constraint".

### Remaining limitations

- Not done by ruling: sensitivity analysis (task 12).
- Not verified: behaviour and speed in a browser or worker; bit-identical results across browsers.
- Speed measured once in Node only: 6.4 to 10.5 s per 5x10^7 work units on the development laptop.
- The work estimate is a coarse guard, not a time guarantee: measured cost per unit varied by about
  a factor of five between model shapes (always at or below the shop example's cost per unit in
  the shapes measured). Memory for the largest allowed study is about 100 MB (release finding N1).
- Not implemented, judged optional (in specialist documents, not in the requirements or foundation):
  share of runs in which the scenario is better (ST 5.4), `tieResolution` and score-statistic
  fields in the optimiser result (OPT 3.2).
- Maximising J and minimising -J can rank differently at exact half-resolution ties (follows OPT 3.1).
- `canonicalJson` and `computeFingerprint` can throw on hand-built objects (never on parsed JSON).
- Text length limits count UTF-16 units, not visible characters.
- `series` keys stay in declaration order (the interface relies on it).
- Kiro's K2A credit figure: unverified.
- `docs/BUILD_STATUS.md` and `docs/DECISIONS.md` were outside this session's permitted paths and
  do not yet record this milestone or the rulings above.
