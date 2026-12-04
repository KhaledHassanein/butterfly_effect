# Methodology (DRAFT)

**What this file is:** a plain-English description of the methods Butterfly Effect is specified to use,
written for a technical judge who is not a mathematician.
**Status:** DRAFT, 4 Dec 2026, updated about 12:30 UTC, for engine commit `43f819a`. To become
`docs/METHODOLOGY.md` in milestone C2, after each section is checked against the implemented engine.
**Read this first:** the method text follows the design in `docs/research/SCIENTIFIC_FOUNDATION.md`
(the binding contract), aligned with the as-built engine where `docs/ENGINE_HANDOVER.md` differs.
Engine status: every method in sections 2 to 8 (sensitivity analysis excepted) is **implemented and tested at engine level (branch
`claude/core-completion` at `43f819a`, 404 tests in 24 files, re-run independently by the release
lead on 4 Dec 2026 at 12:12 UTC; the earlier 380-test run is kept for the record); not yet on `main`** (`main` is still `8a2dc24`, deterministic engine only). Studio status:
only the deterministic path is integrated, on an unmerged studio branch, by that branch's own
browser-test report (not re-run by the release lead). Monte Carlo and the optimiser are not
integrated in the studio and have no browser evidence. All numbers come from synthetic fixtures.
No validation against real data is claimed. Where a number is quoted it is marked with its origin.

Butterfly Effect is a scenario explorer. Results are conditional on the model's stated assumptions.
Nothing here is a real-world prediction.

## 1. What it is and is not

It is a deterministic (same input, same output), discrete-time (time moves in whole steps called
ticks), equation-based simulator. On top of it sit three analyses: seeded Monte Carlo over uncertain
parameters (repeat the run many times with sampled inputs), one-at-a-time sensitivity (deferred by the director until after the P0 release, so not built)
and an exhaustive search over a small set of interventions.

| It is not | Meaning |
|---|---|
| A predictor | Every output follows from the equations and numbers written in the model. No example model is calibrated against real data. |
| Causal inference | A graph edge means "this equation refers to that variable". An intervention is a what-if override inside the model. Neither is evidence about the real world. |
| Chaos theory | The name is a metaphor. No claim about sensitive dependence on initial conditions is made. The one oscillating example (a circuit breaker) is a simple period-2 threshold cycle. |
| Queueing theory | Queues are fluid approximations (fractional items allowed). No M/M/c or Erlang results are computed or claimed. |
| A global optimiser | It reports the best candidate among those it enumerated, for the stated seed and run count. |

## 2. Model language

A model is a JSON file (schema in `MATHEMATICAL_SPECIFICATION.md` section 11, version "1.0").

- **Variables** come in three types: *parameter* (an input, with a distribution), *state* (a level
  with an initial value that carries over from tick to tick, for example a backlog) and *derived*
  (computed from others in the same tick).
- **Expressions** are a structured tree (an AST, abstract syntax tree), not text. The allowed
  operators are a fixed whitelist: `lit`, `ref`, `prev`, `time`, `add`, `sub`, `mul`, `div`, `min`,
  `max`, `clamp(lo, x, hi)`, `lt le gt ge eq ne`, `if`. There is no `eval`, no `Function`
  constructor and no code execution. Unknown operators are rejected at load.
- `ref(x)` reads the current tick. `prev(x)` reads the previous tick's end value, is allowed on
  state variables only, and returns `initial` at tick 1. `time` is the current tick number.
- **Time:** ticks run t = 1..H. A state's value at tick t is its end-of-tick level. `timeStep` is a
  label only; the engine never multiplies by it.
- `if` evaluates only the branch taken. Comparisons are exact and give 1 or 0.
- Division by zero raises `E_DIV_ZERO`; any non-finite value raises `E_NON_FINITE`. The engine does
  not clamp silently.
- Money is integer cents for costs and budgets only. Other quantities are ordinary floating-point
  numbers.

## 3. Tick semantics and evaluation order

