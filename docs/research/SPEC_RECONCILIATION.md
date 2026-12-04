# Specification reconciliation (milestone S1)

Written 4 Dec 2026 by the technical documentation specialist (AI-simulated role). The conflict table
was built by reading Kiro's six K1 files (commit `df40a98`) next to the reconciled files and the
binding contract, `docs/research/SCIENTIFIC_FOUNDATION.md` ("the foundation"). No engine code exists
yet (`src/core` is empty), so nothing here describes running software.

## What happened

1. Milestone R1 (research) finished on branch `claude/r1-scientific-foundation` and was offered as
   pull request #1. It was not merged.
2. Before it was merged, Kiro ran milestone K1 directly on `main` (commit `df40a98`). Kiro could not
   see the research, so it wrote its own scientific foundation, specification, task list and three
   steering files.
3. `main` moved on, so pull request #1 could no longer be merged cleanly.
4. The two bodies of work disagree on many points (table below). The research was independently
   audited; Kiro's text was not.
5. Milestone S1 (this work) reconciles them. The project director authorised Claude Code to edit the
   Kiro-owned specification and steering files for this reconciliation only.

## How the two bodies of work were integrated

- **One contract.** The foundation in `docs/research/` wins everywhere. Kiro's root-level
  `SCIENTIFIC_FOUNDATION.md` became a short pointer (ADR-010).
- **R1 files came over as file content, not by merging the R1 branch.** The R1 branch's first commit
  contains a local scratch-folder path in three documents; its second commit removes it. Copying
  the final file content onto a new branch from current `main` keeps that first commit out of
  `main`'s history (ADR-012).
- **Kiro's spec was kept as a base, not discarded.** The specification and task list were moved
  with `git mv` so their history is preserved, then rewritten in place. `design.md` is new.
  Kiro's original text stays readable in commit `df40a98`.
- **Each Kiro idea was kept if it was compatible** with the foundation, and replaced if it was not.
  The tables below show which.
- **Gaps in the foundation** that the reconciliation exposed were closed by clarifications S1-a to
  S1-h, added to section 3.6 of the foundation. They add detail and change none of the 32
  resolutions.
- **Specialists (AI-simulated roles):** applied mathematician (Opus) wrote `requirements.md`;
  principal software architect (Opus) wrote `design.md`, `tasks.md` and two steering files;
  statistician (Sonnet) wrote `steering/scientific-integrity.md`; technical documentation
  specialist (Sonnet) wrote this file and the status documents; an independent mathematical auditor
  (Opus) checks the result in `docs/research/SPEC_RECONCILIATION_AUDIT.md`.

## Conflicts and their resolution

How to read this table: "F" numbers are the 32 numbered resolutions in section 3 of the foundation
(for example F6 is resolution 6); "S1-x" are the clarifications in section 3.6; "R" numbers are
requirements in `requirements.md`; "task" numbers are in `tasks.md`; "MS" is the mathematical
specification. All spec paths are under `.kiro/specs/computational-core/`.

