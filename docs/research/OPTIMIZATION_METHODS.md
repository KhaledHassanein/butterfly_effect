# Optimization Methods — Intervention Portfolio Search

**Status:** implementation-ready specification for the Butterfly Effect optimizer (P0, gate G5).
**Author role:** operations research specialist (an AI-simulated role, not a human credential).
**Date:** 2026-12-04.
**Scope:** what the optimizer computes, how, and how to test it. It does not define the simulation
engine; the engine contract in `BUILD_HANDOFF.md` section 3 is assumed as given.

> **Honesty rule for every result this optimizer produces.** The reported optimum is "the best
> candidate among the enumerated candidates, under the model's stated assumptions, for this seed set
> and run count". It is never a claim of global optimality outside the enumerated set, and it is not
> a real-world prediction.

**Verification note.** Every number in sections 7 and 8 (benchmark tables, optima, frontiers, the
drain example, the CRN example) was produced by a throwaway plain-JavaScript brute-force script that
iterates the equations directly and enumerates every subset (`bench.js`, `bench_d.js`, run with Node
on 2026-12-04, kept outside the repo in the session scratch folder). Several rows were also checked
by hand (shown inline). These are **synthetic fixtures**: they prove the arithmetic, not anything
about real systems.

---

## Contents

1. Problem formulation
2. Exhaustive enumeration
3. Deterministic tie-breaking
4. Pareto-efficient alternatives
5. Feasibility handling
6. Evaluation under uncertainty (common random numbers)
7. Queueing background for the examples
8. Known-optimal benchmark problems
9. Property-test catalogue (fast-check)
10. Open questions
11. References

---

## 1. Problem formulation

### 1.1 Definition

Let `I = {1..n}` be the model's declared interventions, each sorted by its stable `id`
(JavaScript code-unit order, see 3.2). Intervention `i` offers `k_i >= 1` levels; level `l` has an
override value `v_{i,l}` for its target parameter `p_i` and a cost `c_{i,l}` in integer cents.
The plain "on/off" case is `k_i = 1`.

A **candidate** is a vector `x = (x_1..x_n)` with `x_i in {0, 1..k_i}`, where `0` means "not
applied". The **selected set** is `S(x) = {(i, x_i) : x_i > 0}`. The empty vector is the
**baseline ("do nothing")**.

```
cost(x)   = sum over i with x_i > 0 of c_{i, x_i}            (integer cents, exact)
J(x)      = Score( metric_obj( Simulate(model with overrides S(x), seeds) ) )
g_m(x)    = Score_m( metric_m( Simulate(...) ) )             for each bounded metric m

optimize  J(x)            (direction d in {minimize, maximize})
subject   cost(x) <= B                                       (budget, integer cents)
          L_m <= g_m(x) <= U_m  for every bounded metric m  (either side optional)
          simulation of x produced no diagnostic and all values finite
          x in X  (the enumerated candidate set, section 2)
```

`Score` is the deterministic value for a deterministic model, or the chosen Monte Carlo statistic
(mean or a stated quantile) under uncertainty (section 6).

### 1.2 Variables and units

| Symbol | Meaning | Unit |
|---|---|---|
| `n` | number of interventions | count |
| `k_i` | number of non-zero levels of intervention `i` | count |
| `c_{i,l}` | cost of level `l` of intervention `i` | integer cents, `>= 0` |
| `B` | budget | integer cents, `>= 0` |
| `H` | horizon | ticks |
| `R` | Monte Carlo runs per candidate | count |
| `V` | number of model variables | count |
| `J` | objective score | unit of the objective metric (e.g. request-ticks, requests) |
| `tol` | objective equality resolution | unit of the objective metric |

### 1.3 Assumptions

- `J` is a **black box**: it comes from running the simulation. Nothing is assumed about additivity,
  monotonicity, convexity or submodularity.
- Costs are additive and known exactly (integer cents). Cost is a property of the selection only,
  not of simulated outcomes. (If a model wants operating cost that depends on outcomes, that must be
  a simulated metric with a bound, not the budget.)
- Two selected interventions must not override the same parameter in overlapping tick windows.
  Model validation should reject such declarations unless they are levels of one intervention; the
  optimizer also guards per candidate (reason `conflicting_override`, section 5).
- Interventions apply before dependent evaluation in each tick where they are active (engine
  contract).

### 1.4 Why knapsack dynamic programming and greedy are NOT valid in general

The 0/1 knapsack problem assumes the value of a set is the sum of item values,
`J(S) = sum_{i in S} v_i`. Dynamic programming over budget and greedy-by-value-per-cost both rely on
that additivity. In this engine, `served = min(load, capacity)` and chained stages make effects
interact, so additivity fails.

**Counterexample (benchmark BM-B, section 8.2; verified by script).** Two-stage tandem, demand 10,
stage capacities 6 and 6, horizon 3, objective = total requests completed by stage 2 (maximize).

| Selection | Completed (requests) | Change vs baseline |
|---|---|---|
| baseline | 18 | 0 |
| upstream capacity -> 10 | 18 | 0 |
| downstream capacity -> 10 | 18 | 0 |
| both | 30 | **+12** |

Each intervention alone has marginal value 0, so an additive model predicts `0 + 0 = 0` for both
together; the truth is +12. A greedy method ranking by marginal value per cent never picks either.
The reverse interaction also happens: `shed_load` alone changes completions by 0, but adding it to
"both" lowers completions from 30 to 24 (it removes demand the expanded system could have served).
BM-A shows saturation the other way: additive deltas for `add_replica` (-18) and `faster_instance`
(-12) predict `24 - 30 = -6` request-ticks, which is impossible; the true value is 0.

**Consequence:** the optimizer must evaluate each candidate by simulation. Knapsack methods may be
used only as an **optional pre-filter or ordering heuristic**, never to claim the answer.

### 1.5 Acceptance criteria

