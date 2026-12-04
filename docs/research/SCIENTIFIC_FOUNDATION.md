# Scientific foundation (R1)

**Status:** binding scientific contract for the computational core, 4 Dec 2026.
**Precedence:** where this document differs from any other file in `docs/research/`, this document
wins. It was written after the independent audit (`SCIENTIFIC_AUDIT.md`) and resolves the conflicts
the audit found. The specialist documents were not edited after the audit; their known errata are
listed in section 6.

All roles named here are AI-simulated specialist roles, not human credentials.

## 1. What Butterfly Effect is, scientifically

A **deterministic, discrete-time, equation-based scenario simulator** with three analysis layers on
top: seeded Monte Carlo over uncertain parameters, one-at-a-time sensitivity ranking, and exhaustive
budget-constrained search over a small set of interventions.

What it is not:

- **Not a predictor.** Every output is conditional on the equations and parameter values written in
  the model. No model here is calibrated against real data.
- **Not causal inference.** A graph edge means "this variable's equation refers to that variable".
  An intervention is a what-if override inside the model. Neither is evidence about the real world.
- **Not chaos theory.** The name is a metaphor. The engine makes no claim about sensitive dependence
  on initial conditions. The one oscillating example (a circuit breaker) is a simple period-2
  threshold cycle.
- **Not a queueing-theory calculator.** Queues are deterministic fluid approximations (fractional
  items are allowed). No steady-state M/M/c or Erlang results are computed or claimed.
- **Not a global optimiser.** The optimiser reports the best candidate among those it enumerated,
  for the stated seed and run count.

## 2. Documents and their authority

| Document | Role | Normative for |
|---|---|---|
| `SCIENTIFIC_FOUNDATION.md` (this file) | Consolidation and conflict resolution | Everything, by precedence |
| `MATHEMATICAL_SPECIFICATION.md` | Applied mathematics | Model schema (its section 11), tick semantics, evaluation order, error codes, benchmarks A to D |
| `STATISTICAL_METHODS.md` | Statistics | Random streams, distributions, quantiles, Monte Carlo, breach probability, sensitivity |
| `OPTIMIZATION_METHODS.md` | Operations research | Enumeration, feasibility, tie-break, Pareto frontier, benchmarks BM-A to BM-D |
| `ECOMMERCE_MODEL.md` | Domain | Primary demo scenario (content, not JSON spelling) |
| `HEALTHCARE_MODEL.md` | Domain | Second example scenario (content, not JSON spelling) |
| `VERIFICATION_BENCHMARKS.md` | Consolidation | The list of expected values tests must reproduce |
| `SCIENTIFIC_AUDIT.md` | Independent audit | Evidence; findings C1 to C5 and M1 to M13 |
| `REFERENCE_LIBRARY.md` | Sources | Which references were actually opened |

## 3. Binding resolutions

These settle every point where the specialist documents disagreed or left a choice open.

### 3.1 Model language and evaluation
1. **Schema spelling** is exactly that of `MATHEMATICAL_SPECIFICATION.md` section 11. No aliases.
   Note `clamp` takes `(lo, x, hi)` in that order, comparison operators are `lt le gt ge eq ne`,
   and expressions use the field `expr`.
2. **Ticks** run t = 1..H. A state's reported value at tick t is its end-of-tick level. `ref(x)`
   reads the current tick (for a state, the end-of-tick value). `prev(x)` is allowed on **state
   variables only**, looks back exactly one tick, and returns `initial` at t = 1.
3. **Delays** in P0 are chains of state variables. A lagged `prev(x, k)` is P1.
4. The `time` leaf (current tick number) **is in P0**. Models may also use a counter state.
5. **Order of evaluation** is Kahn's topological sort over current-tick references, ties broken by
   smallest id using plain character-code comparison. A cycle through current-tick references is
   rejected and the error names the cycle. Results must not depend on declaration order.
6. `if` is **lazy** (only the taken branch is evaluated). Comparisons are **exact** and return 1 or
   0. A condition is true when it is not 0.
7. Division by zero raises `E_DIV_ZERO`. Any non-finite value raises `E_NON_FINITE`. The engine
   never clamps silently: out-of-bounds parameter or intervention values are rejected; out-of-bounds
   computed values raise the warning `W_BOUND_VIOLATION` and the run continues.
