# Engine optimiser audit (independent)

**Role:** independent mathematical auditor, an AI-simulated specialist role, not a human credential
or a licensed opinion. **Date:** 4 Dec 2026. **Branch / tree:** `claude/core-completion`, working
tree (uncommitted files `src/core/enumerate.ts`, `rank.ts`, `optimize.ts`, `optimize-eval.ts` and
their tests). The auditor did not write this code and fixed nothing.

**Contract read:** `docs/research/SCIENTIFIC_FOUNDATION.md` (F25 to F31, S1-a to S1-h),
`docs/research/VERIFICATION_BENCHMARKS.md` §3, `docs/research/OPTIMIZATION_METHODS.md` (OPT) §1 to
§9, `.kiro/specs/computational-core/requirements.md` R10, `design.md` §3.6, §4 to §6.

**Method.** (1) Line-by-line reading of the four modules. (2) An independent plain-JavaScript brute
force (scratch file, outside the repo) that iterates the OPT §8 equations typed from the document,
enumerates every subset, ranks with the F28 keys and computes the Pareto set by the O(N²) definition
(no engine or optimiser code imported). (3) A temporary Vitest probe (`zz-audit-probe-tmp.test.ts`,
deleted after the run) that counted `simulate` calls through a module mock and exercised edge cases.
(4) The four optimiser test files run in PowerShell: 4 files, 54 tests passed.

All results are conditional on the model's stated assumptions. They are synthetic fixtures: they show
the code computes what the equations say, nothing about any real system.

## 1. Findings