| # | Conflict | Kiro K1 said | Binding resolution (foundation item) | Where it is now fixed |
|---|---|---|---|---|
| 1 | Expression schema | Type-tagged nodes (`literal`, `variable` with `previous`, `binary`, `function`, `conditional`); prose used the string form `{id}@prev` | Operator-based tree: every node has `op`; the formula field is `expr`; no aliases (F1) | R1.1, R1.2, R2.1; design 3.1; task 1 |
| 2 | `clamp` argument order | `clamp(x, lo, hi)` | `clamp(lo, x, hi)`; `lo > hi` at run time raises `E_CLAMP_RANGE` (F1) | R2.3; task 2 |
| 3 | Comparison operators and result | `<`, `>`, `<=`, `>=`, `==`, `!=` as a separate comparison node; produces 1 or 0 | Operators `lt le gt ge eq ne`; exact comparison with no tolerance; result 1 or 0; a condition is true when not 0 (F1, F6) | R2.4; task 2 |
| 4 | Lazy `if` | Both branches evaluated; short-circuit optional | Lazy: only the taken branch runs, so `if(gt(b,0), div(a,b), 0)` with b = 0 returns 0 (F6) | R2.5; task 2 |
| 5 | `time` leaf | Not offered | In P0: returns the current tick number (F4) | R2.1, R3.6 |
| 6 | Tick origin | Values at t = 0 for every variable; updates at t = 1..H | Ticks run 1..H; only states have a t = 0 value (`initial`); each series has length H (F2) | R3.1, R3.2; task 4 |
| 7 | Update order | Apply interventions, then derived variables in topological order, then states | One Kahn topological order over states and derived variables together, interventions applied before anything that depends on the parameter (F5, F11) | R3.7, R4.2; task 3 |
| 8 | Scope of `prev` | `@prev` described mainly for states; at t = 0 "previous" taken as the initial value | `prev` is allowed on state variables only, returns `initial` at tick 1; otherwise `E_PREV_NOT_STATE` (F2) | R3.4, R3.5; task 3 |
| 9 | Tie-break in the order and the cycle error | No tie rule; cycle "rejected with a clear message" (free text) | Ties broken by smallest id in plain character-code order; a cycle raises `E_CYCLE` naming the cycle, rotated to start at its smallest id (F5) | R3.7, R3.8; task 3 |
| 10 | `timeStep` | Free string unit | A label `{value, unit}`; the engine never multiplies by it; all flows are per tick (F8) | R1.1, R3.10 |
| 11 | Bounds handling | Invalid bounds rejected; bounds "respected" by interventions; nothing said about computed values | Out-of-bounds parameter or intervention values are rejected; out-of-bounds computed values raise `W_BOUND_VIOLATION` and the run continues; the engine never clamps silently (F7) | R1.10, R3.11, R4.4; tasks 1, 4 |
| 12 | Intervention target | A parameter or a state; the Kiro example targeted a derived variable | A parameter only; anything else is `E_INTERVENTION_TARGET` (F11) | R4.1; task 5 |
| 13 | Intervention window default | Fields `startTime`, `duration`; default start t = 0; active `[startTime, startTime + duration - 1]`, default `[0, H]` | Fields `start`, `duration`; default start 1; active for `start <= t <= min(H, start + duration - 1)`; accumulated state is never undone (F11) | R4.2, R4.3; task 5 |
| 14 | Cost type | Field `cost`, "integer cents or documented unit"; Kiro's own question Q1 left it open | Field `costCents`, a non-negative safe integer, counted once against the budget only, never part of the model (F12) | R4.5, R4.6; task 1 |
| 15 | Same-parameter interventions | Allowed; last one wins; a warning (Kiro Q2) | The model stays valid. A selection with two interventions on one parameter and overlapping windows is rejected with `E_INTERVENTION_CONFLICT`, no "last wins" (F13) | R1.14, R4.7, R11.2; task 5 |
| 16 | Parameter nominal value | Parameter value was `initialValue` | Nominal value: the value for `fixed`, the midpoint for `uniform`, the mode for `triangular` (F18) | R5.1 |
| 17 | Variable field names and id pattern | `initialValue`, `expression`, `source` as a string, `distribution.type`; ids unrestricted (the example used hyphens) | Exact MS section 11 spelling: `initial`, `expr`, `source {kind, note}`, `distribution.kind`; ids match `^[a-z][a-z0-9_]{0,63}$` (F1, S1-h) | R1.1, R1.4; design 3.1 |
| 18 | Model limits | Reject above 1000 variables or 10 000 time steps | MS section 9: 200 variables, horizon 1 to 1000, 256 nodes per expression, depth 32, 10 000 nodes in total, 32 interventions, 1 MB, literal magnitude up to 1e15 (cited by F9 and S1-b) | R1.11; design 11; task 1 |
| 19 | Objective fields | `metric`, `direction`, `aggregation` of `final`, `cumulative`, `mean`, `max` | `id`, `variable`, `aggregate` of `final`, `sum`, `max`, `mean`, `direction` (F1) | R1.1; design 3.1 |
| 20 | Breach threshold | A model-level constraint with operators `<`, `>`, `<=`, `>=`; Monte Carlo result operators `>` and `<` | The threshold is part of the study configuration, not the model: `{variable, aggregate, op, value}` with `op` required and one of `gt ge lt le` (F23) | R9.5; task 10 |
| 21 | Random generator | Mulberry32 "or equivalent" | Counter-based `fmix32-chain-v1`, implemented exactly; no `Math.random`; result records `rngVersion`; the generator is not cryptographic (F15) | R8.1, R8.8, R8.10; task 8 |
| 22 | Run seeding | Run i uses seed `(S + i) mod 2^32` from one sequential stream | Keyed draws: `drawU32(seed, run, fnv1a32(variableId), tick)`; a draw never depends on order or on the scenario, so baseline and scenarios share their luck (F15, F20) | R8.3, R9.1; tasks 8, 10 |
| 23 | Known-answer vectors | Five values for seed 1, generated by the implementation itself | 34 pinned vectors from the statistical methods document; changing one needs an ADR and an `rngVersion` bump (F15) | R8.2; task 8 |
| 24 | Overridden random parameters | Not addressed | Every random parameter is always drawn, even while an intervention overrides it (F19) | R8.6; task 8 |
| 25 | Degenerate distributions | No rejection rule; the triangular formula divides by `max - min` | `min >= max` is rejected with `E_INVALID_DISTRIBUTION`; triangular needs `min <= mode <= max`; use `fixed` for a constant (F17, S1-d) | R1.7; task 1 |
| 26 | Quantile method and ordering | Method unspecified; tests assert `p05 < p50 < p95`; fewer than 2 valid runs gives only the median | Hyndman and Fan type 7 with integer percents, everywhere; `p05 <= p50 <= p95`; with one valid run all three equal that run (F21) | R9.4; task 9 |
| 27 | Wilson interval | Not specified (only the fraction of breaching runs) | Wilson score interval, with lower exactly 0 when k = 0 and upper exactly 1 when k = n (F23) | R9.6; task 9 |
| 28 | Monte Carlo run count | User-chosen, default 100, no bounds | Integer from 100 to 1000, else `E_INVALID_RUNS` (F9, S1-e) | R9.1; task 10 |
| 29 | Result fields and failed runs | `runsAttempted`, `runsSucceeded`, `runsFailed`, `runsExcluded` (user-defined exclusions); reason text to count | `N_requested`, `N_valid`, `N_excluded`; failures counted per error code with run indices; only `E_*` errors exclude a run; runs with only `W_BOUND_VIOLATION` are kept and flagged (F22) | R9.7, R9.9; task 10 |
| 30 | Zero valid runs | Explicit failure, no misleading statistics (kept) | Same rule, now a registered code `E_NO_VALID_RUNS` with per-code counts (S1-a) | R9.8, R11.1; task 10 |
| 31 | Optimiser candidate set | Non-empty subsets only | Candidates are subsets of interventions sorted by id; the empty set ("do nothing") is always candidate 0 and always reported (F25) | R10.2; task 11 |
| 32 | Candidate cap | 10 000 candidates (about 13 interventions) | At most 4096 candidates (12 on/off interventions), plus a work cap: candidates reaching simulation x runs x horizon x AST nodes <= 5x10^7 (F29, S1-b) | R10.3, R10.4; design 11 |
| 33 | Behaviour above the cap | Greedy pruning, or report that the cap was reached | The optimiser refuses with `E_LIMIT_EXCEEDED` and says which limit; it never samples or prunes silently (F29) | R10.3 to R10.5; task 11 |
| 34 | Optimiser tie-break | Lowest intervention id (text order) | Objective rounded to an integer key `round(J / 1e-6)`, then lower cost, then fewer interventions, then sorted id list by character code (F28) | R10.10; task 11 |
| 35 | Rejection reasons | `over-budget`, `infeasible`, `suboptimal` | Exactly one reason per rejected candidate: `over_budget`, `conflicting_override`, `simulation_error`, `non_finite_metric`, `bound_violated`; being outranked is a rank, not a rejection (F26) | R10.6 to R10.8; task 11 |
| 36 | Scoring under uncertainty | Not specified beyond "same seed for all candidates" | Mean of the objective over valid runs, same keyed draws for every candidate, bounds judged on the mean, one failed run rejects the candidate (F27) | R10.9; task 11 |
| 37 | Objectives per optimiser call | A specified metric; several objectives and a frontier were optional | Exactly one objective id per call; other objectives act as `metricBound` constraints (F25) | R10.1; task 11 |
| 38 | Pareto frontier | Optional in P0 | Required: cost and objective frontier, plus the paired winner-versus-runner-up difference under uncertainty (F30) | R10.11, R10.12; task 11 |
| 39 | Fingerprint | Optional field; FNV-1a over the canonical string acceptable | SHA-256 of RFC 8785 canonical JSON, with variables and interventions sorted by id; independent of key order; a label edit changes it (F10, S1-h) | R5.3 to R5.5; design 8; task 7 |
| 40 | Error reporting | Free-text messages; three thrown classes `ModelValidationError`, `EvaluationError`, `MonteCarloError` | One registry of stable codes with typed payloads; messages are looked up by code in the UI; the public API returns a `Result` and does not throw (F9, S1-c) | R11; design 6, 7; task 1 |
| 41 | Timing and labels in results | `metadata.evaluationTimeMs` and a free-text `scenarioLabel` in every result | No wall-clock time or free text in a deterministic result, so serialised results are bit-identical (MS section 7, applied in R5.6; not a numbered foundation item) | R5.6; design 3.4 |
| 42 | Money and rounding | Steering: multiply floats by 100 and round before comparing | Only costs and budgets are integer cents; all other quantities are plain doubles compared raw; rounding is display-only (F31) | R12.4; steering core-engine |
| 43 | Test tolerances | Exact `toBe`; `toBeCloseTo` when "intentionally approximate"; sample-mean checks "approximately" | Integers exactly; floating-point identities within `1e-9 x max(1, sum of absolute inputs)` (F32) | R12.5; tasks conventions |
| 44 | Meaning of the backlog sum | The example model named the running sum of end-of-tick backlog "unserved demand" | Backlog is waiting work, never lost work; it must not be summed as unique lost work (foundation assumption A3) | R3.15; requirements "Flagship scenario" |
| 45 | What the Monte Carlo spread means | "Quantiles reflect sampling uncertainty" | The spread describes the model's assumed input uncertainty; the Wilson interval covers finite-run sampling error only; never call it a confidence interval, prediction or forecast (F24) | R9.11; steering scientific-integrity |
| 46 | Example model | Small "Pumpkin & Co." JSON in a non-normative schema | The 49-variable fictional ecommerce flash-sale model is the flagship; it must first be converted to the normative schema in milestone C1 (foundation section 4, ADR-008) | requirements "Flagship scenario" |
| 47 | Precedence claim | Kiro's root `SCIENTIFIC_FOUNDATION.md` called itself the binding contract and placed itself above the specialist documents | The research foundation is the only binding contract; the root file is now a pointer (ADR-010) | root `SCIENTIFIC_FOUNDATION.md`; requirements "Provenance"; steering `core-engine.md`, `agent-ownership.md` |

