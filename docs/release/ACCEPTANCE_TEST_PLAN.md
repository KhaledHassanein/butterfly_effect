# Final independent acceptance-test plan (draft)

**What this is:** the plan for the QA milestone: a gate-by-gate check of the release candidate
against `BUILD_HANDOFF.md` section 5 and the binding scientific contract
(`docs/research/SCIENTIFIC_FOUNDATION.md`).
**Status:** DRAFT, updated 4 Dec 2026. **No test in this plan has been run by its author; every
result cell is empty on purpose.** Case details were updated from the as-built engine on
`claude/core-completion` (`65e88af`, not yet on `main`; `docs/ENGINE_HANDOVER.md`). The studio is on the
unmerged branch `claude/c1-parallel-studio` and covers the deterministic path only; Monte Carlo and the
optimiser are not in its interface, so G4 and G5 browser cases (marked **[needs integration]**) cannot
pass until they are integrated and deployed. All expected values are conditional on the model's stated
assumptions and come from synthetic fixtures; nothing is a real-world prediction.
**Written by:** Claude Code (lead). Roles named below are AI-simulated, not human credentials.

## 1. Independence rules

1. The plan is executed by roles that did not write the code under test: the **QA engineer**
   (functional gates), the **independent mathematical auditor** (expected values), the
   **scientific red-team reviewer** (wording) and the **security reviewer**.
2. Testers get the repository and this plan, not the implementers' summaries.
3. Testers **report and do not fix**. A fix goes back to the owner of the path (Kiro for
   `src/core`, Claude Code for the app), then the failed case is run again.
4. Expected values come from `docs/research/VERIFICATION_BENCHMARKS.md`, which was computed before
   the engine existed. A mismatch is investigated as an engine fault first. The expected value is
   changed only with a written reason in `docs/DECISIONS.md`.
5. A result is recorded only with evidence: the exact command and its output, or a screenshot.
   Anything not run is written `not run`, never `pass`.

## 2. Entry conditions

- Feature freeze declared; `claude/core-completion`, the studio branch and any integration work merged
  to `main` by the director, in the order of `SUBMISSION_READINESS_CHECKLIST.md` section 3a; CI green
  on the commit under test.
- The commit hash under test is written at the top of the results file.
- Fresh clone, Node 22.12 or newer, `npm ci` (not `npm install`).

## 3. Test cases

Type: **A** automated (command), **M** manual in a real browser, **R** document review.
Priority: **P0** blocks release; **P1** is reported but does not block.

### G1 Install and start

| ID | Type | Pri | Step | Expected |
|---|---|---|---|---|
| G1-1 | A | P0 | Fresh clone, `npm ci` | Exit 0, lockfile unchanged (`git status` clean) |
| G1-2 | A | P0 | `npm run check` | Typecheck, lint, tests and build all exit 0. Record the real test count |
| G1-3 | M | P0 | `npm run dev`, open the page | App renders, console free of errors |

### G2 Deterministic core (benchmarks A1 to D)

| ID | Type | Pri | Step | Expected |
|---|---|---|---|---|
| G2-1 | A | P0 | Queue, demand 10, capacity 6, 3 ticks | Backlog 4, 8, 12; served 6, 6, 6 (A1) |
| G2-2 | A | P0 | Same, capacity 10 | Backlog 0, 0, 0 (A2) |
| G2-3 | A | P0 | Capacity 10 at tick 2 only | Backlog 4, 4, 8 (A3) |
| G2-4 | A | P0 | Conservation and backlog-time on A1 | 30 = 18 + 12; 24 request-ticks (A4, A5) |
| G2-5 | A | P1 | Benchmarks B, C, CB, D | Values in `VERIFICATION_BENCHMARKS.md` section 1 |
| G2-6 | M | P0 | Tester writes the A1 model JSON **by hand** and loads it through the UI | Same 4, 8, 12 on screen. Confirms the fixture is not hard-coded |

### G3 Arbitrary models and rejection