- AC-1.1: The optimizer's public type takes `(model, interventions with levels, objective, budget,
  bounds, MC config)` and returns a result containing every enumerated candidate with a status.
- AC-1.2: On BM-B the optimizer returns `{downstream_capacity, upstream_capacity}` with objective 30,
  which no additive/greedy method reproduces (unit test asserts the value and that each singleton
  scores 18).
- AC-1.3: No code path computes `J(S)` from a sum of per-intervention values.

---

## 2. Exhaustive enumeration

### 2.1 Definition

`X` = all vectors `x` with `x_i in {0..k_i}`. Size `N = prod_i (k_i + 1)`; with on/off interventions
`N = 2^n`. Exhaustive enumeration evaluates every candidate in `X` that passes the cheap pre-checks
(budget, conflicts) and ranks the feasible ones.

### 2.2 Caps (hard limits, checked before any simulation)

| Constant | Recommended default | Meaning |
|---|---|---|
| `MAX_CANDIDATES` | 4096 | `N` including baseline (`n <= 12` on/off) |
| `MAX_WORK` | 5 x 10^7 | `N_eval * R * H * V` variable-tick evaluations, where `N_eval` = candidates within budget and conflict-free |
| `MAX_RUNS_OPT` | 1000 | Monte Carlo runs per candidate inside the optimizer |

`MAX_WORK` is a starting value, **not verified** on target hardware; calibrate it by timing the
engine on the bundled example (aim for under ~10 s in a mid-range laptop browser) and record the
measurement in `docs/DECISIONS.md`. Example: `H = 24`, `V = 12`, `R = 200` gives
`57,600` evaluations per candidate, so `MAX_WORK` allows about 868 candidates.

**When a cap is exceeded the optimizer refuses.** It returns `status: "refused"` with a diagnostic,
for example:

```json
{ "status": "refused",
  "code": "OPTIMIZER_CANDIDATE_CAP",
  "message": "13 interventions give 8192 candidates; the limit is 4096.",
  "details": { "candidates": 8192, "limit": 4096 },
  "suggestions": ["fix or remove interventions", "reduce levels", "split the search"] }
```

and `OPTIMIZER_WORK_CAP` with `{ candidatesWithinBudget, runs, horizon, variables, work, limit }`.
It must **never** silently sample a subset of candidates and present the best as optimal. A future
heuristic search (random sampling, local search) must be a separate, explicitly labelled mode whose
result says "best found, not exhaustive".

### 2.3 Deterministic enumeration order

1. Sort interventions by `id` (code-unit order). Declaration order must not matter.
2. Enumerate `x` as a mixed-radix counter, digit `i` in base `k_i + 1`, **least significant digit =
   first sorted intervention**. For on/off interventions this is plain bitmask order: mask `m`,
   bit `i` set means sorted intervention `i` is selected. Index 0 is always the baseline.
3. The candidate's `index` is reported so tables and tests can refer to it.

### 2.4 Algorithm

```
function optimize(model, ivs, objective, budget, bounds, mc, signal, onProgress):
  validate: ids unique; every cost is a safe integer >= 0; budget safe integer >= 0;
            targets are permitted parameters; level values pass parameter bounds
            -> on failure return status "invalid" with diagnostics (do not enumerate)
  ivs <- sort ivs by id
  N <- prod(k_i + 1);  if N > MAX_CANDIDATES: return refused(OPTIMIZER_CANDIDATE_CAP)

  table <- []
  for idx in 0 .. N-1:                       # cheap pass, no simulation
      x <- mixedRadixDigits(idx, ivs)
      cost <- sum of chosen level costs     # integer add, assert Number.isSafeInteger
      if cost > budget:          table.push(rejected(x, cost, "over_budget"))
      else if hasConflict(x):    table.push(rejected(x, cost, "conflicting_override"))
      else:                      table.push(pending(x, cost))
  Ne <- count(pending)
  if Ne * mc.runs * H * V > MAX_WORK: return refused(OPTIMIZER_WORK_CAP)

  seeds <- deriveRunSeeds(mc.baseSeed, mc.runs)  # identical for every candidate (CRN)
  for chunk of pending candidates (chunk size by count or ~16 ms time slice):
      if signal.aborted: return cancelled(table)     # partial, no optimum claimed
      for c in chunk:
          runs <- [simulate(model, overrides(c.x), seed) for seed in seeds]
          if any run has a diagnostic/non-finite: c <- rejected(c, "simulation_error", details)
          else:
             c.score <- Score(objective, runs); c.boundValues <- ...
             if any bound violated: c <- rejected(c, "bound_violated", details)
             else c <- feasible(c)
      onProgress({ evaluated, total: Ne })
      await yieldToEventLoop()                 # or run inside a Web Worker

  feasible <- sort(feasible candidates, totalOrder)  # section 3
  return { status: "complete", best: feasible[0] ?? null, ranking: feasible,
           frontier: pareto(feasible), table, baseline: table[0], config, fingerprint }