## Kiro contributions preserved

| Kiro idea (K1) | Where it lives now |
|---|---|
| Explicit failure when no run is valid | R9.8, now with code `E_NO_VALID_RUNS` |
| Failed and excluded runs counted, never silently dropped | R9.7; steering `scientific-integrity.md` |
| Score is an expected value; feasibility is a separate yes/no check | R10.6 to R10.9 |
| One domain-agnostic core; every number computed at run time | R12.1; steering `core-engine.md` rules 1 and 2 |
| No `eval` or `Function`; whitelisted operators only | R2.1, R2.9 |
| Dependency graph derived from the expressions, current and previous edges kept apart | R6 |
| Statistical sanity checks on the random generator | R8.9, in addition to the 34 vectors |
| Same input and seed give bit-for-bit identical output | R5.6 |
| Performance targets (validation under 100 ms and similar) | R12.7, marked as unmeasured targets |
| Docstrings, file headers, coverage targets, separated modules | R12.8; steering `core-engine.md` |
| Baseline and scenario run on identical random inputs | R7 |
| Backlog fixture (4, 8, 12 and 0, 0, 0) | Benchmarks A1 and A2 in R3.14 |
| Phase order: deterministic engine first, then uncertainty and optimiser, then hardening | `tasks.md` phases 1 to 3 |
| Kiro's six open questions (tolerance, exclusion, run count, conditionals, time windows, stochastic states) | Answered in the table "Kiro's K1 questions, resolved by the foundation" in `requirements.md` |
| Limitations and disclaimers | `requirements.md` "Preserved from Kiro's K1 spec" (with one correction, row 45) |
| Path ownership table, handover protocol, public-repository rules | Steering `agent-ownership.md` |
| No fabricated results; honest Kiro usage log; wording that avoids causal claims; synthetic data only | Steering `core-engine.md` and `scientific-integrity.md` |
| Credit estimate for K2 (about 28 to 40) | `tasks.md`, kept and labelled as an estimate |