| ID | Type | Pri | Step | Expected |
|---|---|---|---|---|
| G3-1 | M | P0 | Import a model the tester invented (not in the repository); change one parameter | Outputs change accordingly, no source edit |
| G3-2 | A/M | P0 | Model with a current-tick cycle | Rejected with `E_CYCLE`; the cycle is named |
| G3-3 | A/M | P0 | Division by zero; a value that overflows to infinity; `clamp` with low above high | `E_DIV_ZERO`, `E_NON_FINITE`, `E_CLAMP_RANGE`; no NaN on screen |
| G3-4 | A/M | P0 | Duplicate id, unknown reference, `min` above `max`, `prev` on a non-state variable, nominal value outside its bounds | `E_DUPLICATE_ID`, `E_UNKNOWN_REF`, `E_INVALID_BOUNDS`, `E_PREV_NOT_STATE`, `E_PARAM_OUT_OF_BOUNDS`; each with a readable message (`min` equal to `max` is allowed by the engine) |
| G3-5 | A | P0 | Same model with variables declared in reverse order | Identical results |
| G3-6 | M | P0 | Not JSON; empty file; a 5 MB file (limit is 1,000,000 UTF-8 bytes); horizon above 1000; deeply nested input | Clear error (`E_LIMIT_EXCEEDED` for size, horizon, nesting), app stays usable, tab does not freeze |
| G3-8 | A/M | P0 | A model file with an extra, undeclared key (also `__proto__`) at any level | Rejected: `E_SCHEMA`, `reason: unrecognized_keys` (the engine is now strict). Unknown parameter-override key is also an error |
| G3-9 | A | P1 | Lone surrogate in a string; control character in a label; label over 200 characters | `E_SCHEMA` / length error. Known gap: U+202E and U+009B are accepted, so the UI must show labels as plain text (check it does) |
| G3-7 | A | P0 | Search source for `eval(`, `new Function`, `Math.random` | No match in `src/` |

### G4 Monte Carlo

| ID | Type | Pri | Step | Expected |
|---|---|---|---|---|
| G4-1 | A | P0 | All known-answer vectors in `STATISTICAL_METHODS.md` section 1.5 (S1 to S6 plus the `u` values). The auditor counts **28 uint32 values and 15 `u` values**; the task list said 34 | Exact match on every listed value. Record the count actually found |
| G4-2 | A | P0 | Same model, seed and run count, run twice; chunk sizes 1, 7, 100 and one shot | Byte-identical JSON. Browser repeat after reload is G4-9 |
| G4-3 | A | P0 | Quantiles S7; ordering on any study | p05 1.035, p50 5.1, p95 9.125; p05 ≤ p50 ≤ p95 |
| G4-4 | A | P0 | Wilson interval S8, S9 | [0.0700, 0.1981]; exact 0 and 1 at the edges |
| G4-5 | A | P0 | Study where every run fails | `E_NO_VALID_RUNS` with counts by code, no NaN |
| G4-10 | A | P0 | Run counts 99, 100, 1000, 1001, 100.5; seed -1, 2^32, 1.5 | 100 and 1000 accepted; others `E_INVALID_RUNS` (limits 100 to 1000) or `E_INVALID_SEED` |
| G4-11 | A | P1 | Partly failing model | Failures counted by code; statistics over valid runs only; a metric that overflows counts as a failed run |
| G4-6 | M | P0 **[needs integration]** | Start 1000 runs in the app, cancel midway; run again | UI stays responsive; cancel gives `E_CANCELLED` with the completed count (engine: `completedRuns`); no partial statistics; rerun equals the one-shot result |
| G4-7 | M | P1 **[needs integration]** | Same study (same seed, run count, model) in two different browser engines | Identical figures (foundation open question 2, expected but never tested; record the outcome either way) |
| G4-9 | M | P0 **[needs integration]** | Monte Carlo running **inside the web worker** in a real browser: run, reload, run again with the same seed | Results arrive from the worker, page stays responsive, results identical after reload. Worker behaviour is unverified today |
| G4-8 | R | P0 **[needs integration]** | Labels on the uncertainty view | "simulated 5th to 95th percentile range under the model's assumptions"; seed and run count shown; the paired-difference range is worded as an approximate 95% range for the Monte Carlo sampling error for this seed and run count, never "confidence interval" for outcomes or real-world significance |