Within one tick, variables are evaluated in an order found by **Kahn's topological sort** (a standard
way to order items so that every item comes after the things it depends on; Kahn 1962, see
section 12). Only current-tick `ref` links count for the order. Ties are broken by smallest id using
plain character-code comparison, so results do not depend on the order variables are declared in.
If the current-tick links form a cycle, the model is rejected with `E_CYCLE` and the error names the
cycle. A loop is allowed only through `prev` of a state, which is how feedback is expressed.

### Worked example: the backlog fixture (hand-computed)

Equations: `load = prev(backlog) + demand`, `served = min(load, capacity)`,
`backlog = load - served`, initial backlog 0, demand 10 per tick, 3 ticks.

| Capacity | Tick | load | served | backlog (end of tick) |
|---|---|---|---|---|
| 6 | 1 | 10 | 6 | 4 |
| 6 | 2 | 14 | 6 | 8 |
| 6 | 3 | 18 | 6 | 12 |
| 10 | 1, 2, 3 | 10 | 10 | 0, 0, 0 |

Check by conservation (arrivals = served + final backlog - initial backlog): capacity 6 gives
30 = 18 + 12 - 0; capacity 10 gives 30 = 30 + 0 - 0. Backlog-time (sum of backlog over ticks, in
request-ticks) is 24 for capacity 6 and 0 for capacity 10.
Evaluation order for this model: `capacity, demand, load, served, backlog`.

How it was checked: the table was recomputed on 4 Dec 2026 with a throwaway scratch script (not the
shipped engine) and matches the source document. The engine reproduces it in its tests (section 11).

Backlog is waiting work, not lost work. Unserved requests wait unless a model explicitly removes
them. Backlog must never be summed as a count of distinct lost transactions.

## 4. Interventions

An intervention overrides **one parameter** for ticks `start <= t <= min(H, start + duration - 1)`
(defaults: start 1, duration to the horizon), before anything that depends on it is evaluated.

- `costCents` is a non-negative integer counted once, against the budget only. It never enters model
  variables; running costs are modelled through the parameters themselves.
- A model may declare several interventions on one parameter. A *selection* containing two with
  overlapping windows on the same parameter is rejected as a conflict.
- Interventions are on/off in P0. Side effects must be written as further equations.
- A random parameter is still drawn when an intervention overrides it; the override replaces the draw
  only inside its window (needed so that common random numbers stay valid, section 5).

## 5. Uncertainty

**Random streams.** Each random draw is a pure function of four integers: (seed, run, variable,
tick). The scheme is called `fmix32-chain-v1`: the integers are mixed one after another with the
murmur3 finalizer `fmix32` (a reversible 32-bit scrambling function), and the result divided by
2^32 gives a number in [0, 1). Nothing is carried between draws, so evaluation order, chunking or
adding another variable cannot change a draw. `Math.random` is not used. The generator is not
cryptographically secure. Every result records `rngVersion`.

**Distributions.** `fixed`, `uniform(min, max)` and `triangular(min, mode, max)`, mapped from the
unit number by inverse CDF (the standard way to turn a uniform number into a draw from a shape). A
distribution with `min >= max` is rejected. Each parameter is sampled **once per run** (per-tick
resampling is P1). A single deterministic run uses the "nominal" value: the fixed value, the
uniform midpoint or the triangular mode.

**Common random numbers.** The baseline and every scenario or candidate use the same keys, so they
see identical draws. When the compared outputs move together with the shared inputs, as is usual,
this reduces the noise in their difference (Resing course notes, section 12:
Var(X−Y) = Var X + Var Y − 2Cov(X,Y)). It is not guaranteed. Uncertain parameters are assumed
independent of each other.

**Monte Carlo.** The public entry point accepts N from 100 to 1000 runs. Failed runs (any `E_*` error)
are excluded from the statistics and counted by error code. A run whose metric overflows to a
non-finite number counts as a failed run (`E_NON_FINITE`). Runs with only `W_BOUND_VIOLATION` are
kept and flagged; the warning appears once per variable (at its first violating tick) with `count`
= number of violating ticks. If no run is valid the study fails with `E_NO_VALID_RUNS` and returns
no statistics; a statistic that would overflow is an error (`E_NON_FINITE`), never an infinite mean.