## Kiro files: before and after

| Path on `main` at `df40a98` | Path now | What happened |
|---|---|---|
| `SCIENTIFIC_FOUNDATION.md` | `SCIENTIFIC_FOUNDATION.md` | Replaced by a short pointer to the research foundation |
| `.kiro/specs/core-computational-engine.md` | `.kiro/specs/computational-core/requirements.md` | Moved with `git mv`, then rewritten in place |
| `.kiro/tasks.md` | `.kiro/specs/computational-core/tasks.md` | Moved with `git mv`, then rewritten in place |
| (none) | `.kiro/specs/computational-core/design.md` | New file |
| `.kiro/steering/core-engine.md` | same path | Edited in place |
| `.kiro/steering/scientific-integrity.md` | same path | Edited in place |
| `.kiro/steering/agent-ownership.md` | same path | Edited in place |

## Design decisions made in S1 that the foundation did not dictate

For the project director to review. Each is a recommendation, not a scientific result.

1. **Result values instead of thrown errors.** The public functions return a typed result and never
   throw for bad models or failed runs (design 7). Reason: Monte Carlo and the optimiser must collect
   many failures cheaply, and plain data can cross a worker boundary. This replaces Kiro's three
   error classes.
2. **Pure-TypeScript SHA-256 (synchronous) instead of the browser's digest function.** Reason:
   keeps model validation synchronous and the core free of a `crypto` import (design 8). The math
   specification suggested the browser function.