8. `timeStep` is a label. The engine never multiplies by it; all flows are per tick.
9. **One error registry**, the one in `MATHEMATICAL_SPECIFICATION.md` section 5.2, extended with the
   optimiser and statistics codes. Codes are stable identifiers; messages are looked up by code.
10. **Fingerprint:** SHA-256 of the canonical JSON (RFC 8785) of the model. It must not depend on
    object key order. A label-only edit does change it.

### 3.2 Interventions
11. An intervention overrides one parameter, before anything that depends on it is evaluated, for
    ticks `start ≤ t ≤ min(H, start + duration − 1)`. Defaults: start 1, duration to the horizon.
12. `costCents` is a non-negative integer, counted **once**, against the budget only. It never
    enters model variables. Running costs are modelled through the parameters themselves.
13. Several interventions may target the same parameter in a model. A **selection** that contains
    two with overlapping windows on one parameter is rejected as a conflict; the model itself is
    valid. (This reverses the load-time rejection in the mathematical specification; audit C1.)
14. Interventions are on/off in P0. A "level" is expressed as several interventions on one
    parameter. Level grids are P1.

### 3.3 Uncertainty
15. **Random streams** are the counter-based scheme `fmix32-chain-v1` in `STATISTICAL_METHODS.md`
    section 1, implemented exactly, with every known-answer vector pinned in tests. Results record
    `rngVersion`. No `Math.random`. Not cryptographic.
16. P0 samples **once per run** per parameter. Per-tick resampling is P1.
17. A distribution with `min ≥ max` is rejected (use `fixed`). Triangular needs
    `min ≤ mode ≤ max`.
18. **A single deterministic run** uses: the value for `fixed`, the midpoint for `uniform`, the mode
    for `triangular`. This is the "nominal" value. (Audit M1.)
19. Every random parameter is always drawn, even when an intervention overrides it for part of the
    run; the draw is used outside the window. This keeps common random numbers valid. (Audit M3.)
20. **Common random numbers:** baseline and every scenario or candidate use the same
    (seed, run, variable, tick) keys, so they see identical draws.
21. **Quantiles** are Hyndman and Fan type 7 with integer percents, everywhere including the
    optimiser. Reported p05 ≤ p50 ≤ p95.
22. **Failed runs** in a Monte Carlo study are excluded from statistics and counted in the result.
    Runs with only `W_BOUND_VIOLATION` are kept and flagged.
23. **Breach probability** is k / N_valid for a threshold that states its operator (`gt`, `ge`,
    `lt` or `le`), variable and aggregate. The threshold belongs to the study configuration, not the
    model. Wilson interval: lower is exactly 0 when k = 0 and upper exactly 1 when k = n, as explicit
    special cases. (Audit C2.)
24. **Wording:** "simulated 5th to 95th percentile range under the model's assumptions". Never
    "confidence interval", "prediction" or "forecast" for the output spread.

### 3.4 Optimisation
25. An optimiser call names **one** objective id. Candidates are subsets of interventions,
    enumerated in a fixed order over interventions sorted by id; the empty set (do nothing) is
    always candidate 0 and always reported.
26. Over-budget and conflicting candidates are rejected before simulation. A candidate is also
    rejected on any `E_*` error or `W_BOUND_VIOLATION`, or a violated metric bound. **Other warnings
    never reject.** (Audit C5.) Every rejected candidate is returned with one reason code.
27. Under uncertainty a candidate is scored by the mean of the objective over valid runs, and a
    metric bound is judged on that same statistic. One failed run rejects the candidate.
28. **Tie-break:** objective rounded to an integer key `round(J / 1e-6)`, then lower cost, then
    fewer interventions, then the sorted id list compared by character code.
29. **Caps:** at most 4096 candidates (12 on/off interventions) and
    candidates × runs × horizon × AST nodes ≤ 5×10^7. *(As built, 4 Dec 2026, director-authorised
    security correction: "AST nodes" is replaced by work per tick = max(AST nodes, variables, 8),
    which equals the node count for ordinary models; a model has at most 32 objectives and 32
    constraints, and a study or search at most 200,000 simulated runs. Reason and measurements: `docs/ENGINE_HANDOVER.md`.)* Above a cap the optimiser refuses with a
    diagnostic; it never samples silently. The work cap is an **unmeasured assumption** to be timed
    on the real engine.