**Quantiles.** Hyndman and Fan type 7 (linear interpolation between sorted values; the NumPy page
states its default `linear` method matches type 7). Integer percents, so the position is exact:
`num = (n-1)*q`, `j = floor(num/100)`, `g = (num mod 100)/100`. Reported p05 <= p50 <= p95.
Worked example from the specification: sample 3.1, 4.7, 1.2, 9.8, 5.5, 2.6, 7.4, 6.0, 8.3, 0.9 gives
p05 = 1.035, p50 = 5.1, p95 = 9.125 (recomputed 4 Dec 2026 with a scratch script, not the engine).

**Breach probability.** The share of valid runs in which a metric crosses a threshold: k of
N_valid. The threshold states its operator (`gt`, `ge`, `lt`, `le`), variable and aggregate, and
belongs to the study configuration. The accompanying **Wilson interval** (a standard interval for a
proportion; Wilson 1927, bibliographic record only) covers Monte Carlo sampling error only, not model
error. At k = 0 the lower bound is exactly 0 and at k = n the upper bound is exactly 1, by explicit
special case. Example: 12 of 100 runs meeting the threshold (operator stated, for example `ge`) gives a 95%
Wilson interval (z = 1.96) of [0.0700, 0.1981] (recomputed with a scratch script).
It is worded "share of simulated runs", never "probability of failure".

**Mandatory wording.** The spread of outputs is called "simulated 5th to 95th percentile range under
the model's assumptions". It is never called a confidence interval, prediction interval, prediction
or forecast. Monte Carlo error (which shrinks with more runs) is reported for the mean, the breach share
and the runner-up difference, not for percentiles; assumption uncertainty is not
measured by anything in the app, and more runs do not reduce it.

## 6. Optimiser

The optimiser does **exhaustive subset enumeration**: it tries every subset of the on/off
interventions named in the call (at most 12, so at most 4096 candidates; a model may declare up to
32), in a fixed order over ids sorted by plain character-code comparison. The empty
set ("do nothing") is always candidate 0 and always reported. Exhaustive search is used because
interventions interact through `min` (two bottlenecks in series: raising either alone adds nothing,
raising both does), which rules out additive shortcuts such as greedy or knapsack methods.

- One objective id per call. Under uncertainty a candidate is scored by the mean of the objective
  over its runs, and a metric bound is judged on that same mean. One failed run rejects the
  candidate (a run whose metric is non-finite also counts as failed). The result reports, for the
  runner-up, the paired difference from the winner (same random draws), its Monte Carlo standard
  error and an approximate 95% range for the Monte Carlo sampling error of that paired difference,
  for this seed and run count (field `interval95`; not a confidence interval for outcomes). The flag
  `distinguishable` is true only when the two scores differ (cost or tie-breaks did not decide the
  ranking) and that whole range lies on the winner's side of zero. It speaks to Monte Carlo
  sampling error only, not to model error or any real-world effect. The runner-up exists only under
  uncertainty with at least two feasible candidates. A deterministic call uses nominal values and
  one run.
- **Budget:** a budget given in the call overrides the model's; with several model budget
  constraints the smallest applies. An optimisation with no budget is allowed (director's ruling,
  4 Dec 2026): with no budget anywhere, the search is unlimited and the result reports `budgetCents` as `Number.MAX_SAFE_INTEGER`; an interface must
  show "no budget", not that number.
- **Feasibility:** over-budget and conflicting candidates are rejected before simulation. A
  candidate is also rejected on any `E_*` error, on `W_BOUND_VIOLATION`, or on a violated metric
  bound. Other warnings never reject. Every rejected candidate is returned with one reason code.
- **Tie-break:** objective rounded to an integer key `round(J / 1e-6)`, then lower cost, then fewer
  interventions, then the sorted id list by character code.
