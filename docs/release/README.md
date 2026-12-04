# Release preparation pack (drafts)

**What this folder is:** release and scientific-assurance documents prepared in parallel with the
engine and the studio UI (Claude Code, branch `claude/c1-parallel-studio`).
**Status:** all DRAFT, 4 Dec 2026, branch `claude/release-preparation`. Updated about 12:30 UTC
for the **final engine checkpoint on `claude/core-completion`** (`43f819a`, pull request 5).
Nothing was merged, deployed or submitted. `main` is still `8a2dc24`.
Roles named in these files are AI-simulated, not human credentials.

## Evidence register: what is shown, and at which level

Three levels are kept apart in every file. A row moves up only when the evidence named exists.

| Capability | 1. Tested in the engine | 2. Seen in the app, in a browser | 3. Released |
|---|---|---|---|
| Load and validate a model; derived graph; fingerprint | Yes | Reported by the studio branch's own browser tests (`966f9e1`); not re-run here; not merged | No |
| Deterministic simulation; interventions; compare | Yes | Same | No |
| Seeded Monte Carlo (uncertainty) | Yes | **No evidence** | No |
| Search within a budget (optimiser), nominal and under uncertainty | Yes | **No evidence** | No |
| Sensitivity analysis | Not built (deferred by the director until after P0) | Not applicable | Not applicable |

Level 1 evidence, all on synthetic fixtures (it shows the code computes what the equations say,
nothing about any real system):

- `npm run check` at `43f819a`: **404 tests in 24 files**, type check, lint and build clean.
  Re-run by the release lead on 4 Dec 2026, 14:12 Cairo, Windows 11, Node 26.
- 30 black-box checks by the release lead through the public interface, all pass
  (`CORE_CHECKPOINT_REVIEW_FINAL.md`; script in `evidence/`). Earlier: 26 checks at `65e88af`
  and 38 at `8a2dc24`.
- The engine's own three audits (on its branch), by separate AI-simulated roles.

Level 2 for Monte Carlo and the optimiser is the open gate. A local session was authorised on
4 Dec to integrate the complete engine into the studio and to prepare the "Living Observatory"
interaction design. Nothing from it is pushed yet, so **no text or video may claim these two in
the app** until acceptance rows G4 and G5 marked "needs integration" are run in a browser.

## Files

| # | File | What it gives you | Written by |
|---|---|---|---|
| 1 | `REFERENCE_VERIFICATION.md` | Which references were actually opened, and how each may be cited (read sections 7 and 8 first) | Literature researcher (Sonnet); lead addenda |
| 2 | `METHODOLOGY_DRAFT.md` | The method in plain English, with limits and a per-gate status table. Becomes `docs/METHODOLOGY.md` in C2 | Documentation specialist (Sonnet) |
| 3 | `SCIENTIFIC_CLAIMS_REGISTER.md` | Allowed claims, assumptions to disclose, forbidden claims with safe wording | Documentation specialist (Sonnet) |
| 4 | `DEPLOYMENT_STRATEGY.md` | GitHub Pages plan, fallback, post-deploy checks | Lead |
| 5 | `RELEASE_SECURITY_PRIVACY_CHECKLIST.md` | Findings (section 2b is the newest) and the release checks | Security reviewer (Sonnet); written up by the lead |
| 6 | `SUBMISSION_READINESS_CHECKLIST.md` | Official rules (read 4 Dec 2026) against today's status; run-sheet from 14:30 to the 23:00 stop | Competition and release reviewer (Sonnet) on the lead's earlier text |
| 7 | `DEVPOST_DRAFT.md` | Submission text with `[PENDING VERIFICATION]` and `[FILL]` slots | Documentation specialist (Sonnet) |
| 8 | `DEMO_VIDEO_SCRIPT.md` | Final narrative as one guided experiment (question, consequences, uncertainty, search within a budget), under three minutes, with cuts if integration is not finished | Lead |
| 9 | `ACCEPTANCE_TEST_PLAN.md` | Gate-by-gate independent test plan, G1 to G9 | Competition and release reviewer (Sonnet) on the lead's earlier text |
| 10 | `KIRO_CONTRIBUTION_REGISTER.md` | What Kiro really contributed, in five categories, against the rules | Lead |
| 11 | `CORE_CHECKPOINT_REVIEW_CP1.md`, `_CP3.md`, `_FINAL.md` | The lead's independent re-runs and black-box checks at `8a2dc24`, `65e88af` and `43f819a` | Lead |
| 12 | `LICENSE_DRAFT.txt`, `LICENSE_NOTES.md` | MIT licence text with one blank, and how to install it | Lead |
| 13 | `github-pages-deploy.workflow.draft.yml` | Manual GitHub Pages deployment, inactive until copied to `.github/workflows/` | Lead |
| 14 | `evidence/` | The scripts behind the lead's checks (kept as `.txt` so the project's lint and build ignore them) | Lead |
| 15 | `RED_TEAM_REVIEW.md` | The red-team findings, both passes, and what was done about each | Red-team reviewer (Opus); record by the lead |

