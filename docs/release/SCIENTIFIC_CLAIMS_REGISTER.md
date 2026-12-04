# Scientific claims register (DRAFT)

**What this file is:** the list of scientific claims the public text may make, the assumptions that
must be disclosed, and the claims that are forbidden. It is the checklist the red team uses before
release.
**Status:** DRAFT, 4 Dec 2026, updated about 12:30 UTC, for engine commit `43f819a`. To be finalised in milestone C2 together with
`docs/METHODOLOGY.md`, after each row is checked against the implemented engine.
**PROVISIONAL (director's decision, 4 Dec 2026):** the shop model's objective is being corrected
to charge three fees inside profit. Every shop figure, every ranking and every statement below
about which fees sit outside profit comes from the **uncorrected** model and will be recomputed.
Do not record or submit any of it. This file is updated once, when the corrected model and the
integrated app are published.
Rows C18 to C20 and P18 keep their older wording on purpose until then; where they disagree
with section 0, neither may be quoted.
**Update, 4 Dec 2026: see section 0.** The full engine is published on branch
`claude/core-completion` (`43f819a`, not on `main`). Section 0 overrides the "Evidence today" and
"Status" columns of section 1, which describe the day before any code existed.
**Read this first:** this register was written before any engine code existed. "Evidence today"
means documents and scratch scripts only. Nothing here has been produced by the shipped engine.
Results are conditional on the model's stated assumptions and are not real-world predictions.

## 0. Evidence status today (three levels, never to be merged in public text)

- **E = engine level:** implemented and tested in `src/core` on `claude/core-completion`
  (404 tests in 24 files, `npm run check` exit code 0, re-run by the release lead on 4 Dec 2026 at
  14:12 Cairo (12:12 UTC), Windows 11, Node 26: `CORE_CHECKPOINT_REVIEW_FINAL.md`; the earlier
  380-test re-run and black-box checks stay in `CORE_CHECKPOINT_REVIEW_CP3.md`). Run in Node,
  synthetic models. The final checkpoint added 11 property tests (fast-check), a cap of 32 metrics and
  32 thresholds, and refusal of directional override and C1 control characters in model text.
- **S = in the studio with browser evidence:** reported by the studio branch's own browser tests
  (`claude/c1-parallel-studio`, 115 Chromium tests by its report; **not re-run by the release
  lead**), for the deterministic path only.
- **R = released:** observed on the deployed app by the acceptance tests. **Nothing is at R.**

| Claims | E | S | What may be said in public today |
|---|---|---|---|
| C01 to C05, C13, C21 to C23 (deterministic run, order, cycle rejection, no eval, interventions, graph, fingerprint, nominal values) | Yes | Reported for the example journey | Allowed once the studio is merged and the gate is observed; until then tag `[PENDING VERIFICATION]` |
| C06, C07 (seeded streams, common random numbers) | Yes | **No** | Only as "the engine library in the repository …, covered by tests", never as something the app does |
| C08 to C12 (type 7 percentiles, ordering, Wilson interval and its edge cases, failed-run accounting) | Yes | **No** | Same |
| C14 to C17, C24, C25 (exhaustive search, ordering, budget monotonicity, frontier, scoring under uncertainty, cost outside the objective) | Yes | **No** | Same |
| C18 to C20 (the fictional shop's figures) | **Yes, reproduced by the engine** (626,964; 487,953.76; +3,770.76; −42,240; best pair 686,589.60; 76 of 128 candidates within budget) | Baseline and the three suggested selections reported in the browser; the search is not | The words "from the research audit; to be reproduced by the engine" can be dropped. Quote a figure only when it is on screen in the app, with "in this synthetic model" |

Still forbidden at every level: any wording of section 3 (prediction, forecast, validated,
optimal, causes). Cross-browser identity of results remains untested, so C06 keeps its caveat.
Monte Carlo and the optimiser are tested at engine level only; no browser evidence exists, and
nothing is merged to `main`, deployed or submitted. Sensitivity analysis is deferred by the director
until after the P0 release, so no claim about it may be made. The work cap is kept provisionally and
is still not measured in a browser.
The runner-up output `interval95` is described only as "approximate 95% range for the Monte
Carlo sampling error of the difference, for this seed and run count".

New observation, **not a claim** (one seed, not audited): in the shop, the search under
uncertainty (seed 42, 200 runs per candidate) ranks a different set first than the search at
nominal inputs. If shown, say exactly that and no more.

Basis abbreviations: MS = `MATHEMATICAL_SPECIFICATION.md`, SM = `STATISTICAL_METHODS.md`,
OM = `OPTIMIZATION_METHODS.md`, SF = `SCIENTIFIC_FOUNDATION.md`, VB = `VERIFICATION_BENCHMARKS.md`,
all in `docs/research/`.

## 1. Supported mathematical claims

"Recomputed benchmark" means computed by a research script and recomputed by an independent audit
agent, not by the shipped engine. Quote these only as "from the research audit; to be reproduced by
the engine before quoting".

| ID | Claim (exact wording allowed in public text) | Basis | Evidence today | Status | Gate or test that will confirm it |
|---|---|---|---|---|---|
| C01 | "In the model, with demand 10 and capacity 6, backlog after ticks 1 to 3 is 4, 8, 12; with capacity 10 it is 0, 0, 0." | Recomputed benchmark A1, A2 (MS 11.1, VB 1) | Hand calculation; scratch script on 4 Dec 2026 | Pending engine verification | G2 fixture test |
| C02 | "The queue equations conserve work: arrivals equal served plus final backlog minus initial backlog." | Mathematical identity (MS 4.2, SF 8) | Algebra; holds for the fixture by hand (30 = 18 + 12) | Identity; pending engine verification of the property test | Property test P5 (conservation), G2 |
| C03 | "Backlog-time is the sum of end-of-tick backlog, in request-ticks; it is not a count of lost requests." | Definition (MS 4.2) | None needed | Definition | UI string review |
| C04 | "Evaluation order is a topological order of current-tick references; a cycle is rejected and named." | Definition plus standard algorithm (MS 2, SF 3.1 item 5) | Hand-checked order for benchmark A in MS | Pending engine verification | G3, benchmark CY |
| C05 | "Expressions are a whitelisted tree; there is no eval." | Design rule | None until code exists | Pending engine verification | Code review and a test that rejects unknown ops (G3) |
| C06 | "Random draws are a pure function of seed, run, variable and tick, so the same model, seed and run count give the same results." (Add "cross-browser identity not verified" until G4-7 is recorded.) | Definition (SM 1.1) plus implementation | 34 known-answer vectors listed in SM 1.5; a sample was recomputed with a scratch script (fmix32, fnv1a32, seed 0 and 42, run 0 to 4 for "demand") | Pending engine verification | G4: all 34 vectors, same-seed test |
| C07 | "Baseline and every scenario use the same random draws (common random numbers)." | Follows from the keyed design (SF 3.3 items 19, 20) | None until code exists | Pending engine verification | G4/G5 property: same keys across scenarios |
| C08 | "Percentiles use Hyndman and Fan type 7 (linear interpolation)." | Definition (SM 6) | Worked example 1.035, 5.1, 9.125 recomputed with a scratch script; NumPy page states `linear` equals type 7 | Definition; type 7 literature reference pending verification | G4 quantile test |
| C09 | "Reported p05 <= p50 <= p95." | Mathematical identity for sorted data (SM 6.4) | Argument in SM | Identity; pending engine verification | G4 property test |
| C10 | "In 12 of 100 simulated runs the metric met the stated threshold (operator named, for example `ge`); 95% Wilson interval (z = 1.96) 0.0700 to 0.1981, Monte Carlo sampling error only." | Recomputed benchmark S8 (SM 7.3) | Scratch script gives 0.06999 to 0.19812 | Pending engine verification | G4 Wilson test |
| C11 | "With zero breaches the lower bound is exactly 0; with all runs breaching the upper bound is exactly 1." | Definition by explicit special case (SF 3.3 item 23) | None until code exists (the unpatched formula leaves 6.94e-18 at n = 50 and 3.47e-18 at n = 100; audit C2) | Pending engine verification | G4 edge-case test |
| C12 | "Failed runs are excluded from statistics and counted; a study with no valid run fails rather than showing numbers." | Design rule (SF 3.3 item 22, S1-a) | None until code exists | Pending engine verification | G4 failure tests |
| C13 | "Interventions are explicit overrides of one parameter in a tick window; cost counts only against the budget." | Definition (SF 3.2) | None needed | Definition | G3, G5 |
| C14 | "The optimiser enumerates every subset of up to 12 interventions and reports the best among them." | Definition (SF 3.4) | None until code exists | Pending engine verification | G5 brute-force comparison |
| C15 | "Candidates are ordered by objective, then cost, then number of interventions, then id order." | Definition (SF 3.4 item 28) | Benchmark BM-C worked in OM | Definition; tie case pending engine verification | G5 BM-C test, also with declaration order reversed |
| C16 | "For the same model, seed and run count, and when the optimiser does not refuse on a cap, raising the budget never worsens the best objective found." | Property of exhaustive search over nested feasible sets | Argument only | Pending engine verification | G5 property test |
| C17 | "A frontier point is a feasible candidate that no other feasible candidate dominates (at least as good on cost and objective, strictly better on one)." | Definition of Pareto frontier | Benchmark BM-A frontier from OM and audit | Pending engine verification | G5 frontier test |
| C18 | "From the research audit; to be reproduced by the engine before quoting: in the fictional shop, doubling advertising for 14 days lowers cumulative profit from 626,964 to 487,954 cents." | Recomputed benchmark (VB 4.1) | Research script and independent audit recomputation; difference 139,010 checked by arithmetic | Pending engine verification | C1 example model test, G7 |
| C19 | "From the research audit; to be reproduced by the engine before quoting: in the fictional shop, 76 budget-feasible subsets of interventions were enumerated and the best was peak advertising plus temporary pickers (686,590 cents, +59,626)." | Recomputed benchmark (SF 4, VB 4.1) | Audit exhaustive search | Pending engine verification | G5 on the shop model |
| C20 | "From the research audit; to be reproduced by the engine before quoting: in the fictional shop, peak advertising alone is +3,771, temporary pickers alone are -42,240, both together +59,626 cents." | Recomputed benchmark (VB 4.1); interaction term 98,095 checked by arithmetic | Audit | Pending engine verification | C1 example model test |
| C23 | "A single deterministic run uses the nominal value of each uncertain input: the fixed value, the uniform midpoint or the triangular mode. It is not the Monte Carlo average." | Definition (SF 3.3 item 18) | None needed | Definition | G4 |
| C24 | "Under uncertainty a candidate is scored by the mean over its runs; one failed run rejects it; the winner is reported with its paired difference from the runner-up and the Monte Carlo standard error." | Definition (SF 3.4 items 27, 30) | None until code exists | Pending engine verification | G5 |
| C25 | "Intervention cost counts against the budget only and is not subtracted from the objective." Must accompany C19 and C20: in the shop, the extra advertising spend is already charged inside the model's profit equation; the 20,000-cent picker onboarding cost is not, so +59,626 is not net of it. | Definition (SF 3.2 item 12) | None needed | Definition | G5, UI string review |
| C26 | "In this model, the plan ranked first with every uncertain input fixed at a single best guess is not the plan ranked first by the mean over sampled runs, for this seed and run count." Never "expected value" for the single run, never "the answer", no reason given for the difference, and never the two modes' profit figures side by side. Must accompany C23 and C25 | Observation by the release lead (`CORE_CHECKPOINT_REVIEW_FINAL.md` section 3): seeds 42, 43 and 7; one model; not audited by anyone else | Engine level only (Node). None in the app | Not to be said publicly until seen in the deployed app | G5 rows marked "needs integration" |
| C21 | "Dependency graph edges are derived from expression references; current-tick and previous-tick edges are shown differently." | Definition (SF 1, BUILD_HANDOFF 3) | None until code exists | Pending engine verification | G6 |
| C22 | "The model fingerprint is the SHA-256 of canonical JSON (RFC 8785); key order does not change it." | Definition (SF 3.1 item 10) | None; no test vector exists | Pending engine verification | First implementation must publish a vector (SF 7.3) |

## 2. Synthetic assumptions

| ID | Assumption | Where it appears | Required disclosure wording |
|---|---|---|---|
| A1 | Discrete time, all within-tick effects at once in dependency order | Engine, all outputs | "Time moves in whole steps; effects inside a step are evaluated in dependency order." |
| A2 | Fluid queues, fractional items | Backlog, queue charts | "Queues are approximated as continuous quantities." |
| A3 | Unserved work waits; it is not lost unless modelled | Backlog metrics | "Backlog is waiting work, not lost work." |
| A4 | Independent parameters, drawn once per run | Monte Carlo | "Uncertain inputs are assumed independent and sampled once per run." |
| A5 | Uniform and triangular shapes are chosen, not fitted | Uncertainty views | "Input ranges are assumed, not measured." |
| A6 | An intervention changes one parameter only | Optimiser, scenario compare | "An intervention changes only the parameter it names." |
| A7 | All numbers are illustrative | Every model | "All values are invented for illustration." |
| A8 | One-at-a-time sensitivity is local (deferred until after P0; not built) | Sensitivity view, only if built later | "Local one-at-a-time ranking; interactions are ignored." |
| S01 | Shop is fictional ("Pumpkin & Co.", 14 days, flash sale days 5 to 7) | Primary example | "Fictional shop with invented numbers." |
| S02 | Shop fixed parameters: ad_spend 20000 cents/day, organic_visits 300/day, ad_cpc 50 cents, ad_knee 30000, ad_eff_after_knee 0.4, peak_start 5, peak_end 7, discount_rate 0, price_elast 2.5, list_price 4500 cents, order_cap 100000, restock_qty 300, pick_cap_base 40 orders/day, temp_pickers 0, picks_per_temp 15, unit_cost 2000, labour_base 15000, temp_wage 6000, holding_cost 5, refund_per_wait 200; initial stock 250 | Shop model (ECOMMERCE_MODEL 2.1, 2.2) | "Every shop value is an invented assumption, not data." |
| S03 | Shop uncertain parameters: season_peak triangular(1.4, 1.8, 2.6); base_conv triangular(0.025, 0.04, 0.055); delay_sens uniform(0.05, 0.25); restock_lead triangular(4, 5, 8) (nominal 5; needs an integer-safe test, SF 4) | Shop Monte Carlo | "Ranges are assumed shapes, not fitted distributions." |
| S04 | Shop interventions and costs (cents): temps 20000, ads_peak 80000, ads_always 280000, expedite 30000, restock_qty 15000, order cap 0, discount 0; budget 300,000 | Shop optimiser | "Costs and budget are invented." |
| S05 | Clinic is fictional ("Corner Walk-In Clinic", 12 hourly ticks); operational metrics only | Second example (P1) | "Fictional clinic. Not clinical advice." |
| S06 | Clinic fixed parameters: peak_start 4, peak_end 7, close_tick 12, triage_staff 2, triage_rate 7, clinicians 3, rooms 4, room_rate 2.5, renege_tolerance 8, clinician_wage 9000, nurse_wage 4500 cents/h; initial queues 2 and 3 | Clinic model (HEALTHCARE_MODEL 2) | "Every clinic value is invented. No real wage, rate or staffing data." |
| S07 | Clinic uncertain parameters: base_arrival_rate triangular(6.5, 8, 10.5); peak_multiplier uniform(1.3, 1.9); consult_rate triangular(2.8, 3.2, 3.6); renege_rate uniform(0.15, 0.45) | Clinic Monte Carlo | "Assumed ranges only." |
| S08 | Clinic interventions and costs (cents): clinician 36000, triage nurse 18000, extra room 6000, turnover protocol 12000, wait display 8000; budget 60,000 | Clinic optimiser | "Costs and budget are invented." |
| S09 | Work caps: 4096 candidates; 5x10^7 work units | Optimiser limits | "The work cap is a provisional limit (director's ruling, 4 Dec 2026); it has not been measured in a browser." (One laptop measurement in Node exists, 6.4 to 10.5 s per 5x10^7 units.) The 4096 candidate cap is a design limit (12 on/off interventions), also not a performance claim. |
| S10 | RNG sanity checks (duplicate count, Kolmogorov-Smirnov, cross-stream correlation) were light checks by a research agent's script | Random-stream description | "Light sanity checks, not a standard test battery (TestU01 and PractRand were not run)." |
| S11 | Monte Carlo tables for both models came from a private generator | Research documents only | Not to be quoted. Regenerate with the engine first. |
| S13 | Intervention costs sit outside the objective | Optimiser results, scenario comparison | "Gains shown are not net of the intervention's own cost unless the model charges it." |
| S14 | Mean-based scoring on one seed | Optimiser | "Ranked by the mean over these runs; tails and a fresh-seed recheck are not part of the ranking." |
| S12 | Run count N is 100 to 1000; results depend on seed and N | Monte Carlo, optimiser | "Result for this seed and run count." |

## 3. Prohibited unsupported claims

| ID | Forbidden claim or word | Why | Safe replacement wording |
|---|---|---|---|
| P01 | "prediction", "predicts", "forecast", "will reduce" | Output is conditional on invented assumptions; nothing is calibrated | "Scenario under the model's assumptions", "in the model, this change lowers the metric" |
| P02 | "confidence interval", "prediction interval", "credible interval" for output spread | The spread is a percentile range of simulated runs, not an inferential interval | "simulated 5th to 95th percentile range under the model's assumptions" |
| P03 | "causes", "causal effect", "attribution", "drives", "is responsible for", "determines" | A graph edge is an equation reference; interventions are in-model overrides | "depends on", "uses", "computed from", "feeds into" |
| P04 | "chaos", "chaotic", "sensitive dependence on initial conditions" | Not implemented or tested; the name is a metaphor | "The name is a metaphor; no chaos-theory claim is made." |
| P05 | "validated", "calibrated", "accurate", "realistic" | No model is compared with real data | "Illustrative model; not validated against real data" |
| P06 | "probability of failure", "real-world risk", "chance of" for breach share | The share is a frequency in simulated runs of an assumed model | "Share of simulated runs in which [metric] reached [threshold]: k of n, under the model's assumptions" |
| P07 | "global optimum", "optimal decision", "the best strategy" | Search covers only enumerated candidates; result depends on seed and run count | "Best result among N enumerated candidates for this seed and run count" |
| P08 | "M/M/c", "Erlang", steady-state queueing results | Queues are fluid approximations; no such results are computed | "Fluid approximation of a queue" |
| P09 | "global sensitivity analysis", "Sobol" | One-at-a-time sensitivity is local and ignores interactions (and is deferred, not built) | "Local one-at-a-time ranking" |
| P10 | "clinical decision support", "medical advice", "patient outcomes", "patient safety" | The clinic model is operational and fictional; no clinical content | "Fictional clinic operations example; not clinical advice" |
| P11 | "secure", "cryptographic" randomness | `fmix32-chain-v1` is not cryptographic | "Seeded, reproducible pseudo-random numbers (not for security)" |
| P12 | "AI-powered", "AI analysis", "AI-generated insights" | The product contains no AI; results come from equations. (Kiro and Claude were used to build it, which is a different statement and must be sourced from `docs/KIRO_USAGE.md`.) | "Computed by a deterministic simulation engine" |
| P13 | "identical in every browser", "bit-identical across platforms" | Expected but not verified | "Reproducible for the same seed and model; cross-browser identity not verified" |
| P14 | Any test count, coverage, speed, "runs in N seconds", or performance figure | Allowed only if produced by a recorded command | Quote the command and its recorded output, or omit |
| P15 | Any Kiro usage, spec, hook, steering file or credit figure not in `docs/KIRO_USAGE.md` | Never claim Kiro usage that did not happen | Quote `docs/KIRO_USAGE.md` only |
| P16 | Citing a reference more strongly than it was read. For Hyndman-Fan, Wilson, Little, Sterman, Forrester, Fu and Saltelli only the bibliographic record was opened (`REFERENCE_VERIFICATION.md` section 8); no paper or book text was read | Fabrication risk | Background citation only ("see", "after"). Never "validated against", "as shown in" or a page or chapter. Do not cite DoWhy, SimPy, AnyLogic or NetLogo (pages not opened) |
| P17 | Quoting the shop or clinic Monte Carlo tables, or "17.8%", "54.1%" and similar | Private generator, not the engine | Omit until regenerated with the engine |
| P18 | Quoting 626,964, 487,954, 76 subsets and similar as engine results | Research-audit values, not yet reproduced by the engine | "From the research audit; to be reproduced by the engine before quoting" |
| P19 | "Butterfly Effect shows how small changes cascade chaotically", or any reading of the name as chaos theory | Same as P04 | "Model-based scenario explorer" |
| P20 | "real data", "real customers", "real clinic" for the examples | Synthetic data only | "Synthetic example with invented numbers" |
| P21 | "proves", "proof", "guarantees", "ensures" (including for reproducibility before G4-2 passes) | Nothing is proved; gates are tests | "In our tests ...", with the recorded command |
| P22 | "exact", "precise" for computed results | Floating-point arithmetic | "Reproducible for the same inputs" |
| P23 | "impact of", "effect of", "leads to", "what will happen", "likely", "risk" as real-world statements | Same as P01 and P03 | Prefix with "in the model" or "under the model's assumptions" |
| P24 | "statistically significant" | The standard error covers Monte Carlo noise only; no test is defined | "Difference of X with Monte Carlo standard error Y" |
| P25 | "digital twin" | Implies a calibrated replica of a real system | "Illustrative model" |
| P26 | "recommendation", "recommended decision", "best decision" | The tool ranks enumerated candidates of an assumed model | "Best among the enumerated candidates" |
| P27 | "Kiro built the engine" without the limit "the deterministic engine"; any Kiro credit for Monte Carlo, the optimiser, the studio, hooks, MCP, powers or property-based tests; describing Claude Code run inside the Kiro IDE as Kiro | Honest-claims rule; the rules require a truthful Kiro write-up | Quote `KIRO_CONTRIBUTION_REGISTER.md` |
| P28 | "independent audit" without "AI-simulated" | The auditor was an AI role, not a person or firm | "A separate AI-simulated audit role" |
| P29 | "tested", "verified" for engine behaviour before its gate passes | No engine results exist yet | "Specified; pending verification" |
| P30 | "turns text into a model", or any wording that suggests automatic model drafting | Models are written as JSON equations by a person | "Runs a model written as equations" |

## How to use this register

1. Before release the red team checks the README, `src/app/strings.ts` (UI text), the Devpost text
   and the video script line by line against table 3. Any hit is a defect.
2. Each numeric or mathematical statement in public text must match a row in table 1, with its
   exact wording and status. If the status is still "pending engine verification", the claim is not
   used until the named gate has passed and the row is updated.
3. Each assumption in table 2 must be disclosed wherever its "where it appears" context is shown.
4. A claim not in table 1 is not made. Add it here first, with its basis and evidence.
5. Nothing in this register was produced by the shipped engine. Update "Evidence today" only from a
   recorded command and its output.