- **Pareto frontier:** the feasible candidates that no other feasible candidate dominates (at
  least as good on cost and objective, strictly better on one). Candidates with identical cost and
  objective are shown as one point.
- **Caps:** at most 4096 candidates, and candidates x runs x horizon x AST nodes <= 5x10^7. Above a
  cap it refuses with a diagnostic; it never samples or falls back silently. Under uncertainty, when at
  least two candidates reach simulation, the work count includes the two extra runner-up candidates, so
  the cap covers the real work (a search very near the cap may now be refused). The 5x10^7 cap is kept
  provisionally (director's ruling, 4 Dec 2026), subject to browser responsiveness and cancellation
  tests; it is still not measured in a browser.
- **Cancelling:** a cancelled optimisation returns every candidate row with its status so far;
  rows not yet evaluated are marked `not_evaluated`; there is no winner and no ranking. This is tested
  at engine level only.
- **Wording:** "Best result among N enumerated candidates for this seed and run count. Global
  optimality is not guaranteed beyond this set." (In deterministic mode, drop the seed clause.)

## 7. Dependency graph

Edges come from the expression trees: an edge `a -> b` exists when b's expression contains `ref(a)`
(current tick) or `prev(a)` (previous tick, drawn as a different edge style). No edge is hand-written.
The graph shows what an equation uses, not what causes what in the world. Wording: "depends on",
"uses", "computed from"; not "causes" or "drives". Graph derivation is tested at engine level (section 11).

## 8. Reproducibility

A result records the model fingerprint, `seed`, `rngVersion`, N requested, valid and excluded. The
fingerprint is the SHA-256 of the model's canonical JSON (RFC 8785), after sorting `variables` and
`interventions` by id, so key order does not change it. A label-only edit does change it. The seed is
an integer in [0, 2^32 - 1]; other values are rejected, not coerced. No fingerprint test vector
is quoted in this draft (whether the engine's tests pin one: `not verified`). Identical results across browsers are
expected (integer streams, basic arithmetic only) but `not verified`.

## 9. Assumptions

| # | Assumption | Consequence if wrong |
|---|---|---|
| A1 | Time is discrete; everything in a tick happens at once in dependency order | Sub-tick behaviour is invisible; results depend on the tick size chosen |
| A2 | Queues are fluid (fractional items, order irrelevant) | Small-count behaviour and waiting-time distributions are not represented |
| A3 | Unserved work waits unless the model removes it | Backlog is not lost work; lost work needs its own variable |
| A4 | Uncertain parameters are independent and drawn once per run | Correlated or time-varying uncertainty is not represented |
| A5 | Uniform and triangular shapes are the modeller's choice, not fitted | Percentile ranges describe the assumption, not the world |
| A6 | An intervention changes one parameter and nothing else | Side effects must be modelled as further equations |
| A7 | All model numbers are illustrative | No result transfers to a real business or clinic |
| A8 | One-at-a-time sensitivity is local and ignores interactions | Must not be called global sensitivity analysis |

The example models (a fictional Halloween shop and, if shipped (P1), a fictional walk-in clinic) use invented
parameter values only; see `SCIENTIFIC_CLAIMS_REGISTER.md`.

## 10. Limitations and unresolved questions

Open at the time of writing (foundation section 7):

1. The 5x10^7 work cap is a guess; it has not been measured in a browser. One laptop measurement
   in Node gave 6.4 to 10.5 s per 5x10^7 work units (the specification guessed 1 to 3 s); the cap
   was not changed. Director's ruling, 4 Dec 2026: the cap is kept provisionally, subject to browser
   responsiveness and cancellation tests, which have not been run.
2. Cross-browser bit-identity is expected but never tested, and behaviour inside the web worker is
   not verified.
3. Whether a fixed fingerprint test vector is pinned in the tests: `not verified`.
4. The failed-run share above which a study is flagged unreliable is not decided (proposal: warn
   at any, flag above 5%).
5. Sensitivity analysis, including on a random parameter (constant override or distribution shift), is
   deferred by the director until after the P0 release.
6. No paper or book was read in full; for most references only the bibliographic record was
   opened (section 12).
7. The primary scenario (ecommerce rather than software dependency resilience) awaits the project
   director's confirmation (ADR-008).

Limits of the method itself (they hold even when the engine is correct):

8. **Mean-only scoring hides tails.** A candidate with a better mean can have a worse 95th
   percentile. P0 has no quantile score.
9. **Selection on a noisy mean.** The same seed and runs both pick the winner and report its
   score, so the winner's mean is biased towards looking good. P0 has no fresh-seed recheck. The
   paired standard error covers Monte Carlo noise only; the word "significant" is not used.
10. **One failed run rejects a whole candidate**, so a rare numerical edge case can remove an
    otherwise good option.
11. **Percentiles are noisy at small N.** At N = 100 the 5th percentile sits between the 5th and
    6th smallest values. No standard error is reported for percentiles.
12. **The breach share** k / N carries Monte Carlo sampling error only. The Wilson interval says
    nothing about whether the model is right.
13. **The single deterministic run is not the average.** It uses modes and midpoints, so in a
    non-linear model it differs from the Monte Carlo mean.
14. **Tick size.** `timeStep` is a label. Changing the length of a tick means re-stating every
    flow, and results change with it.
15. **Floating point.** Results are IEEE 754 double-precision results: reproducible for the same
    inputs, not "exact". Exact equality tests on computed values are fragile.
16. **Intervention cost is outside the objective.** It counts against the budget only, so a
    reported gain is not net of the intervention's price unless the model charges it itself.

Recorded in the engine handover (as built):

17. Sensitivity analysis (task 12) is not built: deferred by the director until after the P0 release.
    The extra property-test suite (task 13) is **closed** by the final checkpoint: 11 fast-check
    properties now exist (same input same output, declaration-order independence, no-op intervention
    changes nothing, window causality, fingerprint invariance, queue conservation, Monte Carlo counts
    and quantile order, unrelated parameter), on synthetic fixtures, engine level only.
18. Optimiser: the part about the runner-up re-simulation (2 x runs) sitting outside the work cap is
    **closed**: it is now counted inside the cap. The part about cancelling returning no partial table
    is **closed**: a cancelled run returns every candidate row with its status so far (see section 6).
    Still open: maximising J and minimising -J can differ at exact half-resolution ties (audit item
    OA-2).
19. "Share of runs better" between two scenarios is not implemented. The cap on metrics and
    thresholds is **closed**: at most 32 of each per Monte Carlo study. The bidirectional-character
    part is **closed**: model text containing directional override characters or C1 control characters
    is refused (Arabic and other right-to-left text is accepted); an interface should still show labels
    as plain text. Text length limits count UTF-16 units, not visible characters. Related additions: when no
    run is valid in both scenarios the result says `pairedDifferenceUnavailable` (`noJointlyValidRuns`)
    instead of a paired difference, and the flagged-run share (flagged / valid) is reported; an
    interface should show an "unavailable" row.
20. Audits of the engine were done by separate AI-simulated auditor roles that did not write the
    code, not by human auditors.

Also: the example models' Monte Carlo tables came from a private generator, not the engine, and are
not quoted anywhere. They must be regenerated with the engine first.

## 11. Verification status

Update of 4 Dec 2026, about 12:30 UTC. Engine level: branch `claude/core-completion` at `43f819a`
holds the full engine. `npm run check` there (typecheck, lint, tests, production build) gives 404
tests in 24 files, exit code 0; the release lead re-ran it independently on 4 Dec 2026 at 14:12 Cairo
(12:12 UTC), Windows 11, Node 26 (record: `CORE_CHECKPOINT_REVIEW_FINAL.md`). The earlier re-run of
380 tests at `65e88af`, plus 26 black-box checks through the public API (earlier faults CR-1 to CR-3
fixed), stays recorded in `CORE_CHECKPOINT_REVIEW_CP3.md`. AI-simulated auditor roles reviewed the engine
(`ENGINE_COMPLETION_AUDIT.md`, `ENGINE_OPTIMISER_AUDIT.md`, and a final read-only regression review): no critical finding;
remaining notes are in the limitations above. All fixtures are synthetic: the numbers show the code
computes what the equations say, nothing more. The engine is **not yet on `main`**; the deterministic part alone
(tasks 1 to 7, 109 core tests) is on `main` at `8a2dc24`. Studio level: the deterministic path
(load example, simulate, graph, interventions, compare) is integrated on the unmerged branch
`claude/c1-parallel-studio` at `966f9e1`, with browser tests reported by that branch (not re-run by
the release lead). Monte Carlo and the optimiser are not integrated in the studio; no browser
evidence exists for them. Numbers in this section come from synthetic fixtures.

| Method | Engine level (`43f819a`, not on `main`) | In the studio (browser evidence) |
|---|---|---|
| Expression evaluation, tick semantics, `if`, errors | Implemented and tested | Deterministic path: on unmerged studio branch, by its own report |
| Backlog fixture (4, 8, 12 and 0, 0, 0) | Implemented and tested | Same as above |
| Kahn ordering, cycle rejection `E_CYCLE` | Implemented and tested | Same as above |
| Model validation (malformed, non-finite) | Implemented and tested | Same as above |
| Interventions, selection conflicts, comparison | Implemented and tested | Same as above |
| Dependency graph from AST | Implemented and tested | Same as above |
| SHA-256 fingerprint of canonical JSON | Implemented and tested (pinned vector: `not verified`) | Not claimed |
| `fmix32-chain-v1` streams (known-answer vectors) | Implemented and tested | Not integrated |
| Uniform and triangular sampling | Implemented and tested | Not integrated |
| Monte Carlo, failed-run accounting | Implemented and tested | Not integrated; no browser evidence |
| Type 7 quantiles, ordered | Implemented and tested | Not integrated; no browser evidence |
| Breach share and Wilson interval | Implemented and tested | Not integrated; no browser evidence |
| Common random numbers | Implemented and tested | Not integrated; no browser evidence |
| Optimiser: enumeration, feasibility, tie-break, frontier, caps | Implemented and tested (exhaustive, budget-constrained) | Not integrated; no browser evidence |
| One-at-a-time sensitivity | Not built (task 12, deferred until after the P0 release) | Not applicable |

## 12. References

Sources are cited no more strongly than they were read. "What was read" is stated for each; see
`docs/research/REFERENCE_LIBRARY.md` and `docs/release/REFERENCE_VERIFICATION.md`. No model value
comes from any source.

- Kahn, A. B. (1962). "Topological sorting of large networks." *Communications of the ACM* 5(11).
  Abstract page only was read; cited for topological ordering.
- NumPy documentation, `numpy.quantile`. The documentation page was read; cited only for the
  statement that the default `linear` method corresponds to Hyndman and Fan type 7.
- RFC 8785, "JSON Canonicalization Scheme (JCS)" (2020). The RFC page was read; cited for canonical
  JSON used in the fingerprint.
- Resing, J. (TU Eindhoven), course 2S540 notes, "Variance Reduction Techniques". The PDF was read;
  lecture notes, cited for common random numbers.
- ECMAScript Language Specification (ECMA-262), section 6.1.6.1 "The Number Type". The section
  was read; cited for JavaScript numbers being IEEE 754 binary64 values.
- Appleby, A., MurmurHash3 source code (`fmix32`), and Noll, L. C., FNV source code (32-bit
  FNV-1a). The source files were read; cited for the hash constants only.
- Hyndman, R. J. and Fan, Y. (1996). "Sample Quantiles in Statistical Packages." *The American
  Statistician* 50(4), 361-365. Wilson, E. B. (1927). "Probable Inference, the Law of Succession,
  and Statistical Inference." *Journal of the American Statistical Association* 22(158), 209-212.
  **Only the Crossref bibliographic records were opened; neither paper was read.** They are named
  because the methods carry their authors' names.
