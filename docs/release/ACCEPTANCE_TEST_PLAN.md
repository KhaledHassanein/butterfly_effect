# Final independent acceptance-test plan (draft)

**What this is:** the plan for the QA milestone: a gate-by-gate check of the release candidate
against `BUILD_HANDOFF.md` section 5 and the binding scientific contract
(`docs/research/SCIENTIFIC_FOUNDATION.md`).
**Status:** DRAFT, 4 Dec 2026. **No test in this plan has been run.** Every result cell is empty on
purpose. The engine (`src/core`) and the studio UI do not exist on the branch this was written on.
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

- Feature freeze declared; K2, C1 and C2 merged to `main`; CI green on the commit under test.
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
| G3-3 | A/M | P0 | Division by zero; a value that overflows to infinity | `E_DIV_ZERO`, `E_NON_FINITE`; no NaN on screen |
| G3-4 | A/M | P0 | Duplicate id, unknown reference, `min ≥ max`, `prev` on a non-state variable | Each rejected with a specific code and readable message |
| G3-5 | A | P0 | Same model with variables declared in reverse order | Identical results |
| G3-6 | M | P0 | Not JSON; empty file; a 5 MB file; excessive horizon | Clear error, app stays usable, tab does not freeze |
| G3-7 | A | P0 | Search source for `eval(`, `new Function`, `Math.random` | No match in `src/` |

### G4 Monte Carlo

| ID | Type | Pri | Step | Expected |
|---|---|---|---|---|
| G4-1 | A | P0 | All 34 known-answer vectors in `STATISTICAL_METHODS.md` section 1.5 (S1 to S6 plus the `u` values) | Exact match |
| G4-2 | A/M | P0 | Same model, seed and run count, run twice (and after a page reload) | Identical results, digit for digit |
| G4-3 | A | P0 | Quantiles S7; ordering on any study | p05 1.035, p50 5.1, p95 9.125; p05 ≤ p50 ≤ p95 |
| G4-4 | A | P0 | Wilson interval S8, S9 | [0.0700, 0.1981]; exact 0 and 1 at the edges |
| G4-5 | A | P0 | Study where every run fails | `E_NO_VALID_RUNS` with counts, no NaN |
| G4-6 | M | P0 | Start 1000 runs, cancel midway; run again | UI stays responsive; cancel works; rerun matches G4-2 |
| G4-7 | M | P1 | Same study in a second browser engine | Identical figures (foundation open question 2; record the outcome either way) |
| G4-8 | R | P0 | Labels on the uncertainty view | "simulated 5th to 95th percentile range under the model's assumptions"; seed and run count shown |

### G5 Optimiser

| ID | Type | Pri | Step | Expected |
|---|---|---|---|---|
| G5-1 | A | P0 | BM-A, BM-B, BM-C, BM-D | Optimum, tie-break and frontier as in section 3 of the benchmarks file |
| G5-2 | A | P0 | Property: result equals brute force on random small cases; never over budget | Holds |
| G5-3 | A/M | P0 | More than 12 interventions, or work above the cap | Refused with `E_LIMIT_EXCEEDED`; no silent sampling |
| G5-4 | M | P0 | Optimiser screen | Empty set shown as a candidate; rejected candidates listed with a reason; wording "best among the enumerated candidates" |
| G5-5 | M | P1 | Time the largest allowed search in a browser | Record the real time; sets the work cap (open question 1) |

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
| G7-3 | M | P0 | Ecommerce: doubled advertising for 14 days; peak advertising + temporary pickers | Deterministic run at nominal values: engine reproduces 487,954 against baseline 626,964, and 686,590 **[only if the converted model is merged; otherwise `not run`]** |
| G7-4 | M | P0 | Export, clear storage, import | Same model fingerprint and same results |
| G7-5 | M | P0 | Click every visible control | None is a placeholder; none shows canned output |

### G8 Build, accessibility, offline

| ID | Type | Pri | Step | Expected |
|---|---|---|---|---|
| G8-1 | A | P0 | `npm run build`, `npm run preview`, `npm run smoke` | Exit 0; smoke passes |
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
| G9-4 | R | P0 | Red team reads README, methodology, UI strings, Devpost text and video script against `SCIENTIFIC_CLAIMS_REGISTER.md` | No prohibited claim; no `[PENDING]` or `[FILL]` tag left in public text |
| G9-5 | R | P0 | Every number in public text traced to a recorded command | Traced, or removed |
| G9-6 | R | P0 | `docs/KIRO_USAGE.md` against commits and the Kiro write-up | Write-up claims nothing beyond the log |
| G9-7 | M | P0 | Video | Public, under 3 minutes, shows the real app |

## 4. Recording results

Create `docs/release/ACCEPTANCE_RESULTS.md` at QA time with one row per case:

| ID | Result (pass / fail / not run) | Evidence (command + output, or screenshot file) | Tester role | Time (UTC) |
|---|---|---|---|---|

## 5. Exit rule

- **Release:** every P0 case is `pass`.
- **Release with a cut:** a failing P0 case belongs to a feature that is then removed from the UI
  **and** from every public text (triage order: `BUILD_HANDOFF.md` section 10). The core path
  (import, simulation, graph, one intervention, tests, public URL) cannot be cut.
- **No release:** G1, G2, G3 or G9-2 fails.
- P1 failures are listed under known limitations in the README.

## 6. Minimum run if time is very short (about 30 minutes)

G1-1, G1-2, G2-6, G3-1, G3-2, G3-6, G4-2, G5-1, G6-2, G7-1, G7-2, G7-5, G8-5, G9-1, G9-2, G9-4.