30. The result includes the Pareto frontier on (cost, objective) and, under uncertainty, the paired
    difference and its standard error between the winner and the runner-up.

### 3.5 Numbers and money
31. Only costs and budgets are integer cents. Model quantities are plain floating-point numbers and
    are compared raw. Rounding is for display only, half away from zero.
32. Test tolerances: integer benchmarks use exact equality; floating-point identities use
    `1e-9 × max(1, Σ|inputs|)`.

### 3.6 Clarifications added in S1 (4 Dec 2026)

Gaps found while reconciling the Kiro specification. They add detail to the 32 resolutions above
and change none of them.

- **S1-a (item 22).** A Monte Carlo study with zero valid runs in any scenario fails with the code
  `E_NO_VALID_RUNS` and the per-code failure counts. It never returns NaN or empty statistics.
- **S1-b (item 29).** In the work cap, "candidates" means candidates that reach simulation, after
  the budget and conflict checks. The 4096 limit applies to enumerated candidates and overrides the
  1024 in `MATHEMATICAL_SPECIFICATION.md` section 9.
- **S1-c (item 9).** Statistics and optimiser failures use the same `E_*` naming as the
  mathematical specification: `E_INVALID_SEED`, `E_INVALID_RUNS`, `E_STREAM_COLLISION`,
  `E_OBJECTIVE_SCALE`, `E_NO_VALID_RUNS`, `E_CANCELLED`, and `E_LIMIT_EXCEEDED` with the limit
  named (`optimizerCandidates`, `optimizerWork`). The design document holds the full registry.
- **S1-d (item 17).** Any worked example or property in the specialist documents that uses
  `min = max` (for example `triangular(5,5,5)`) is superseded: the test expects a rejection. A
  triangular mode equal to `min` or `max` remains valid.
- **S1-e (item 9, run count).** The public Monte Carlo entry point accepts N from 100 to 1000. The
  small-N worked examples (N = 10) are tested through the statistics functions directly. Under
  uncertainty the optimiser uses the same N range; a deterministic optimiser call uses nominal
  values and one run.
- **S1-f (item 27, 30).** Scoring is by the mean only. A quantile score and a fresh-seed recheck of
  the top candidates, described as options in `OPTIMIZATION_METHODS.md`, are not required in P0.
- **S1-g (item 25).** An optimiser call may name the subset of the model's interventions to search.
  A model may declare up to 32; at most 12 can be enumerated in one call.
- **S1-h (item 10).** Before hashing, `variables` and `interventions` are sorted by id, as in
  `MATHEMATICAL_SPECIFICATION.md` section 7.3. Benchmark fixture ids are written in the id pattern
  `^[a-z][a-z0-9_]{0,63}$` (snake case).

## 4. Selected primary scenario

**Primary competition scenario: the fictional Halloween flash-sale shop** (`ECOMMERCE_MODEL.md`).

Reasons: it fits the event theme; it exercises every engine feature (diminishing returns, a
balancing feedback loop through delivery lead time, a stock constraint with delayed restock, a
fulfilment queue, money); it contains a verified **negative result** (doubling advertising for 14
days lowers cumulative profit from 626,964 to 487,954 cents) and a verified **interaction** (peak
advertising alone +3,771, temporary pickers alone −42,240, both together +59,626); and the audit
confirmed by exhaustive search of all 76 feasible subsets that the documented best pair is the
optimum.

This departs from `BUILD_HANDOFF.md` section 1, which names software dependency resilience as the
principal domain. The service-capacity queue remains the **verification fixture** (benchmarks A to
D and BM-A to BM-D are all built on it) and the simplest model a user can load. The clinic model is
the **second example** (P1). The decision is recorded as ADR-008 and is the project director's to
overturn.

Work the ecommerce model needs before it is loaded by the engine (milestone C1, ecommerce
specialist, then re-audited):
- Convert its JSON to the normative schema (audit C4).
- Rewrite `receipts` as an "on or after arrival" test so a sampled lead time works (audit M2).
- Reduce what the graph shows by default: 49 variables is too many to read; show the 25
  non-parameter nodes and reveal parameters on demand.