| Id | Severity | Location | What is wrong | Evidence | Suggested fix |
|---|---|---|---|---|---|
| OA-1 | major | `src/core/optimize-eval.ts:200-209` (`compareRunnerUp`) | `distinguishable` is true whenever the 1.96·SE interval excludes 0, even when (a) the difference is floating-point noise far below the 1e-6 ranking resolution, or (b) the winner won on cost and its mean is *worse* than the runner-up's. The flag carries no sign or "decided by" information, so a UI that says "the winner is distinguishably better" would state something false. | Probe, uncertainty seed 3, R = 100. Overrides `0.1 + 0.2` vs `0.3` (equal score keys 767784): `meanDifference` 1.11e-17, SE 2.2e-18, `distinguishable: true`. Minimise, `cheap` (J 0.3000004, 0 cents) vs `dear` (J 0.2999996, 10 cents), same key 300000: winner `cheap`, D = +8.0e-7 every run, sd 0, `distinguishable: true` although the runner-up has the better mean. | Report `distinguishable` only when the two score keys differ (or when abs(mean D) is at least the 1e-6 resolution and the interval excludes 0); add the deciding key (`objective` / `cost` / `count` / `ids`) and the sign relative to the direction ("winner better" / "winner worse"). Add tests for both probe cases and for the identical-candidate case. |
| OA-2 | minor | `src/core/rank.ts:51-54` | Quantise first, negate second: maximising J and minimising −J are not the same problem at exact half-resolution points. `Math.round` puts x.5 up, so after negation the maximise buckets close on the other side. This follows OPT §3.1 literally (`s = -q(J)`), so the code matches the spec and the asymmetry sits in the spec. Order is never inverted; only which near-ties merge, and so which candidate wins, changes. | Probe: two candidates with J = 0.5e-6 and 1.4e-6. Maximise J: keys −1, −1 (tie), winner `a_lo` (smaller J) by id. Minimise −J: keys 0, −1, winner `b_hi`. Script: 99 of the 101 values (k + 0.5)·1e-6, k = −50..50, give an exact .5 after division, so the case is reachable with ordinary decimal inputs. | Director decision. Either keep the spec and document the half-boundary rule in DECISIONS.md, or quantise the sign-normalised value (`Math.round(d·J / 1e-6)`, d = ±1) so both formulations agree, and amend OPT §3.1 / F28 wording. |
| OA-3 | minor | `src/core/optimize.ts:156-159`, `optimize-eval.ts:197-198` | The runner-up comparison re-simulates 2·R runs inside `finish()`, i.e. inside the final `result()` call. That work is outside the work cap and outside chunked progress, so the last call blocks for 2R simulations. With N_eval = 2 the real work is up to twice the 5e7 cap. | Probe, BM-A with demand uniform(8, 12), R = 100: `simulate` called 1500 times; `evaluatedCount` 13 (1300 runs); `caps.workUnits` 74,100 = 13·100·3·19 omits the extra 200 runs. | Either keep each feasible candidate's per-run objective vector (at most 4096·1000 floats) and drop the re-simulation, or count (N_eval + 2) in `workUnits` and do the comparison as a final session unit. |
| OA-4 | minor | `src/core/optimize.ts:72-84` | With no budget constraint and no `budgetCents`, the result reports `budgetCents: 9007199254740991`. It is a sentinel, not a budget; a UI that formats cents shows about 90 trillion currency units. The documents are silent (OPT §1.1 always has a B; MS §11 makes the constraint optional). | `optimize.test.ts:342-348` asserts `Number.MAX_SAFE_INTEGER`. | Report `budgetCents: null` (or add `budgetSource: "override" \| "model" \| "none"`) and record the rule in DECISIONS.md. The "smallest of several budget constraints" rule is sound (all must hold) and should be recorded there too. |
| OA-5 | minor | `tests/core/optimize.test.ts:30-32`, whole suite | Test gaps. (a) AC-2.3 / AC-8.2 ask for a spy on `simulate`; `simulatedCount` only counts rows not rejected by the cheap pass, so it would pass even if over-budget rows were simulated. (b) No test reaches `non_finite_metric` (objective or bound). (c) No test asserts `distinguishable: false`. (d) The brute-force property compares ranking ids and keys but not each row's status, reason or cost. | Auditor's own spy probe: BM-A 13, BM-B 7, BM-C 6, BM-D 10 `simulate` calls, so the behaviour is right; only the test is weak. `grep non_finite_metric tests/core` finds no test that reaches it. | Add a `vi.mock` call counter; a fixture whose sum aggregate overflows (or a `mul` chain) for `non_finite_metric`; the OA-1 cases; per-row status and reason comparison in the brute-force property. |
| OA-6 | note | `src/core/session.ts:82`, `optimize.ts:236` | Cancellation returns `E_CANCELLED {completedCandidates}` with no table, so the status `not_evaluated` never reaches a caller. This follows design §4/§6, but R10.15 and OPT AC-2.5 ask for "evaluated rows marked". Progress `total` counts all 2^n candidates, while OPT §2.4 reports `total: Ne`. | `optimize.test.ts:418-423`. | Director to reconcile R10.15 / AC-2.5 with design §4 (documentation conflict, not a code bug). |
| OA-7 | note | `src/core/optimize.ts:107-121`, `optimize-eval.ts:157-173` | When several metric bounds fail, the reported one is the first in constraint declaration order, so reordering constraints changes `reasonDetail`. The fingerprint also changes (constraints are not sorted before hashing; S1-h sorts only variables and interventions), so this does not break OPT §2.4 determinism, which covers intervention order. | Probe on BM-D plus a `served:sum >= 100` bound: candidate 0 reports `backlog:max` or `served:sum` depending on order; fingerprints differ. | None required; state it in the field doc. |
| OA-8 | note | `src/core/optimize.ts:231-234` | `E_OBJECTIVE_SCALE` from any feasible candidate fails the whole call (R10.10 says so), even a candidate that would rank last. Evaluation also continues after the first failure, which wastes work. The limit is abs(J) of about 9.007e9 objective units; money objectives in cents above about 90 million fail. | `quantizeObjective(9e9)` returns ok, `1e10` fails (`rank.test.ts:59-63`). | Stop stepping after the first scale failure. Make the limit visible in model-authoring guidance. |
| OA-9 | note | `src/core/optimize-eval.ts:92-97` vs `src/core/montecarlo.ts:280` | A run with only `W_BOUND_VIOLATION` rejects an optimiser candidate (F26) but is kept and flagged in a Monte Carlo study (F22). For the same seed, "do nothing" can be rejected by the optimiser and summarised by the study. This is by design. | Foundation items 22 and 26. | UI copy should explain the difference where both screens appear. |
| OA-10 | note | `src/core/optimize-eval.ts:182-209` | Honesty limit of the runner-up check: the paired interval ignores the fact that the winner was selected as the best of N_eval candidates on the same runs (selection bias), and the 1.96 multiplier is a normal approximation. OPT §6.4 prescribes exactly this, and S1-f drops the fresh-seed recheck. | Not applicable (method choice). | Keep the "normal approximation", "for this seed and run count" and "best among N enumerated candidates" wording mandatory in the UI (R10.14). |
| OA-11 | note | `src/core/errors.ts:94`, `enumerate.ts:198` | `E_INVALID_COST` is registered with phase `load` but is also emitted at study time (`costSumNotSafe` over the searched pool). | Registry entry. | Either note the second phase in the registry or use `E_LIMIT_EXCEEDED`. |
| OA-12 | note | `src/core/optimize.ts:46-62` | OPT §3.2 asks the result to state `tieResolution: { tol }`, and AC-6.5 asks for the score statistic. Design §3.6 omits both (the tolerance is a constant and S1-f fixes the statistic to the mean), so the implementation follows the design. | Interface. | Optional: add both as constants to the result for self-describing exports. |