### G5 Optimiser

| ID | Type | Pri | Step | Expected |
|---|---|---|---|---|
| G5-1 | A | P0 | BM-A, BM-B, BM-C, BM-D | Optimum, tie-break and frontier as in section 3 of the benchmarks file |
| G5-2 | A | P0 | Property: result equals brute force on random small cases; never over budget | Holds |
| G5-3 | A/M | P0 | 13 interventions (8192 candidates above the 4096 limit), or work above 5x10^7 | Refused with `E_LIMIT_EXCEEDED` (`limit: optimizerCandidates` or `optimizerWork`, factors stated), before any simulation; no silent sampling |
| G5-6 | A | P0 | Optimiser under uncertainty with one run failing for one candidate | That candidate is rejected (`simulation_error`), not ranked on the remaining runs. Same seed gives the same result; "do nothing" and single interventions match `runMonteCarlo` on the same seed bit for bit |
| G5-7 | A | P0 | Runner-up with at least two feasible candidates under uncertainty | Field `runnerUp` present; `distinguishable` is true only when the score differs and the whole `interval95` lies on the winner's side. Absent without uncertainty or with fewer than two feasible candidates |
| G5-8 | A | P0 | Cancel mid-optimisation; chunk sizes 1 and 7 | `E_CANCELLED` with `completedCandidates`; no partial table (design choice, audit OA-6); chunked result deep-equals one-shot |
| G5-9 | A | P1 | No budget set anywhere | Engine returns `budgetCents = Number.MAX_SAFE_INTEGER` (audit OA-4) |
| G5-4 | M | P0 **[needs integration]** | Optimiser screen | Empty set shown as a candidate; rejected candidates listed with a reason; wording "best among the enumerated candidates" (never "optimal"); with no budget the screen says "no budget", not 9007199254740991; runner-up wording says whether the winner is `distinguishable` for this seed and run count only |
| G5-10 | M | P0 **[needs integration]** | Optimiser running inside the web worker in a real browser, with cancel | Page stays responsive; result equals the engine called directly; cancel returns `E_CANCELLED` |
| G5-5 | M | P1 **[needs integration]** | Time the largest allowed search (work 5x10^7) in a browser | Record the real time. Reference only: one laptop in Node measured 6.4 to 10.5 s (spec guessed 1 to 3 s). Decides whether the cap stays (director) |

### G6 Dependency graph

| ID | Type | Pri | Step | Expected |
|---|---|---|---|---|
| G6-1 | A | P0 | Edge list of A1 against its expressions | One edge per reference, none extra |
| G6-2 | M | P0 | Add a reference to an imported model, reload | A new edge appears; previous-tick edges look different from current-tick edges |
| G6-3 | R | P0 | Graph legend and tooltips | No causal wording ("causes", "drives"); says the edge means "equation refers to" |

### G7 Studio workflow

| ID | Type | Pri | Step | Expected |
|---|---|---|---|---|
| G7-1 | M | P0 | Landing → example in one click → run → intervention → compare | Completes without a dead end |
| G7-2 | M | P0 | Three on-screen numbers compared with the engine called directly (`npx tsx`) | Equal, apart from display rounding |
| G7-3 | M | P0 | Pumpkin & Co. example (fingerprint starts `efb1b603`, 49 variables): baseline; ads plus temporary pickers; temporary pickers alone; advertising days 4 to 7 alone | Reported by the studio branch's browser report, **to be re-observed**: baseline profit 626,964 cents; baseline peak backlog 31.2 orders; ads plus temp pickers +59,625.6 (engine objective 686,589.6, handover prints 686,589.6000000002); temp pickers alone -42,240; ads days 4 to 7 alone +3,770.76. Compare with a direct engine call. The earlier figures 487,954 and 686,590 in this plan's first draft were not corroborated by either report and are withdrawn |
| G7-3a | M | P0 | Same example: advertising doubled for all 14 days (`iv_ads_always`); then the search at nominal inputs with the model's budget | Engine output in Node, release lead's run (`CORE_CHECKPOINT_REVIEW_CP3.md`), **to be re-observed in the app**: profit 487,953.76; peak backlog about 86 against 31; search: 128 candidates, 52 over budget, first: peak advertising plus temporary pickers **[search needs integration]** |
| G7-6 | M | P0 | Every feature that is not integrated (Monte Carlo, optimiser, any other "unavailable" item) | Shown as unavailable with no numbers, no chart and no placeholder values; no control returns canned output. The UI never shows a figure for a feature the app does not compute |
| G7-4 | M | P0 | Export, clear storage, import | Same model fingerprint and same results |
| G7-5 | M | P0 | Click every visible control | None is a placeholder; none shows canned output |

