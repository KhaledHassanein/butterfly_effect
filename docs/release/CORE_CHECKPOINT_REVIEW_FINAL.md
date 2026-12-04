# Independent review of the engine's final checkpoint (`43f819a`)

**What this is:** the release lead's own check of the engine on branch `claude/core-completion` at
commit `43f819a` (the final checkpoint, with the director's rulings of 4 Dec 2026). It follows
`CORE_CHECKPOINT_REVIEW_CP3.md`, which covered `65e88af`.
**Status:** 4 Dec 2026, 14:12 to 14:40 Cairo (12:12 to 12:40 UTC). Done by Claude Code (release
lead, Claude Fable 5.2), which did not write the engine. It is a black-box check through the
public interface plus a re-run of the gates, not a line-by-line audit.
**Limits:** run in Node 26 on the development PC (Windows 11), **not in a browser and not inside
the studio**. Every model is synthetic. Nothing here says the model matches any real system.

## 1. What was re-run

| Check | Command | Result |
|---|---|---|
| All gates | `npm run check` (type check, lint, tests, production build) | Exit code 0 |
| Test suite | part of the above | **404 tests in 24 files pass** (matches the handover) |
| Change since the last review | `git diff 65e88af 43f819a` | 8 engine files, 5 test files; no new dependency |

## 2. My own checks (30, all pass)

The script is kept in `evidence/final-checks.mts.txt`. It calls only exports of
`src/core/index.ts` and was written without reading the engine's tests.

### 2a. The corrections of the final checkpoint

| Correction (handover) | What I checked | Result |
|---|---|---|
| Limit on metrics | 32 metrics accepted; 33 refused | `E_LIMIT_EXCEEDED`, `limit: "metrics"`, 33 above 32 |
| Limit on thresholds | 32 accepted; 33 refused | `E_LIMIT_EXCEEDED`, `limit: "thresholds"` |
| Share of flagged runs | `flaggedRuns.share` equals flagged / valid | Holds (0 flagged in the shop example) |
| Unsafe text in a label | U+202A, U+202E, U+2066, U+2069 | Refused: `E_SCHEMA`, `reason: "directionalControl"`, path names the label |
| Control characters | U+0085, U+009B | Refused: `reason: "controlCharacter"` |
| Right-to-left text still works | An Arabic label; U+200F; U+061C | Accepted |
| Same rule for scenario ids | A scenario id containing U+202E | Refused |
| Cancelled search | Cancel after 10 of 128 candidates | `E_CANCELLED` with all 128 rows (8 feasible, 52 rejected, 68 `not_evaluated`), no winner, no ranking |
| Search with no budget | The shop with its budget constraint removed | Runs; `budgetCents` is `Number.MAX_SAFE_INTEGER`; nothing rejected for budget |
| Runner-up counted in the cap | Work units under uncertainty | (76 + 2) × 200 runs × 14 days × 142 nodes = 31,012,800, as reported |
| Chunked Monte Carlo | Chunks of 37 runs against one call | Identical |
| Reproducibility | Monte Carlo and the search under uncertainty, same seed twice | Byte-identical |
| Global objects | `Object.prototype` after all of the above | Unchanged |

Not checked by me: `pairedDifferenceUnavailable` (it needs a model in which every scenario run
fails while the baseline is valid; the engine's own regression test covers it, and I did not
build one), and the 11 property tests beyond seeing them pass in the suite.

### 2b. The fictional shop example, again

Same model as before (`pumpkin-co.model.json` from branch `claude/c1-parallel-studio`,
fingerprint `sha256:efb1b603ae0d…2774`). These are **engine outputs for a synthetic model,
obtained in Node, not seen in the app**. Every figure of the earlier review is unchanged.

| Quantity (cumulative profit at day 14, in cents) | Engine output at `43f819a` | Earlier review |
|---|---|---|
| Baseline, nominal inputs | 626,964 | same |
| Doubled advertising, all 14 days | 487,953.76 | same |
| Peak-days advertising alone | 630,734.76 | same |
| Temporary pickers alone | 584,724 | same |
| Peak backlog (orders): baseline / doubled advertising | 31.2 / 86.1 | 31 / 86 |
| Search, budget 300,000: candidates / feasible / over budget | 128 / 76 / 52 | same |
| First-ranked at nominal inputs | peak advertising + temporary pickers: 686,589.60, cost 100,000 | same |
| Every feasible candidate against a direct `simulate` call; my own scan for the winner | All 76 equal; same winner | — |
| Frontier (cost; objective) | (0; 626,964), (80,000; 630,734.76), (100,000; 686,589.60) | same |
| 1,000 runs, seed 42, baseline profit | mean 604,986; 5th, 50th, 95th percentiles 365,884 / 618,282 / 773,802; 1,000 valid | same |
| Search under uncertainty, seed 42, 200 runs per candidate | first: peak advertising + temporary pickers + faster restock + larger restock, mean 684,272, cost 145,000 | same |
| Search with the budget removed, nominal inputs | first: doubled advertising + larger restock + temporary pickers, 756,841.60, cost 315,000; 32 candidates rejected for conflicting overrides | new |

## 3. A new observation that changes the story (engine level, not audited)

I ran the nominal winner as a scenario in a Monte Carlo study (seed 42, 1,000 runs, paired with
the baseline run by run):

| Scenario | Mean profit | 5th to 95th percentile | Mean paired difference from baseline (standard error) |
|---|---|---|---|
| Baseline | 604,986 | 365,884 to 773,802 | — |
| Peak advertising + temporary pickers (the winner at nominal inputs) | 570,274 | 339,529 to 728,793 | **−34,713** (2,188) |
| Doubled advertising, all 14 days | 465,600 | 350,535 to 532,730 | −139,386 (3,524) |

Reading, for this model and this seed only:

- The plan that ranks first when every input sits at its nominal value has a **lower mean than
  doing nothing** once the uncertain inputs are sampled. A result at nominal inputs is not the
  average result (methodology section 10 already says so; here it changes the ranking).
  "Nominal" means the most likely value of each range (the middle of a flat range). It is **not**
  the expected value: two of the four ranges are lopsided (peak traffic: most likely 1.8, average
  1.93; restock lead time: most likely 5 days, average 5.67). The two rankings answer two
  different questions; neither is "the answer".
- The search under uncertainty ranks a different set first (it adds faster and larger
  restocking). Its runner-up comparison: mean difference 64,698, standard error 8,212,
  approximate 95% range for the sampling error 48,601 to 80,794, `distinguishable: true`.
- The top three differ between the two modes. Nominal: peak advertising + pickers; then that
  plus discount and larger restock; then that plus faster restock. Under uncertainty: the
  four-part set above (684,272); then peak advertising + faster restock + pickers (619,574).

Consequences for the release texts: the video and the Devpost text must not present "peak
advertising + temporary pickers" as the answer if the app also shows uncertainty. The honest
story is stronger: the answer changes when uncertainty is taken into account
(`DEMO_VIDEO_SCRIPT.md` is rewritten around this). These figures come from three seeds and one model, and were
checked by nobody else; none may be quoted publicly before it is seen in the app.
Nobody has examined **why** the two modes disagree (which uncertain input is responsible); that
is a question for the model's author, and until it is answered no mechanism may be narrated.

### 3a. Recheck asked for by the second red-team pass (script: `evidence/s02-recheck.mts.txt`)

The reviewer asked three things before the observation is used. All three were run (Node, same
engine commit, same model file).

| Question | Result |
|---|---|
| Does the restock ever fail to arrive when the lead time is sampled (an earlier research-audit defect, M2)? | No. The model's `receipts` equation uses "on or after" tests, and a restock was received in every run of every scenario below (0 runs without one) |
| Which costs are inside profit? | Advertising spend and picker wages are inside the profit equation. The picker onboarding fee (20,000), the faster-restock fee (30,000) and the larger-restock fee (15,000) count against the budget only. So the four-part plan carries 65,000 of fees outside its profit figure, the nominal winner 20,000 |
| Does the observation survive a fresh seed? | Yes, for the three seeds tried (table below) |

Mean paired difference from the baseline, in cents, with its standard error (1,000 runs each):

| Seed | Baseline mean | Peak advertising + pickers (nominal winner) | Four-part plan (first under uncertainty) |
|---|---|---|---|
| 42 | 604,986 | -34,713 (2,188) | +90,486 (2,951) |
| 43 | 609,746 | -35,611 (2,159) | +82,955 (2,681) |
| 7 | 601,093 | -33,765 (2,155) | +81,812 (2,812) |

Search under uncertainty at 300 runs per candidate, seeds 42, 43 and 7: the same four-part plan
ranks first each time; doing nothing ranks 5th of 76; the nominal winner ranks 19th, 19th, 17th.

Reading: inside this model the sign of both differences is stable across these seeds, and the
gaps are many standard errors wide. After taking the 65,000 of outside fees off by hand, the
four-part plan's paired gain is about 17,000 to 25,000, still positive but much smaller than its
headline. This says nothing about a real shop. Still unexplained: which uncertain input drives
the difference (the reviewer suspects the lopsided restock lead time; **not examined**).

## 4. Earlier observations: where they stand

| ID | Observation | Now |
|---|---|---|
| CR-4 | `interval95` invites the words "confidence interval" | Open, for the interface: call it "approximate 95% range for the Monte Carlo sampling error of the difference, for this seed and run count" |
| CR-5 | No budget is reported as `Number.MAX_SAFE_INTEGER` | Decided: a search with no budget is allowed; the interface must print "No budget constraint" |
| CR-6 | First-ranked set differs between nominal inputs and uncertainty | Confirmed and sharpened in section 3 |
| CR-7 | Work cap unmeasured in a browser | Decided: kept provisionally, subject to browser responsiveness and cancellation tests. Still not measured in a browser |

## 5. Not checked

- Anything in a browser, in the web worker, or across two browsers.
- The engine's source line by line (the engine's two audit reports and its final regression
  review cover that; all three are by AI-simulated roles).
- Speed. One timing of my whole script: about 12 s including start-up; no separate measurement.
- Sensitivity analysis: deferred by the director until after the P0 release.