```

Pruning note: costs are non-negative, so if a set is over budget every superset is too. The plain
per-candidate cost check is already cheap (`O(n)` integer adds, at most 4096 x 12); superset
skipping is an optional optimisation and must not change the output.

Determinism requirement: the result (ranking, table, frontier) must be byte-identical regardless of
chunk size, time slicing, worker vs main thread, and intervention declaration order.

### 2.5 Applicability and limitations

- Exact (over `X`) and simple; the only method that is correct for a black-box non-additive `J`.
- Exponential: practical only for `n <= 12` on/off or small level grids. That matches the P0 scope.
- "Optimal" means optimal over `X`. Continuous override values between grid levels are not searched.

### 2.6 Worked example

BM-A (section 8.1): 4 on/off interventions, `N = 16`. Budget 80,000 cents rejects masks 7, 13, 15
in the cheap pass (costs 85,000, 100,000, 105,000), so `N_eval = 13` simulations. With `R = 1`
(deterministic), `H = 3`, and the queue's ~6 variables, work = 13 x 1 x 3 x 6 = 234 evaluations.

### 2.7 Acceptance criteria

- AC-2.1: 13 on/off interventions -> `refused` with code `OPTIMIZER_CANDIDATE_CAP`, no `best`.
- AC-2.2: work above `MAX_WORK` -> `refused` with `OPTIMIZER_WORK_CAP` and the numbers.
- AC-2.3: over-budget candidates are never passed to the simulator (spy/counter on simulate: on
  BM-A at budget 80,000 it is called exactly 13 times with `R = 1`).
- AC-2.4: candidate index 0 is the baseline; indices follow 2.3 (BM-A table in 8.1 matches).
- AC-2.5: aborting the signal mid-run returns `status: "cancelled"`, with no `best`, and the
  evaluated rows marked; progress events are monotone non-decreasing and end at `total`.
- AC-2.6: chunk size 1 and chunk size 1000 give deep-equal results.

---

## 3. Deterministic tie-breaking

### 3.1 Definition — an explicit total order on feasible candidates

Normalise direction first: `s(x) = q(J(x))` for minimize, `s(x) = -q(J(x))` for maximize, where the
quantised score is

```
q(J) = Math.round(J / tol)      tol > 0, default 1e-6 in objective units (configurable per objective)
```

Candidate `a` ranks before `b` when the first differing key decides:

1. smaller `s` (better objective);
2. smaller `cost` (integer cents);
3. fewer selected interventions `|S|`;
4. lexicographically smaller list of `(id, level)` pairs, ids compared by code units
   (`a < b` on JS strings, **not** `localeCompare`, which depends on locale), levels numerically,
   a proper prefix before a longer list.

Key 4 makes the order total: two distinct candidates always differ in their pair lists.

### 3.2 Why quantise instead of "equal within tolerance"

A rule like `|a - b| <= tol` is not transitive (a = b, b = c, but a != c), so sorting with it can
give different orders for different inputs or sort algorithms. Quantising each score to an integer
key once gives a genuine total order. Two values that straddle a rounding boundary can land in
different buckets; that is deterministic and acceptable, and is documented in the result
(`tieResolution: { tol }`). Guard: if `|J / tol| > Number.MAX_SAFE_INTEGER`, return diagnostic
`OBJECTIVE_SCALE` rather than compare imprecisely.

Prefer integer arithmetic everywhere it is natural: costs and budgets in cents (never floats),
counts as integers. Objective values from the simulation are floats; quantisation is applied only
for ordering, while the displayed value is the unrounded score.

### 3.3 Pseudocode

```
function compareCandidates(a, b):           # negative => a ranks first
  if a.s != b.s:           return a.s < b.s ? -1 : 1
  if a.cost != b.cost:     return a.cost < b.cost ? -1 : 1
  if a.sel.length != b.sel.length: return a.sel.length - b.sel.length
  for k in 0 .. min(len)-1:
      if a.sel[k].id != b.sel[k].id: return a.sel[k].id < b.sel[k].id ? -1 : 1
      if a.sel[k].level != b.sel[k].level: return a.sel[k].level - b.sel[k].level
  return a.sel.length - b.sel.length        # unreachable for distinct candidates
```
`sel` is always kept sorted by id.

### 3.4 Worked example (BM-C, section 8.3; verified)

Budget 30,000. Feasible candidates with final backlog 6: `{alpha_extra}` (30,000), `{beta_extra}`
(30,000), `{delta_extra, gamma_extra}` (30,000). Key 1 ties (6 = 6 = 6), key 2 ties (30,000 each),
key 3 removes `{delta_extra, gamma_extra}` (2 > 1), key 4 picks `alpha_extra` < `beta_extra`.
Winner `{alpha_extra}`. Reversing declaration order gives the same winner (script check: true).
BM-A exercises key 2: `{faster_instance, shed_load}` (50,000) beats
`{enable_retries, faster_instance, shed_load}` (55,000) at equal objective 0.

### 3.5 Acceptance criteria

- AC-3.1: BM-C returns `{alpha_extra}`; its ranking order is exactly
  `{alpha_extra}, {beta_extra}, {delta_extra, gamma_extra}, {delta_extra}, {gamma_extra}, {}`.
- AC-3.2: `compareCandidates` is a strict total order on random candidate sets (antisymmetric,
  transitive, total; property test).
- AC-3.3: a model with ids differing only in case/diacritics sorts identically in two different
  process locales (no `localeCompare`).
- AC-3.4: scores `0.1 + 0.2` and `0.3` tie at `tol = 1e-6` (both quantise to 300000).

---

## 4. Pareto-efficient alternatives

### 4.1 Definition

On feasible candidates, with normalised score `s` (lower is better) and integer cost:
`a` **dominates** `b` iff `cost_a <= cost_b` and `s_a <= s_b`, with at least one strict.
The **cost-objective frontier** is the set of feasible candidates not dominated by any other.
Candidates with identical `(cost, s)` are **equivalent**; the frontier shows one representative per
point (the total-order winner) and lists the others as equivalents.

### 4.2 Algorithm — sort then sweep, `O(N log N)`

```
function pareto(feasible):
  sorted <- sort feasible by (cost asc, then compareCandidates)
  frontier <- []; bestS <- +infinity
  for c in sorted:
      if c.s < bestS: frontier.push(c); bestS <- c.s
      else if frontier not empty and c.cost == last(frontier).cost and c.s == last(frontier).s:
           last(frontier).equivalents.push(c.index)
  return frontier          # cost strictly increasing, s strictly decreasing