## New since the last update (read these three)

1. **The answer in the shop example moves under uncertainty**
   (`CORE_CHECKPOINT_REVIEW_FINAL.md` section 3). The plan ranked first at nominal inputs
   (peak-days advertising plus temporary pickers) has a lower mean profit than doing nothing when
   the uncertain inputs are sampled (1,000 paired runs: about 34,000 to 36,000 cents lower, for seeds 42, 43 and 7), and the
   search under uncertainty ranks a different plan first. Engine level, not audited. "Nominal" is
   the most likely value of each input, not its average, so these are two different questions. The
   video script is rebuilt around "same model, two questions, two first places".
2. **Two engine limits are missing** (security review, confirmed by a run): the number of
   objectives is not capped, and a model made only of parameters escapes the work cap (a 19.7 s
   uninterrupted run was accepted). Worst case is a frozen tab for someone loading a hostile file.
3. **Third-party and generated material must be disclosed.** The competition reviewer notes many
   image files in `assets/` (not committed) whose origin this branch cannot state. The Devpost
   disclosure slot needs the operator's account of how each group was made.

## What blocks the submission today

1. Nothing new is on `main`. Order needed, each step on the director's go-ahead: merge the engine
   (pull request 5), finish and merge the studio integration, browser evidence for Monte Carlo
   and the optimiser, deployment, video, Devpost entry
   (`SUBMISSION_READINESS_CHECKLIST.md` section 4, with a keep-or-cut decision at 19:45 Cairo).
2. Monte Carlo and the optimiser have no browser evidence. Until they do, the text and the video
   use the cut versions (`DEMO_VIDEO_SCRIPT.md` section 4).
3. No `LICENSE` file at the root. Draft ready; the copyright holder's name is needed.
4. Kiro usage is real but narrow: specification, steering, the deterministic engine (tasks 1 to
   7) and unfinished work that was recovered. Tasks 8 to 11, the final corrections and the studio
   are Claude Code's. The rules leave "insufficient use of Kiro" to the judges.
5. Operator items: Devpost registration, eligibility confirmation, disclosure of the starter kit
   and images, Kiro surface used. The Kiro credit figure stays unverified and is not published.

## Director's decisions of 4 Dec 2026 (afternoon) and what they change here

