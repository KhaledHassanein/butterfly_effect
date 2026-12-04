# Verification benchmarks

The expected values the engine's tests must reproduce. Each was computed twice on 4 Dec 2026 by
two separate AI agents with separate scripts: first by the specialist who wrote the source
document, then by the independent auditor, who recomputed from the printed equations without
reading the specialist's scripts. "Audit" below is the auditor's result.

These are **synthetic fixtures**. They show that the code computes what the equations say; they
say nothing about the real world. The full definitions (equations, JSON, complete tables) are in
the source sections; this file is the index and the list of headline values.

Tolerances: integer-valued results use exact equality; floating-point identities use
`1e-9 × max(1, Σ|inputs|)`.

## 1. Deterministic engine

Source: `MATHEMATICAL_SPECIFICATION.md`.

| ID | Benchmark | Expected | Source | Audit |
|---|---|---|---|---|
| A1 | Queue: demand 10, capacity 6, initial backlog 0, 3 ticks | backlog 4, 8, 12; served 6, 6, 6; load 10, 14, 18 | §11.1 | Match |
| A2 | Same, capacity 10 | backlog 0, 0, 0; served 10, 10, 10 | §11.1 | Match |
| A3 | A1 with capacity 10 at tick 2 only | backlog 4, 4, 8 | §8.2 | Match |
| A4 | Conservation on A1 | arrivals 30 = served 18 + final backlog 12 | §4.2 | Match |
| A5 | Backlog-time on A1 | 24 request-ticks | §4.2 | Match |
| A6 | Drain: backlog 12, demand 6, capacity 10 | backlog 8, 4, 0 | `OPTIMIZATION_METHODS.md` §7 | Match |
| B | Delayed autoscaling (delay chain, balancing loop) | backlog 4, 8, 8, 4, 0, …; replicas 3, 5, 7, … (overshoot to 7 where 5 suffice) | §3.2, §11.2 | Match |
| C | Retry storm (reinforcing loop) | failed 2, 6, 14, 30 | §6.2 | Match |
| CB | Circuit breaker (threshold) | alternates with period 2 | §6.3 | Match |
| D | Goal-seeking autoscaler (balancing loop) | replicas 6, 8, 9, 9.5 | §6.4 | Match |
| CY | Cycle through current-tick references | rejected with `E_CYCLE`, cycle named, e.g. `["a","c","b","a"]` | §2 | Match |

A1 and A2 are the mandatory benchmark from `BUILD_HANDOFF.md` (gate G2) and are unchanged.

## 2. Random streams and statistics

Source: `STATISTICAL_METHODS.md`. All 34 known-answer vectors were reproduced exactly by the audit.

| ID | Benchmark | Expected | Source |
|---|---|---|---|
| S1 | `fmix32` | 0 → 0; 1 → 1364076727; 0xDEADBEEF → 233162409; 4294967295 → 2180083513 | §1.5 |
| S2 | `fnv1a32` | "demand" → 2479221182; "capacity" → 1780010889; "a" → 3826002220 | §1.5 |
| S3 | `drawU32(seed 0, run 0..4, "demand", tick 0)` | 3121054510, 2017174268, 3447239410, 3588127428, 2684730913 | §1.5 |
| S4 | `drawU32(seed 42, run 0..4, "demand", tick 0)` | 1947575451, 2080199671, 344190911, 4017179028, 1055688893 | §1.5 |
| S5 | `drawU32(seed 123456789, run 0..4, "demand", tick 0)` | 25550166, 508832561, 3107877193, 3888059163, 2901123148 | §1.5 |
| S6 | `drawU32(seed 42, run 0, "demand", tick 1..3)` | 4171292347, 1264100193, 3452470608 | §1.5 |
| S7 | Type 7 quantiles on the 10-value sample | p05 1.035; p50 5.1; p95 9.125 | §6 |
| S8 | Wilson interval, 12 breaches in 100 | [0.0700, 0.1981] | §7 |
| S9 | Wilson edge cases | k = 0 gives lower exactly 0; k = n gives upper exactly 1 (explicit special case; audit C2) | Foundation 3.3 |
| S10 | One-at-a-time sensitivity on the queue, ±10% | demand: swing 6.0, elasticity +2.5; capacity: swing 3.6, elasticity −1.5 | §9 |
| S11 | Uniform and triangular inverse-CDF worked examples, including degenerate modes | as printed | §3 |

The remaining vectors (the `u` values for each draw) are in §1.5 and are part of the required set.

## 3. Optimiser

Source: `OPTIMIZATION_METHODS.md` §8. Every row of every candidate table, the optimum, the ranking
and the frontier were reproduced by the audit, including the number of candidates actually
simulated (13, 7, 6 and 10).