### G8 Build, accessibility, offline

| ID | Type | Pri | Step | Expected |
|---|---|---|---|---|
| G8-1 | A | P0 | `npm run build`, `npm run preview`, `npm run smoke` | Exit 0; smoke passes. Also re-run the studio branch's Playwright tests (its report claims 115) and record the real count |
| G8-2 | M | P0 | Whole G7-1 journey with the keyboard only | Reachable, focus always visible |
| G8-3 | M | P0 | `prefers-reduced-motion` on; first load | No animation that ignores it; no sound without a click |
| G8-4 | M | P0 | Contrast of text and chart labels (browser accessibility panel) | No failures at WCAG AA on body text |
| G8-5 | M | P0 | Offline after load; Network tab | Simulation still runs; only same-origin requests |
| G8-6 | M | P1 | 360 px wide screen | Usable; data not hidden by art |
| G8-7 | M | P1 | Page direction set to `rtl` in DevTools | Layout mirrors without overlap (logical CSS check) |

### G9 Release

| ID | Type | Pri | Step | Expected |
|---|---|---|---|---|
| G9-1 | M | P0 | Post-deploy checks D1 to D10 in `DEPLOYMENT_STRATEGY.md` | All pass on the public URL |
| G9-2 | A | P0 | `git ls-files .kiro`; `LICENSE` present | `.kiro` tracked; licence file with the real author name |
| G9-3 | R | P0 | Security checklist | Every "blocks release" item passes |
| G9-4 | R | P0 | Red team reads README, methodology, UI strings, Devpost text and video script against `SCIENTIFIC_CLAIMS_REGISTER.md` | No prohibited claim; no `[PENDING]` or `[FILL]` tag left in public text; no claim of Monte Carlo or optimiser in the app unless G4-9 and G5-10 passed (rules §4, Functionality) |
| G9-5 | R | P0 | Every number in public text traced to a recorded command | Traced, or removed |
| G9-6 | R | P0 | `docs/KIRO_USAGE.md` against commits and the Kiro write-up | Write-up claims nothing beyond the log: Kiro wrote tasks 1 to 7 and the work recovered in `bf24b08`; Claude Code wrote tasks 8 to 11, the corrections and the studio |
| G9-7 | M | P0 | Video | Public, under 3 minutes, shows the real app |

## 4. Recording results

Create `docs/release/ACCEPTANCE_RESULTS.md` at QA time with one row per case:

| ID | Result (pass / fail / not run) | Evidence (command + output, or screenshot file) | Tester role | Time (UTC) |
|---|---|---|---|---|

## 5. Exit rule

- **Release:** every P0 case is `pass`.
- **Release with a cut:** a failing or impossible P0 case (including every **[needs integration]**
  case if integration does not finish) belongs to a feature that is then removed from the UI
  **and** from every public text (it may stay as tested library code, labelled as not in the interface) (triage order: `BUILD_HANDOFF.md` section 10). The core path
  (import, simulation, graph, one intervention, tests, public URL) cannot be cut.
- **No release:** G1, G2, G3 or G9-2 fails.
- P1 failures are listed under known limitations in the README.

## 6. Minimum run if time is very short (about 30 minutes)

G1-1, G1-2, G2-6, G3-1, G3-2, G3-6, G3-8, G4-2, G5-1, G6-2, G7-1, G7-2, G7-5, G7-6, G8-5, G9-1, G9-2, G9-4. Add G4-9 and G5-10 only if Monte Carlo or the optimiser is in the deployed app.