No critical findings.

## 2. Verified as correct (with evidence)

1. **Benchmarks reproduced independently.** The auditor's own brute force (OPT §8 equations, no
   engine code) gives every row of BM-A (budget 80,000), BM-B (80,000 and 40,000), BM-C and BM-D:
   status, cost and J. It also gives the optimum, the full ranking and the frontier. All of them
   equal both the OPT §8 tables and the literals in `optimize.test.ts` / `rank.test.ts`. Examples:
   - BM-A ranking masks 12, 14, 9, 11, 5, 1, 3, 8, 4, 10, 6, 0, 2; frontier 0 (0, 24), 8 (20,000, 12), 12 (50,000, 0).
   - BM-A hand rows: mask 3 gives J 8.25; mask 6 and mask 10 give 16.5.
   - BM-B ranking 5, 0, 2, 1, 4, 3, 6; mask 7 is over budget (J 24 for reference); at budget 40,000 the
     over-budget masks are 3, 5, 6, 7 and the ranking is 0, 2, 1, 4.
   - BM-C ranking 1, 2, 12, 4, 8, 0; the undominated set {0, 4, 8, 1, 2, 12} collapses to the
     representatives 0, 4 (equivalent 8) and 1 (equivalents 2, 12).
   - BM-D: masks 0, 2, 4, 6, 8, 10 are `bound_violated`, with max backlog 12, 19, 6, 9.5, 6, 9.5;
     ranking 12, 14, 1, 3; one-point frontier.
   - BM-A at budget 50,000 has 8 feasible candidates and optimum 12.
2. **Fixtures** `bm-a..d.json` encode the OPT §8 equations, parameter values, override values,
   costs, budgets, bound and objective direction and aggregate exactly. BM-C is declared in the order
   beta, alpha, gamma, delta, and its `e_a..e_d` mapping matches OPT.