```

Correctness sketch: after sorting by cost, a candidate is undominated iff its score is strictly
better than every cheaper-or-equal-cost candidate before it, which is exactly `c.s < bestS`.

### 4.3 What to display

- A cost (x, cents shown as currency) vs objective (y) scatter of **all evaluated** candidates, with
  frontier points joined by a step line and highlighted; rejected candidates are listed in the table,
  not plotted as feasible.
- The baseline is always shown and labelled "Do nothing", feasible or not. If feasible it is on the
  frontier unless a zero-cost candidate is at least as good with a strictly better score
  (zero-cost interventions are allowed).
- For each frontier point: selected interventions, cost, score, change vs baseline, and for MC the
  score's spread (p05/p95 of the objective across runs) and paired difference vs the previous point.
- The budget-optimal choice is the frontier point with the best score at cost `<= B` (it is always
  `ranking[0]`); label it "Best within budget among N enumerated candidates".

### 4.4 Worked example (BM-A, verified)

Feasible points include `{}` (0, 24), `{shed_load}` (20,000, 12), `{faster_instance}` (30,000, 12),
`{faster_instance, shed_load}` (50,000, 0). Sweep: `{}` -> keep (24); `{enable_retries}` (5,000, 33)
-> skip; `{shed_load}` -> keep (12); `{enable_retries, shed_load}` (25,000, 16.5) -> skip;
`{faster_instance}` (30,000, 12) -> skip (dominated by `{shed_load}`: cheaper, equal score);
... `{faster_instance, shed_load}` -> keep (0); everything after scores 0 or worse at higher cost.
Frontier: `{}` (0, 24) -> `{shed_load}` (20,000, 12) -> `{faster_instance, shed_load}` (50,000, 0).

### 4.5 Acceptance criteria

- AC-4.1: frontier points are mutually non-dominated; cost strictly increasing, score strictly
  improving along the list.
- AC-4.2: every feasible candidate is dominated by, or equivalent to, some frontier point.
- AC-4.3: frontiers for BM-A, BM-B, BM-C, BM-D match section 8 exactly.
- AC-4.4: the baseline row is present in every result table, with its status.

---

## 5. Feasibility handling

### 5.1 Definition

Every candidate in `X` ends with exactly one status: `feasible`, `rejected`, or (only after
cancellation) `not_evaluated`. Rejections carry a machine-readable reason and human-readable
details. Nothing is dropped silently.

| Reason code | When | Simulated? | Details |
|---|---|---|---|
| `over_budget` | `cost > B` | no | `cost`, `budget`, `excess` (cents) |
| `conflicting_override` | two selected interventions target the same parameter in overlapping windows | no | parameter id, intervention ids |
| `simulation_error` | engine diagnostic in any run (divide by zero, non-finite intermediate, bound breach of a variable) | yes | diagnostic code, variable, tick, run index, count of failing runs |
| `non_finite_metric` | metric aggregation produced NaN/Infinity | yes | metric id |
| `bound_violated` | `g_m(x)` outside `[L_m, U_m]` | yes | metric id, value, bound, side |

Check order is fixed (the table above, top to bottom) and the **first** failing check is the
reported reason; later checks are not run for that candidate. Under Monte Carlo a candidate with
even one failing run is rejected — failed runs are never discarded and averaged away, because that
biases the score toward the runs that happened to work.

Bounds under Monte Carlo are evaluated on the same statistic as the objective score by default
(e.g. mean max-backlog <= 5). A stricter option "holds in every run" may be added; the result must
state which rule was used.

If no candidate is feasible, return `status: "complete"`, `best: null`, and the full table, with
the message "No enumerated candidate satisfies the budget and bounds."

### 5.2 Worked example (BM-D, verified)

Budget 60,000; bound max backlog <= 5. Baseline is **rejected** (`bound_violated`, max backlog 12)
but still shown. Four candidates are feasible; best `{faster_instance, shed_load}` (0 request-ticks,
50,000). Full table in 8.4.

### 5.3 Acceptance criteria

- AC-5.1: `table.length == N`; every row has exactly one status; every rejected row has a reason.
- AC-5.2: BM-D statuses match 8.4 row for row.
- AC-5.3: a model with a divide-by-zero only when a certain intervention is on yields that
  candidate as `simulation_error` with tick and variable, while others are still ranked.
- AC-5.4: `best` is always a `feasible` row (never rejected or not evaluated).

---

## 6. Evaluation under uncertainty

### 6.1 Definition

For candidate `x`, run `r = 1..R` uses seed `sigma_r` (the same list for every candidate) and
produces objective value `Y_r(x)`. The score is either

```
mean:      J(x) = (1/R) * sum_r Y_r(x)
quantile:  J(x) = empirical quantile_p of {Y_r(x)}   (use the engine's single documented
                                                     quantile definition; same one as the MC report)