- Its Monte Carlo table was produced with a private generator and must be **regenerated with the
  engine** before any such number is shown or quoted.

## 5. Scientific assumptions (shared register)

| # | Assumption | Consequence if wrong |
|---|---|---|
| A1 | Time is discrete; everything within a tick happens "at once" in dependency order | Sub-tick dynamics are invisible; results depend on the tick size chosen by the modeller |
| A2 | Queues are fluid: fractional items, first-come order irrelevant | Small-count behaviour and waiting-time distributions are not represented |
| A3 | Unserved work waits (backlog) unless the model explicitly removes it | Backlog must not be summed as unique lost work; lost work needs its own variable |
| A4 | Uncertain parameters are independent and drawn once per run | Correlated or time-varying uncertainty is not represented in P0 |
| A5 | Uniform and triangular shapes are modeller's choices, not fitted distributions | Percentile ranges describe the assumption, not the world |
| A6 | Interventions change one parameter and nothing else | Side effects must be modelled explicitly as further equations |
| A7 | All model numbers are illustrative | No result transfers to a real business or clinic |
| A8 | One-at-a-time sensitivity is local and ignores interactions | It must not be called global sensitivity analysis |

## 6. Known errata in the specialist documents

Not edited after the audit; the resolutions above apply.

| Document | Erratum | Resolution |
|---|---|---|
| Mathematical spec | Rejects overlapping same-parameter interventions at load | 3.2 item 13 |
| Mathematical spec | Unused-variable warning could reject optimiser candidates when read with the optimiser spec | 3.4 item 26 |
| Statistical methods | Wilson bounds claimed exact at k = 0 and k = n; they are not without a special case | 3.3 item 23 |
| Statistical methods | Says an overridden random parameter is not read | 3.3 item 19 |
| Statistical methods | Allows per-tick resampling | P1; 3.3 item 16 |
| Optimisation methods | Own seed derivation and split error codes; level grids without schema support | 3.3 item 20, 3.1 item 9, 3.2 item 14 |
| Ecommerce model | JSON not in normative spelling; `restock_lead` compared with exact equality; Monte Carlo table from a private generator | Section 4 |
| Healthcare model | JSON not in normative spelling; "best pair" is not the optimum for patient-hours waiting (the triple clinician + room + turnover gives 6.20 at 54,000 cents against the pair's 9.20); Monte Carlo table from a private generator | Use the audit's values in `VERIFICATION_BENCHMARKS.md` |

## 7. Unresolved questions

1. **Work cap:** 5×10^7 is a guess. Needs a browser timing run on the real engine (C2).
2. **Cross-browser bit-identity** of results is expected (integer random streams, basic arithmetic
   only) but not verified.
3. **Fingerprint test vector:** none exists yet; the first implementation must publish one.
4. **Share of failed runs** above which a Monte Carlo study should be marked unreliable: proposed
   warning at any, failure above 5%. Not decided.
5. **Sensitivity on a random parameter:** constant override (proposed) or a shift of the whole
   distribution. P1 decision.
6. **Reference verification:** most textbook references were not opened (see
   `REFERENCE_LIBRARY.md`).
7. **Primary scenario:** confirm ecommerce over software dependency resilience (section 4).

## 8. Research findings in brief

- A queue written as `load = prev(backlog) + demand; served = min(load, capacity);
  backlog = load − served` satisfies arrivals = served + final backlog − initial backlog exactly,
  which gives a property test that needs no reference implementation.
- Interventions interact through `min`: in a two-stage queue, raising either stage alone adds
  nothing and raising both adds 12 completions. Additive shortcuts (knapsack, greedy) are therefore
  invalid, and exhaustive enumeration with a hard cap is the honest method at this size.
- "Equal within a tolerance" is not transitive, so ties are broken on a rounded integer key.
- A chained mulberry32 design produced about 23,800 duplicate keys per 100,000 draws in the
  statistics agent's test, against about 1 expected, and was replaced by a bijective finalizer
  chain. Keyed, order-independent streams are what make common random numbers valid by construction.
- Delay produces overshoot: in benchmark B the autoscaler reaches 7 replicas where 5 suffice.
- In both domain models some plausible interventions do nothing or do harm (a triage nurse when
  consultation is the bottleneck; doubled advertising without fulfilment capacity). These are the
  cases the product exists to reveal.