| Decision | Effect on this pack |
|---|---|
| Core owner fixes the two missing limits (N9, N10) before pull request 5 merges | **Published (`b04c50a`) and re-verified by the lead at engine level:** 418 tests in 25 files, both gaps closed, shop outputs unchanged (`RELEASE_SECURITY_PRIVACY_CHECKLIST.md` section 2d). Pull request 5 now points at this commit |
| Frontend owner corrects the shop model: research fixture kept, a revised demonstration objective charges the three fees once | **Every shop figure and ranking in this folder is provisional** (notices at the top of the script, the Devpost draft and the claims register) |
| All figures and rankings recomputed before recording | One final update of methodology, claims register, Devpost draft and script, from published evidence only |
| The nominal-versus-uncertainty difference is investigated, no invented explanation | The public text states the observation and "why has not been examined" |
| GitHub Pages approved as primary host; not deployed | `DEPLOYMENT_STRATEGY.md` section 9: final configuration guidance, tried under the sub-path in a browser here |
| Licence copyright holder pending | `LICENSE_DRAFT.txt` keeps its blank |
| One cloud session owns this branch | See the note at the end of this file |

New file: `AI_ASSISTED_DISCLOSURE.md` (seven categories; what the director states, what the
repository shows, what is in the release). Red-team focused re-read and the release
classification of security findings are recorded in `RED_TEAM_REVIEW.md` and section 2c.

## Remaining release blockers (4 Dec 2026, about 13:40 UTC)

1. **Not on `main`:** the engine (pull request 5, plus the two limit fixes), the studio, the
   integration of Monte Carlo and the search, the corrected shop model.
2. **No browser evidence** for Monte Carlo and the search (level 2), and nothing public (level 3).
3. **Figures:** all shop numbers await the corrected model; the video cannot be recorded before.
4. **`LICENSE`** missing at the root: needs the copyright holder's name from the director.
5. **Disclosure:** the director's answers to the seven questions in `AI_ASSISTED_DISCLOSURE.md`
   (which tool made which file; whether unused exploration is mentioned at all).
6. **Operator items:** Devpost registration and eligibility, Kiro surface used, deployment
   go-ahead, the video, the Devpost form.
7. **Security:** nothing blocks today; eight findings ship only if their named check passes on
   the final build (section 2c).

## Decisions waiting for the director

- **New:** may the core owner add the two missing limits (objectives and constraints per model;
  parameter-only models in the work estimate) before the engine is merged? Recommended: yes, it is
  a few lines and a test. Otherwise they are listed as known limits (already in the Devpost draft).
- **New:** who explains why the two rankings differ in the shop example (which uncertain input)?
  Until someone does, the video states the fact and no reason.
- **New:** should the three fees that sit outside profit (picker onboarding, faster restock,
  larger restock) be charged inside the shop model before release? It would remove the easiest
  objection a judge can raise, and it changes every profit figure, so it must happen before any
  recording. It is the studio session's file.
- Copyright holder for the licence.
- Hosting: GitHub Pages as primary; approve copying the workflow draft into `.github/workflows/`.
- Security findings N4, N5 (studio): before or after submission.
- The two earlier red-team questions (brand line; picker onboarding cost).
- Apply the statuses to `docs/research/REFERENCE_LIBRARY.md` (not edited here).

Decided on 4 Dec 2026 and no longer open: the work cap is kept provisionally (subject to browser
responsiveness and cancellation tests); a search with no budget is allowed; unsafe direction and
control characters are refused; sensitivity analysis waits until after P0.

## Branch ownership

Commit `cb011d0` on this branch was pushed by a session on the director's PC while this cloud
session was also writing here; the two were merged without conflict (`ae02680`). From now on this
cloud session fetches and fast-forwards before every commit and assumes it is the only writer. If
another session must write under `docs/release/`, it should say so through the director first.

## Public release verification (4 Dec 2026, 20:22 UTC)

https://khaledhassanein.github.io/butterfly_effect/ was loaded in a headless Chromium browser from the release session: the example opened, a nominal search showed 686,590 (the engine's first place), a Monte Carlo study showed its percentile ranges, no image failed to load, every request went to `khaledhassanein.github.io`, and there were no console errors or HTTP errors. Cancel was not manually exercised. Kiro surface: Kiro IDE (founder's statement); Kiro credit amount not verified.