```

### 6.2 Common random numbers (CRN)

**What:** every candidate is simulated with the same seeds, and each random input is drawn from a
stream keyed so that the same draw lands on the same variable at the same tick for every candidate.

**Why it is fairer and lower variance:** for the paired difference
`D_r = Y_r(a) - Y_r(b)`, `Var(D) = Var(Y(a)) + Var(Y(b)) - 2 Cov(Y(a), Y(b))`. Shared random inputs
usually make the two outcomes positively correlated, so the covariance term cuts the variance of the
comparison; with independent seeds the covariance is zero. Both candidates also face the identical
"luck", so a ranking difference reflects the intervention, not the draws.

**Synchronisation (implementation must-have).** CRN only works if draws stay aligned when an
intervention changes the model's path. Derive each random value from `(baseSeed, runIndex,
variableId, tick)` (counter-based or per-variable sub-streams), not from one shared sequential
stream. If a parameter is overridden by an intervention, its draw is still derived (and ignored), so
no other variable's stream shifts. CRN typically helps but is not guaranteed to reduce variance for
every pair; do not claim it does.

### 6.3 Worked example (analytic plus script check)

`H = 1`, demand `d ~ Uniform(8, 12)`, objective final backlog `Y = max(d - c, 0)`. Compare
`c = 6` vs `c = 8`. Since `d >= 8`, `Y(6) - Y(8) = (d - 6) - (d - 8) = 2` in every run.

- With CRN: paired difference is exactly 2 in each run, variance 0.
- Independent seeds: `Var(D) = Var(d) + Var(d) = 2 x (4^2 / 12) = 2.667`.

Script check, `R = 1000` (a simple Park-Miller generator, not the engine RNG): CRN mean difference
2, variance 0; independent mean difference 1.973, sample variance 2.686, standard error 0.052.
Matches the analytic values.

### 6.4 Reporting caveat and recommended check

The reported best is "best among enumerated candidates under the model's assumptions for this seed
and run count". Required companion output for MC runs:

1. **Paired difference vs runner-up:** `D_r = Y_r(best) - Y_r(runnerUp)`, report mean `D_bar`,
   sample standard deviation `s_D`, `SE = s_D / sqrt(R)`, and an approximate 95% interval
   `D_bar +- 1.96 SE` (label "normal approximation"). If the interval contains 0, show
   "Top two are not distinguishable at R runs." For quantile scores also show the paired mean
   difference as supporting evidence and label it as such.
2. **Re-evaluation with a fresh seed set:** re-run the top `k = 3` with an independent base seed
   (deterministically derived, e.g. `hash(baseSeed, "recheck")`) and report whether the order of
   the winner holds. Disagreement is shown, not hidden.

### 6.5 Acceptance criteria

- AC-6.1: two optimizer calls with the same model, seed and `R` are deep-equal (gate G4/G5).
- AC-6.2: the baseline's per-run outputs inside the optimizer equal a standalone MC run with the
  same seeds.
- AC-6.3: on the 6.3 model with CRN, the paired difference for `c=6` vs `c=8` has variance 0 and
  mean exactly 2 for any seed.
- AC-6.4: adding an unrelated stochastic variable to the model does not change any existing
  variable's draws (synchronisation).
- AC-6.5: MC results include `R`, `baseSeed`, score statistic, paired difference and SE vs runner-up.

---

## 7. Queueing background relevant to the examples

### 7.1 Discrete-time deterministic fluid queue (the engine benchmark)

```
load_t    = backlog_{t-1} + lambda_t          (backlog_0 given)
served_t  = min(load_t, c_t)
backlog_t = load_t - served_t = max(0, backlog_{t-1} + lambda_t - c_t)
```

Units: `lambda` (demand) and `c` (capacity) in requests per tick; backlog in requests. Work is
treated as a continuous quantity (fluid); there is no randomness unless an input is sampled.
`backlog` is work waiting, **not** lost work; summing backlog over ticks gives request-ticks of
waiting, never a count of unique lost requests.

- **Utilisation** `rho = lambda / c`.
- **Growth when overloaded:** with constant inputs and `rho > 1`, from empty, backlog grows by
  `lambda - c` per tick: `backlog_t = t (lambda - c)`. Fixture: `lambda = 10, c = 6` gives 4, 8, 12
  (verified); `c = 10` gives 0, 0, 0 (verified).
- **When `rho <= 1`** and backlog starts at 0, backlog stays 0 in this model. (A stochastic queue
  would show waiting even with `rho < 1`; the fluid model does not. This is a modelling limitation
  to disclose.)
- **Time to drain after a spike:** with backlog `B0 > 0` and constant `c > lambda`, backlog falls by
  `c - lambda` per tick; ticks to empty `T = ceil(B0 / (c - lambda))`. Example `B0 = 12, lambda = 6,
  c = 10`: `T = 3`; engine-style iteration gives 8, 4, 0 (verified). If `c <= lambda` it never
  drains.
- **Cumulative backlog after constant overload for `H` ticks from empty:**
  `sum_t backlog_t = (lambda - c) H (H + 1) / 2`; `lambda=10, c=6, H=3` gives 24 (BM-A baseline).

### 7.2 Tandem (two-stage) capacity — the bottleneck

Stage 2's arrivals are stage 1's departures. In the long run, throughput is
`min(lambda, c1, c2)`: the slowest stage (the **bottleneck**) caps the system. Backlog accumulates
in front of the bottleneck. Raising a non-bottleneck stage's capacity does not raise throughput; it
only moves the queue. BM-B shows this: upstream to 10 moves the final backlog from stage 1 (12) to
stage 2 (12) with completions unchanged at 18; only raising both lifts completions to 30
(= 10 per tick x 3).

### 7.3 Where classical M/M/c results do NOT apply

The engine does **not** compute, and the product must not display or claim, M/M/1 or M/M/c
steady-state results (Erlang-C waiting probability, mean waiting time, Little's-law-based delay
figures). Reasons:

- **Transient, not steady state:** results are over a finite horizon from a given initial backlog.
- **Discrete time and fluid:** work is continuous and processed per tick, not individual customers
  with Poisson arrivals and exponential service times.
- **No queueing discipline or server model:** `min(load, capacity)` has no per-server occupancy.
- **Overload is allowed:** steady-state formulas require `rho < 1`; the engine happily simulates
  `rho > 1` and shows growth.

Any wording about waiting time must be derived from the simulated variables (e.g. backlog divided by
capacity as "ticks of work queued", explicitly labelled a model quantity).

### 7.4 Acceptance criteria

- AC-7.1: engine fixture 4/8/12 and 0/0/0 (gate G2) pass.
- AC-7.2: drain fixture `B0=12, lambda=6, c=10` yields backlog 8, 4, 0.
- AC-7.3: no UI string or doc claims Erlang-C, M/M/c or steady-state waiting results.

---

## 8. Known-optimal benchmark problems

Common setup: horizon `H = 3`, deterministic (`R = 1`), backlog starts at 0, all interventions
active for the whole horizon, `tol = 1e-6`. Intervention ids are listed in sorted order; the mask
bit `i` corresponds to the `i`-th sorted id. Over-budget rows are **not simulated** by the
optimizer; their objective is shown in parentheses for reference only.

### 8.1 BM-A — single-stage portfolio with a harmful intervention

Model (engine DSL terms):

```
capacity  = mul(ref(replicas), ref(perInstance))                       derived
retries   = mul(ref(retryRate), prev(backlog))                         derived
load      = add(add(prev(backlog), sub(ref(demand), ref(shed))), ref(retries))
served    = min(ref(load), ref(capacity))
backlog   = sub(ref(load), ref(served))                                state, initial 0
params:     demand 10, replicas 2, perInstance 3, shed 0, retryRate 0  (all requests/tick or ratios)
objective:  minimize sum over ticks of backlog   ("request-ticks")
budget:     80,000 cents
```

| bit | id | override | cost (cents) |
|---|---|---|---|
| 0 | `add_replica` | replicas := 3 (capacity 9) | 50,000 |
| 1 | `enable_retries` | retryRate := 0.5 (retry amplification; makes things worse) | 5,000 |
| 2 | `faster_instance` | perInstance := 4 (capacity 8) | 30,000 |
| 3 | `shed_load` | shed := 2 (demand 8) | 20,000 |

| mask | subset | cost | J (request-ticks) | final / max backlog | status |
|---|---|---|---|---|---|
| 0 | {} (baseline) | 0 | 24 | 12 / 12 | feasible |
| 1 | {add_replica} | 50,000 | 6 | 3 / 3 | feasible |
| 2 | {enable_retries} | 5,000 | 33 | 19 / 19 | feasible |
| 3 | {add_replica, enable_retries} | 55,000 | 8.25 | 4.75 / 4.75 | feasible |
| 4 | {faster_instance} | 30,000 | 12 | 6 / 6 | feasible |
| 5 | {add_replica, faster_instance} | 80,000 | 0 | 0 / 0 | feasible |
| 6 | {enable_retries, faster_instance} | 35,000 | 16.5 | 9.5 / 9.5 | feasible |
| 7 | {add_replica, enable_retries, faster_instance} | 85,000 | (0) | — | rejected: over_budget |
| 8 | {shed_load} | 20,000 | 12 | 6 / 6 | feasible |
| 9 | {add_replica, shed_load} | 70,000 | 0 | 0 / 0 | feasible |
| 10 | {enable_retries, shed_load} | 25,000 | 16.5 | 9.5 / 9.5 | feasible |
| 11 | {add_replica, enable_retries, shed_load} | 75,000 | 0 | 0 / 0 | feasible |
| 12 | {faster_instance, shed_load} | 50,000 | 0 | 0 / 0 | feasible |
| 13 | {add_replica, faster_instance, shed_load} | 100,000 | (0) | — | rejected: over_budget |
| 14 | {enable_retries, faster_instance, shed_load} | 55,000 | 0 | 0 / 0 | feasible |
| 15 | all four | 105,000 | (0) | — | rejected: over_budget |

Hand checks: mask 2: loads 10, 4+10+2 = 16, 10+10+5 = 25 -> backlogs 4, 10, 19, sum 33. Mask 3
(capacity 9): loads 10, 1+10+0.5 = 11.5, 2.5+10+1.25 = 13.75 -> backlogs 1, 2.5, 4.75, sum 8.25.

- **Optimum:** `{faster_instance, shed_load}`, J = 0, cost 50,000. Five candidates tie at J = 0;
  key 2 (cost) decides: 50,000 < 55,000 < 70,000 < 75,000 < 80,000.
- **Full ranking:** {faster_instance, shed_load} > {enable_retries, faster_instance, shed_load} >
  {add_replica, shed_load} > {add_replica, enable_retries, shed_load} > {add_replica,
  faster_instance} > {add_replica} > {add_replica, enable_retries} > {shed_load} > {faster_instance}
  > {enable_retries, shed_load} > {enable_retries, faster_instance} > {} > {enable_retries}.
- **Frontier:** {} (0, 24) -> {shed_load} (20,000, 12) -> {faster_instance, shed_load} (50,000, 0).
- **Harmful intervention:** `enable_retries` alone worsens J from 24 to 33 and is ranked last; it
  never appears in the optimum.
- **Budget monotonicity checks (verified):** budget 50,000 -> same optimum (J 0, 50,000; 8 feasible);
  budget 1,000,000 -> same optimum (all 16 feasible).

### 8.2 BM-B — tandem bottleneck (interaction counterexample)

```
load1    = add(prev(backlog1), sub(ref(demand), ref(shed)))
served1  = min(ref(load1), ref(c1))
backlog1 = sub(ref(load1), ref(served1))          state, initial 0
load2    = add(prev(backlog2), ref(served1))
served2  = min(ref(load2), ref(c2))
backlog2 = sub(ref(load2), ref(served2))          state, initial 0
params:    demand 10, c1 6, c2 6, shed 0
objective: maximize sum over ticks of served2  ("requests completed")
budget:    80,000 cents
```

| bit | id | override | cost |
|---|---|---|---|
| 0 | `downstream_capacity` | c2 := 10 | 40,000 |
| 1 | `shed_load` | shed := 2 | 10,000 |
| 2 | `upstream_capacity` | c1 := 10 | 40,000 |

| mask | subset | cost | J (completed) | final backlog1 / backlog2 | status |
|---|---|---|---|---|---|
| 0 | {} | 0 | 18 | 12 / 0 | feasible |
| 1 | {downstream_capacity} | 40,000 | 18 | 12 / 0 | feasible |
| 2 | {shed_load} | 10,000 | 18 | 6 / 0 | feasible |
| 3 | {downstream_capacity, shed_load} | 50,000 | 18 | 6 / 0 | feasible |
| 4 | {upstream_capacity} | 40,000 | 18 | 0 / 12 | feasible |
| 5 | {downstream_capacity, upstream_capacity} | 80,000 | 30 | 0 / 0 | feasible |
| 6 | {shed_load, upstream_capacity} | 50,000 | 18 | 0 / 6 | feasible |
| 7 | all three | 90,000 | (24) | — | rejected: over_budget |

- **Optimum:** `{downstream_capacity, upstream_capacity}`, J = 30, cost 80,000.
- **Ranking:** {downstream, upstream} (30) > {} > {shed_load} > {downstream_capacity} >
  {upstream_capacity} > {downstream_capacity, shed_load} > {shed_load, upstream_capacity} (all 18,
  ordered by cost then ids; `downstream_capacity` < `upstream_capacity` by key 4 at 40,000).
- **Frontier:** {} (0, 18) -> {downstream_capacity, upstream_capacity} (80,000, 30).
- **Tie exercise at budget 40,000 (verified):** feasible {} , {shed_load}, {downstream_capacity},
  {upstream_capacity} all score 18; key 2 selects the baseline `{}` (cost 0). Frontier is the single
  point {} (0, 18). The optimizer must report "Do nothing is best within budget", not an arbitrary
  intervention.

### 8.3 BM-C — tie-break on every key

```
capacity = replicas * perInstance + eA + eB + eC + eD    (replicas 2, perInstance 3, e* = 0)
load, served, backlog as BM-A without retries or shed;  demand 10
objective: minimize final backlog (backlog at t = 3)
budget:    30,000 cents
```

| bit | id | override | cost |
|---|---|---|---|
| 0 | `alpha_extra` | eA := 2 | 30,000 |
| 1 | `beta_extra` | eB := 2 | 30,000 |
| 2 | `delta_extra` | eD := 1 | 15,000 |
| 3 | `gamma_extra` | eC := 1 | 15,000 |

(Declared in the order beta, alpha, gamma, delta to test order invariance.)

| mask | subset | cost | J (final backlog) | backlog series | status |
|---|---|---|---|---|---|
| 0 | {} | 0 | 12 | 4, 8, 12 | feasible |
| 1 | {alpha_extra} | 30,000 | 6 | 2, 4, 6 | feasible |
| 2 | {beta_extra} | 30,000 | 6 | 2, 4, 6 | feasible |
| 3 | {alpha_extra, beta_extra} | 60,000 | (0) | — | over_budget |
| 4 | {delta_extra} | 15,000 | 9 | 3, 6, 9 | feasible |
| 5 | {alpha_extra, delta_extra} | 45,000 | (3) | — | over_budget |
| 6 | {beta_extra, delta_extra} | 45,000 | (3) | — | over_budget |
| 7 | {alpha_extra, beta_extra, delta_extra} | 75,000 | (0) | — | over_budget |
| 8 | {gamma_extra} | 15,000 | 9 | 3, 6, 9 | feasible |
| 9 | {alpha_extra, gamma_extra} | 45,000 | (3) | — | over_budget |
| 10 | {beta_extra, gamma_extra} | 45,000 | (3) | — | over_budget |
| 11 | {alpha_extra, beta_extra, gamma_extra} | 75,000 | (0) | — | over_budget |
| 12 | {delta_extra, gamma_extra} | 30,000 | 6 | 2, 4, 6 | feasible |
| 13 | {alpha_extra, delta_extra, gamma_extra} | 60,000 | (0) | — | over_budget |
| 14 | {beta_extra, delta_extra, gamma_extra} | 60,000 | (0) | — | over_budget |
| 15 | all four | 90,000 | (0) | — | over_budget |

- **Optimum:** `{alpha_extra}` (J 6, 30,000) via keys 3 then 4 (section 3.4).
- **Ranking:** {alpha_extra} > {beta_extra} > {delta_extra, gamma_extra} > {delta_extra} >
  {gamma_extra} > {}.
- **Frontier:** {} (0, 12) -> {delta_extra} (15,000, 9; equivalent: {gamma_extra}) ->
  {alpha_extra} (30,000, 6; equivalents: {beta_extra}, {delta_extra, gamma_extra}).
- Verified: same optimum when declaration order is reversed.

### 8.4 BM-D — metric bound and a rejected baseline

BM-A model and interventions, **budget 60,000**, bound **max over ticks of backlog <= 5**,
objective unchanged (minimize request-ticks).

| mask | subset | cost | J | max backlog | status |
|---|---|---|---|---|---|
| 0 | {} | 0 | 24 | 12 | rejected: bound_violated |
| 1 | {add_replica} | 50,000 | 6 | 3 | feasible |
| 2 | {enable_retries} | 5,000 | 33 | 19 | rejected: bound_violated |
| 3 | {add_replica, enable_retries} | 55,000 | 8.25 | 4.75 | feasible |
| 4 | {faster_instance} | 30,000 | 12 | 6 | rejected: bound_violated |
| 5 | {add_replica, faster_instance} | 80,000 | — | — | rejected: over_budget |
| 6 | {enable_retries, faster_instance} | 35,000 | 16.5 | 9.5 | rejected: bound_violated |
| 7 | {add_replica, enable_retries, faster_instance} | 85,000 | — | — | rejected: over_budget |
| 8 | {shed_load} | 20,000 | 12 | 6 | rejected: bound_violated |
| 9 | {add_replica, shed_load} | 70,000 | — | — | rejected: over_budget |
| 10 | {enable_retries, shed_load} | 25,000 | 16.5 | 9.5 | rejected: bound_violated |
| 11 | {add_replica, enable_retries, shed_load} | 75,000 | — | — | rejected: over_budget |
| 12 | {faster_instance, shed_load} | 50,000 | 0 | 0 | feasible |
| 13 | {add_replica, faster_instance, shed_load} | 100,000 | — | — | rejected: over_budget |
| 14 | {enable_retries, faster_instance, shed_load} | 55,000 | 0 | 0 | feasible |
| 15 | all four | 105,000 | — | — | rejected: over_budget |

- **Optimum:** `{faster_instance, shed_load}`, J = 0, cost 50,000.
- **Ranking:** {faster_instance, shed_load} > {enable_retries, faster_instance, shed_load} >
  {add_replica} > {add_replica, enable_retries}.
- **Frontier:** the single point {faster_instance, shed_load} (50,000, 0) — {add_replica} has the
  same cost and a worse score, so it is dominated. The baseline is displayed as rejected.

### 8.5 Acceptance criteria

- AC-8.1: each benchmark is a fixture model in `src/examples/` (or test fixtures) expressed in the
  engine DSL, and the optimizer reproduces every table row (status, cost, J where simulated),
  optimum, ranking and frontier above.
- AC-8.2: with `R = 1` the optimizer's simulate count equals the number of rows not rejected as
  `over_budget`: BM-A 13, BM-B 7, BM-C 6, BM-D 10 (bound-violating rows are simulated, then
  rejected).
- AC-8.3: BM-B at budget 40,000 returns the baseline as best.

---

## 9. Property-test catalogue (fast-check)

**Generator** (`arbInstance`): model = single-stage (BM-A form) or tandem (BM-B form); parameters
small integers (demand 0..20, capacities 0..20, shed 0..5, retryRate in {0, 0.5}); `H` 1..6;
`n` 0..6 on/off interventions with unique ids drawn from a small alphabet, each overriding a
distinct parameter with a value in its range; costs integers 0..100,000; budget 0..300,000;
optional bound on max backlog. The **reference** is an independent, deliberately naive brute force
(separate file, no shared ranking or Pareto code) that simulates every subset and sorts with the
spec's keys.

| ID | Property |
|---|---|
| P1 Feasible result | if `best` exists: `best.cost <= budget`, all bounds hold, status `feasible`. |
| P2 Matches brute force | `best` (selection, cost, quantised score) equals the reference's; if the reference has no feasible candidate, `best === null`. |
| P3 Order invariance | permuting the declared interventions (`fc.shuffledSubarray` of full length or a permutation arbitrary) yields a deep-equal result (ids, ranking, frontier). |
| P4 No negative cost | any intervention with negative or non-integer cost makes the call return `invalid` with a diagnostic; `best` never contains a negative-cost intervention. |
| P5 Budget monotonicity | for `B1 <= B2`, `s(best(B2)) <= s(best(B1))` (normalised score never worsens). Holds because the feasible set only grows. |
| P6 Frontier non-dominated | no frontier point dominates another; cost strictly increases and score strictly improves along it. |
| P7 Frontier complete | every feasible candidate is dominated by or equivalent to a frontier point; `best` lies on the frontier. |
| P8 Total accounting | `table.length == prod(k_i+1)`; each row has exactly one status; every rejected row has a reason; row 0 is the baseline. |
| P9 Determinism | two calls with identical input are deep-equal; chunk sizes 1 and 64 give deep-equal results. |
| P10 Useless intervention | adding an intervention whose override equals the parameter's current value (no effect), with any cost >= 0, never changes `best`. |
| P11 Cap refusal | `n >= 13` on/off -> `status: "refused"`, code `OPTIMIZER_CANDIDATE_CAP`, no `best`, simulate never called. |
| P12 Cost exactness | each row's cost equals the integer sum of its selected costs; `Number.isSafeInteger(cost)`. |
| P13 Order relation | `compareCandidates` is antisymmetric, transitive and total on generated candidates. |
| P14 CRN consistency | (MC mode) a candidate's per-run outputs equal a standalone MC evaluation with the same seeds; re-running with the same seed is identical. |

Run P2, P3, P5 with at least 200 cases each (`fc.assert(..., { numRuns: 200, seed })`, seed logged
so failures replay).

---

## 10. Open questions

1. `MAX_WORK` default (5 x 10^7) is not measured; needs a timing run on the real engine in a browser.
2. Bound statistic under Monte Carlo: same statistic as the objective (proposed default) or "every
   run"? Product decision.
3. Should level grids ship in P0, or only on/off interventions? The spec supports both; on/off alone
   is enough for G5.
4. Conflicting overrides: reject at model validation (recommended) or only per candidate?
5. Quantile definition must be the single one used by the MC report (owned by the stats module).

---

## 11. References

Classification: primary scientific source / textbook / official technical documentation /
lecture notes. Only items opened in this session are marked VERIFIED, and they support only what is
stated next to them.

1. **[VERIFIED - opened 2026-12-04]** Martello, S. and Toth, P. *Knapsack Problems: Algorithms and
   Computer Implementations.* John Wiley & Sons, 1990. ACM Digital Library record:
   https://dl.acm.org/doi/abs/10.5555/98124 — **textbook** (bibliographic record only was opened,
   not the text). Supports: the existence and bibliographic details of the standard knapsack
   reference cited in 1.4. The additivity assumption of 0/1 knapsack stated in 1.4 is standard but
   was not checked against the book text in this session: **[UNVERIFIED - from memory]**.
2. **[VERIFIED - opened 2026-12-04]** Resing, J. (TU Eindhoven), course 2S540 lecture notes,
   "7 Variance Reduction Techniques": https://resing.win.tue.nl/2S540/week6.pdf — **lecture notes
   (university teaching material)**. Supports: CRN definition; `Var(X - Y) = Var(X) + Var(Y) -
   2 Cov(X, Y)`; positive correlation from common random numbers lowers comparison variance; the
   synchronisation problem and the remedies "separate random number streams for different random
   variables" and "generate in the same order" (used in 6.2).
3. **[VERIFIED - opened 2026-12-04]** Harchol-Balter, M. *Performance Modeling and Design of
   Computer Systems: Queueing Theory in Action.* Cambridge University Press, 2013. Book page:
   https://www.cs.cmu.edu/~harchol/PerformanceModeling/book.html — **textbook** (book page only).
   Supports: an authoritative queueing-theory text for readers of section 7. Specific formulas
   (M/M/c, Erlang-C conditions such as `rho < 1` and Poisson/exponential assumptions) are cited from
   general knowledge: **[UNVERIFIED - from memory]**.
4. **[UNVERIFIED - from memory]** Law, A. M. *Simulation Modeling and Analysis* (McGraw-Hill,
   several editions) — textbook treatment of common random numbers and comparing alternative
   system configurations. Not opened in this session.
5. **[UNVERIFIED - from memory]** Fu, M. C. (ed.) *Handbook of Simulation Optimization*
   (Springer, 2015) — survey of simulation optimisation, including ranking and selection. Not opened
   in this session.

The fluid-queue relations in 7.1 and 7.2 are derived directly from the engine equations and checked
numerically by the scratch script; they do not depend on an external source.