3. **Extra error codes** `E_UNKNOWN_INTERVENTION`, `E_UNKNOWN_OBJECTIVE` and `E_INVALID_BUDGET`
   (design 6). The foundation lists the others in S1-c.
4. **Fingerprint hashes the model as written.** Defaults are not filled in, so an explicit `start: 1`
   and an omitted `start` give different fingerprints; unpaired surrogate characters are rejected
   (design 8).
5. **Module layout and dependency direction** of `src/core` (design 2).

## How the S1 pull request supersedes PR #1

- The S1 pull request carries everything PR #1 carried (the research documents, the specialist
  definitions, the CI workflow, `CLAUDE.md` and the decision log), copied as file content onto a
  branch started from current `main`, plus the reconciliation.
- Merging it makes PR #1 redundant. After the S1 pull request is merged, PR #1 is closed without
  merging and its branch can be deleted.
- The R1 branch's first commit, which contains a local scratch-folder path in three documents, never
  enters `main`.

## Not verified

- Whether the reconciled specification is mathematically correct: the independent audit is running
  and its verdict is: first pass "pass with required fixes" (no critical finding, 4 major and 15 minor wording conflicts between the spec files); all fixes applied by a different specialist; re-check verdict **PASS**, no open finding. Document audit only: no code exists and nothing was executed.
- `npm run check` passes on this branch (typecheck, lint, 8 tests, production build). The 8 tests are asset checks; there is still no engine code.
- Kiro's K1 credit use: about 4.44, Kiro's own reported estimate, not an independently confirmed
  billing figure.
- Everything the foundation lists as open: the 5x10^7 work cap, bit-identical results across
  browsers, the fingerprint test vector, the failed-run share that marks a study unreliable, and
  most textbook references.
- No engine code exists, so no requirement in the reconciled specification has been tested.
