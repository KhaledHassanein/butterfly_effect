# Independent review of the completed engine (checkpoints 1 to 3)

**What this is:** the release lead's own check of the full mathematical engine published on
branch `claude/core-completion` at commit `65e88af`. It follows `CORE_CHECKPOINT_REVIEW_CP1.md`.
**Status:** 4 Dec 2026, about 12:15 UTC. Done by Claude Code (release lead), which did not write
the engine. It is a black-box check through the public interface plus a re-run of the suite, not
a line-by-line audit. Roles named in the engine's own audit reports are AI-simulated.
**Limits:** run in Node 22 on a Linux container, **not in a browser and not inside the studio**.
All models are synthetic. Nothing here says the model matches any real system.

## 1. What was re-run

| Check | Command | Result |
|---|---|---|
| Type check | `npm run typecheck` | Clean |
| Lint | `npm run lint` | Clean |
| Test suite | `npx vitest run` | **380 tests in 22 files pass** (matches the handover) |
| Lockfile | compared with `main` | Identical: no new dependency |

## 2. My own checks (26, all pass)

Written without reading the engine's tests; they call only exports of `src/core/index.ts`.

| Area | What I checked | Result |
|---|---|---|
| Earlier fault CR-1 | An expression nested 5,000 levels deep | Fixed: returns `E_LIMIT_EXCEEDED`, no crash |
| Earlier fault CR-2 | A variable named `constructor` that leaves its bounds | Fixed: one `W_BOUND_VIOLATION` with `count: 3` |
| Earlier fault CR-3 | An unknown key in the model file | Fixed: `E_SCHEMA`, reason `unrecognized_keys`, key named |
| Optimiser, fixtures BM-A to BM-D | For every feasible candidate, the reported objective against a direct `simulate` call; the winner against my own scan (score, then cost); candidate count 2^n; frontier cost strictly rising | All equal (13, 7, 6 and 4 feasible candidates) |
| Optimiser limits | 13 interventions | Refused: `E_LIMIT_EXCEEDED`, 8,192 above 4,096, nothing simulated |
| Monte Carlo reproducibility | Same model, seed and run count twice | Byte-identical JSON |
| Monte Carlo seeds | Seed 42 against seed 43 | Different results |
| Chunked running | Chunks of 37 runs against one call | Identical |
| Percentiles | min ≤ p05 ≤ p50 ≤ p95 ≤ max | Holds |
| Bad settings | 99 runs, 1,001 runs, seed −1, seed 1.5 | Refused: `E_INVALID_RUNS`, `E_INVALID_SEED` |
| Optimiser under uncertainty | Same seed twice | Identical, runner-up comparison present |
| Global objects | `Object.prototype` after all of the above | Unchanged |

## 3. The fictional shop example through the completed engine

The studio's example model (`pumpkin-co.model.json` on branch `claude/c1-parallel-studio`,
fingerprint beginning `sha256:efb1b603ae0d`) loads without change in the completed engine. These
are **engine outputs for a synthetic model, obtained in Node, not seen in the app**:

| Quantity (cumulative profit at day 14, in cents) | Engine output | Research audit figure |
|---|---|---|
| Baseline, nominal inputs | 626,964 | 626,964 |
| Doubled advertising for all 14 days (`iv_ads_always`) | 487,953.76 | 487,954 |
| Peak backlog (orders, rounded): baseline / doubled advertising for 14 days | 31 / 86 | 31.2 baseline in the studio report |
| Peak-days advertising alone (`iv_ads_peak`) | 630,734.76 (+3,770.76) | +3,771 |
| Temporary pickers alone (`iv_temps`) | 584,724 (−42,240) | −42,240 |
| Exhaustive search, budget 300,000: candidates / within budget / over budget | 128 / 76 / 52 | 76 feasible |
| Best among the enumerated candidates, nominal inputs | peak advertising + temporary pickers: 686,589.60, cost 100,000 | 686,590 (+59,626) |
| Frontier (cost, objective) | (0; 626,964), (80,000; 630,734.76), (100,000; 686,589.60) | — |
| 1,000 runs, seed 42, baseline profit | mean 604,986; simulated 5th to 95th percentile range 365,884 to 773,802; 1,000 valid runs | not in the audit |
| Search under uncertainty, seed 42, 200 runs per candidate | a **different** set ranks first: peak advertising + temporary pickers + faster restock + larger restock, mean 684,272 | not in the audit |

Reading: the engine reproduces every research-audit figure I tried. The last two rows are new,
single observations for one seed; they have not been audited by anyone and must not be quoted
publicly before they are seen in the app and checked. Time taken in Node here: about 0.02 s for
the nominal search, 0.16 s for 1,000 runs, 1.9 s for the search under uncertainty (one
measurement, this container; says nothing about a browser).

## 4. Observations for the core owner (no fault that blocks)

| ID | Observation | Suggested action |
|---|---|---|
| CR-4 | The runner-up field is named `interval95`. Shown raw, it invites the words "confidence interval", which the project forbids for outcomes | In the interface call it "approximate 95% range for the Monte Carlo sampling error of the difference, for this seed and run count" |
| CR-5 | With no budget anywhere, `budgetCents` is `Number.MAX_SAFE_INTEGER` (handover OA-4) | The interface must print "no budget" |
| CR-6 | In the shop, the first-ranked set under uncertainty differs from the one at nominal inputs | Not a fault: it is what the method does. The interface and the video need one sentence explaining it, or they will look inconsistent |
| CR-7 | The work cap (5×10^7) is still unmeasured in a browser; the handover's one laptop figure is 6.4 to 10.5 s at the cap | Measure in the worker before fixing the cap (director decision in the handover) |

## 5. Not checked

- Anything in a browser, in the web worker, or across two browsers.
- The engine's source line by line; the engine's own two audit reports
  (`docs/ENGINE_COMPLETION_AUDIT.md`, `docs/ENGINE_OPTIMISER_AUDIT.md` on that branch) cover that
  and I did not repeat them.
- The known-answer random-number vectors by my own implementation this time (done for the
  constants in `REFERENCE_VERIFICATION.md` section 7; the engine's auditor reports recomputing
  the vectors independently).
- Sensitivity analysis: not implemented.