| ID | Problem | Expected optimum | Notes |
|---|---|---|---|
| BM-A | Single-stage queue, minimise backlog-time over 3 ticks, budget 80,000 | {faster_instance, shed_load}, objective 0, cost 50,000 | Five subsets tie at 0; cost decides. Frontier: {} (0 cents, 24) → {shed_load} (20,000, 12) → {faster_instance, shed_load} (50,000, 0). `enable_retries` alone is worse than doing nothing (33) |
| BM-B | Two-stage queue, maximise completions, budget 80,000 | {downstream, upstream}, 30 completions, cost 80,000 | Either alone adds 0; both add 12. At budget 40,000 four candidates tie at 18 and the empty set wins on cost |
| BM-C | Pure tie case, budget 30,000 | {alpha_extra} | Three subsets tie on objective 6 and cost 30,000; fewer interventions, then id order, decide. Same result with declaration order reversed |
| BM-D | BM-A with max backlog ≤ 5, budget 60,000 | {faster_instance, shed_load} | The empty set is rejected for violating the bound; the frontier is one point |

## 4. Domain models

Deterministic values only. They become engine tests once the model JSON has been converted to the
normative schema (milestone C1). Each model's Monte Carlo table was produced by a private random
generator and is **not** a benchmark; it must be regenerated with the engine.

### 4.1 Ecommerce flash sale (primary scenario)

Source: `ECOMMERCE_MODEL.md` §7. Horizon 14 ticks, nominal parameter values, budget 300,000 cents.
The audit ran the printed JSON with its own evaluator and matched every table, all 12 scenario
summaries and both conservation identities.

| Scenario | Cumulative profit (cents) | Max backlog (orders) |
|---|---|---|
| Baseline | 626,964 | 31.2 |
| Advertising doubled for 14 days (negative result) | 487,954 | 86.1 |
| 20% discount alone | 577,267 | — |
| Peak advertising alone | 630,735 (+3,771) | — |
| Temporary pickers alone | 584,724 (−42,240) | — |
| Peak advertising + temporary pickers (optimum of all 76 feasible subsets) | 686,590 (+59,626), cost 100,000 | 1.7 |

Other checks: tick 1 profit 33,890; cumulative profit after tick 2, 67,920; stock identity
250 + 300 = 459.2 + 90.8.

### 4.2 Walk-in clinic (second example)

Source: `HEALTHCARE_MODEL.md` §7, corrected by audit finding C3. Horizon 12 ticks, nominal values,
budget 60,000 cents. Operational metrics only.

| Scenario | Patient-hours waiting | Left without being seen | Peak waiting |
|---|---|---|---|
| Baseline | 65.11 | 2.33 | 11.12 |
| Triage nurse alone (not the bottleneck) | 65.11 | 2.33 | 11.12 |
| Clinician alone | 59.16 | — | — |
| Extra room alone | 65.11 | — | — |
| Clinician + extra room (42,000) | 9.20 | 0.00 | 3.40 |
| Clinician + extra room + faster turnover (54,000) | **6.20** | — | — |

Expected optimiser results: for **patient-hours waiting**, the triple at 54,000 cents (6.20). For
**left without being seen** and **peak waiting**, the pair at 42,000 cents. The source document's
statement that the pair is best for patient-hours waiting is wrong.

## 5. Property tests (no fixed expected value)

Catalogues: `MATHEMATICAL_SPECIFICATION.md` §10, `STATISTICAL_METHODS.md` §10 (15 properties),
`OPTIMIZATION_METHODS.md` §9 (14 properties). The audit read these but did not run them. The
minimum set for the first implementation:

1. Same model and seed give identical output, for any chunk size.
2. Output does not depend on the declaration order of variables or interventions.
3. Queue conservation: arrivals = served + final backlog − initial backlog.
4. An intervention that sets a parameter to its existing value changes nothing.
5. Samples lie within [min, max]; a `fixed` distribution gives zero spread.
6. Adding an unrelated random parameter does not change another parameter's draws.
7. Quantiles are ordered: p05 ≤ p50 ≤ p95.
8. The optimiser's result is feasible and equals a naive brute-force reference on random small
   instances.
9. Raising the budget never worsens the best objective.
10. Frontier points are mutually non-dominated.

## 6. Not verified

- Property-test catalogues were not executed.
- Domain-model Monte Carlo figures (private generators).
- A fingerprint test vector (none exists yet).
- Bit-identical results across browsers.
- The optimiser's work cap (performance not measured).
- The statistics document's seed-to-seed variation figures and its measurements of the rejected
  mulberry32 design.
