# Release preparation pack (drafts)

**What this folder is:** release and scientific-assurance documents prepared in parallel with the
engine (Kiro) and the studio UI (Claude Code, branch `claude/c1-parallel-studio`).
**Status:** all DRAFT, 4 Dec 2026, branch `claude/release-preparation`. Updated about 12:15 UTC
for the **full engine published on `claude/core-completion`** (`65e88af`). Three levels are kept
apart in every file: tested in the engine; seen in the app in a browser; released. Today the
deterministic path is at the second level by the studio branch's own report, Monte Carlo and the
optimiser are at the first level only, and nothing is released. `main` is still `8a2dc24`.
Test results reported here are only those re-run in the two `CORE_CHECKPOINT_REVIEW` files.
Nothing was merged, deployed or submitted.
Roles named in these files are AI-simulated, not human credentials.

| # | File | What it gives you | Written by |
|---|---|---|---|
| 1 | `REFERENCE_VERIFICATION.md` | Which references were actually opened, and how each may be cited (read sections 7 and 8 first) | Literature researcher (Sonnet); lead addenda |
| 2 | `METHODOLOGY_DRAFT.md` | The method in plain English, with limits and a per-gate status table. Becomes `docs/METHODOLOGY.md` in C2 | Documentation specialist (Sonnet) |
| 3 | `SCIENTIFIC_CLAIMS_REGISTER.md` | Allowed claims, assumptions to disclose, forbidden claims with safe wording | Documentation specialist (Sonnet) |
| 4 | `DEPLOYMENT_STRATEGY.md` | GitHub Pages plan, fallback, post-deploy checks | Lead |
| 5 | `RELEASE_SECURITY_PRIVACY_CHECKLIST.md` | Findings today and the release checks | Security reviewer (Sonnet); written up by the lead |
| 6 | `SUBMISSION_READINESS_CHECKLIST.md` | Official rules (read 4 Dec 2026) against today's status; final-hour run-sheet | Documentation specialist; rewritten by the lead from the rules |
| 7 | `DEVPOST_DRAFT.md` | Submission text with `[PENDING VERIFICATION]` and `[FILL]` slots | Documentation specialist (Sonnet) |
| 8 | `DEMO_VIDEO_SCRIPT.md` | Final narrative as one guided experiment (question, consequences, uncertainty, search within a budget), with cuts if integration is not finished | Lead |
| 9 | `ACCEPTANCE_TEST_PLAN.md` | Gate-by-gate independent test plan, G1 to G9 | Lead |
| 10 | `KIRO_CONTRIBUTION_REGISTER.md` | What Kiro really contributed, in five categories, against the rules | Lead |
| 11 | `CORE_CHECKPOINT_REVIEW_CP1.md` | Independent re-run and 38 black-box checks of the published engine; three faults | Lead |
| 11a | `CORE_CHECKPOINT_REVIEW_CP3.md` | Independent re-run of the completed engine (380 tests), 26 own checks, and the shop example through the engine | Lead |
| 12 | `LICENSE_DRAFT.txt`, `LICENSE_NOTES.md` | MIT licence text with one blank, and how to install it | Lead |
| 13 | `github-pages-deploy.workflow.draft.yml` | Manual GitHub Pages deployment, inactive until copied to `.github/workflows/` | Lead |
| — | `RED_TEAM_REVIEW.md` | The red-team findings and what was done about each | Red-team reviewer (Opus); record by the lead |

## What blocks the submission today (from these files)

1. Nothing new is on `main`. Order needed (director's merges): engine branch, studio branch,
   then connecting Monte Carlo and the optimiser to the interface
   (`SUBMISSION_READINESS_CHECKLIST.md` section 3a). No deployment, no video yet.
2. Monte Carlo and the optimiser have no browser evidence. Until they do, the text and the video
   use the cut versions (`DEMO_VIDEO_SCRIPT.md` section 4).
3. No `LICENSE` file at the root. Draft ready; the copyright holder's name is needed.
4. Kiro usage is real but narrow: specification, steering, the deterministic engine (tasks 1 to
   7) and unfinished work that was recovered. Tasks 8 to 11 and the studio are Claude Code's. The
   rules leave "insufficient use of Kiro" to the judges.
5. Operator items: Devpost registration, eligibility confirmation, disclosure of the starter kit,
   Kiro credit figure and Kiro surface used.

Earlier engine faults CR-1 to CR-3 are fixed on the engine branch (checked).

## Decisions waiting for the director

- Copyright holder for the licence.
- Hosting: GitHub Pages as primary; approve copying the workflow draft into `.github/workflows/`.
- From the engine handover: keep or lower the work cap; whether a search with no budget may run.
- Security findings N1, N3 (engine) and N4, N5 (studio): before or after submission.
- The two earlier red-team questions (brand line; picker onboarding cost).
- Apply the statuses to `docs/research/REFERENCE_LIBRARY.md` (not edited here).