3. **Simulate call counts** (spy probe): 13, 7, 6, 10, as OPT AC-8.2 and R10.6 require.
4. **Enumeration** (`enumerate.ts:185-243`):
   - bit i selects the i-th code-unit-sorted id, and mask 0 is the empty set;
   - costs are summed in integers, and a pool total that is a safe integer makes every subset sum exact, since costs are validated non-negative (`semantic-interventions.ts:67`);
   - budget is checked before conflict;
   - a conflict needs the same target and overlapping windows, with the same predicate as `checkSelection`;
   - `firstConflict` reports the lowest pair (the relation is symmetric, so the comment's argument holds);
   - the candidate cap is checked before pricing and the work cap after the cheap pass, both before a session exists;
   - there is no sampling, greedy or knapsack path.
5. **Rejection order** (`optimize-eval.ts:119-180`): `simulation_error` (any run with an `E_*` error
   or `W_BOUND_VIOLATION`, every run executed and counted) comes first, then `non_finite_metric`
   (objective, then bounds), then `bound_violated` on the same mean as the objective. Exactly one
   reason is reported. `W_UNUSED_VARIABLE` and `W_LARGE_MAGNITUDE` never reject.
6. **Ranking.** `compareCandidates` implements F28 keys 1 to 4 with code-unit comparison and is a
   strict total order (a property test passes; the length key precedes the id list, so the prefix
   rule is never needed). `0.1 + 0.2` and `0.3` both quantise to 300000. −0 is normalised. The
   `E_OBJECTIVE_SCALE` guard is equivalent to abs(J/1e-6) > MAX_SAFE_INTEGER at that magnitude.
   `Math.round` buckets [k − 0.5, k + 0.5) are monotone and translation-consistent for negative J
   under minimise; the only asymmetry is OA-2.
7. **Pareto** (`rank.ts:96-117`): sort by (cost, total order) and then sweep matches OPT §4.2.
   Equivalents need the same cost and key and are listed in total order. The cost-tie, score-tie and
   both-tie cases match the auditor's O(N²) dominance check on BM-A to BM-D.
8. **Common random numbers:** the per-run inputs come from `createRunSampler(model, seed)(r)`, the
   same call the Monte Carlo study makes. `optimize-montecarlo.test.ts` shows bit-identical means
   and type-7 quantiles for the baseline and the single interventions. Under uncertainty the score
   is the arithmetic mean in run order.
9. **Runner-up arithmetic:** D_r = Y_r(winner) − Y_r(runner-up), mean, sample sd (n − 1),
   SE = sd/√R, interval mean ± 1.96·SE. Probe values agree with the analytic results: a constant
   difference of 8e-7 gives sd 0 and an interval of zero width; identical candidates give mean 0,
   sd 0, interval [0, 0] and `distinguishable: false`; the test's −0.1 case passes.
10. **Determinism:** the result is assembled once, in index order, after all steps. The first scale
    failure is recorded by index. Chunk sizes 1 and 7 and the shuffled-declaration property (200
    cases) give deep-equal results. A run with 0 interventions (`candidateIds: []`) gives one
    candidate and a one-point frontier.
11. **Design decisions (item 8):**
    - The smallest of several budget constraints is used. Defensible: every constraint must hold.
      The probe returns 50,000 with 8 feasible candidates.
    - `budgetCents` overrides the model's budget in either direction, as design §3.6 says.
    - `bound_violated` rows keep `objective`. This is consistent with OPT §8.4, whose table shows J
      for those rows; they carry no `scoreKey` and do not enter the ranking or the frontier.
    - The re-simulated runner-up is defensible on memory grounds, with the caveat in OA-3.
    - The unlimited-budget sentinel is defensible as behaviour, with the caveat in OA-4.

## 3. Not verified

- `simulate.ts`, `sampling.ts`, `stats.ts`, `interventions.ts` and `session.ts` themselves (audited
  separately); this audit only checked how the optimiser uses them.
- The runner-up statistics on a genuinely stochastic difference were not recomputed outside the
  engine. Only the analytic cases (constant difference, identical candidates) were checked.
- The `non_finite_metric` path was not executed. A literal of 1e308 is refused at load
  (`literalMagnitude` cap 1e15), and no overflowing fixture was built.
- The work cap's real cost in a browser (F29, still an unmeasured assumption).
- Cross-browser bit-identity of the ranking.
- OPT §9 properties P4, P10, P11 (as a property), P12 and P14 were not checked individually.
- The domain-model optimiser expectations (`VERIFICATION_BENCHMARKS.md` §4) are not part of this code.
