# Release preparation pack (drafts)

**What this folder is:** release and scientific-assurance documents prepared in parallel with the
engine (Kiro) and the studio UI (Claude Code, branch `claude/c1-parallel-studio`).
**Status:** all DRAFT, 4 Dec 2026, branch `claude/release-preparation`. First written against
`origin/main` at `38df34d` (no engine, no studio); updated about 11:30 UTC against `8a2dc24`, where
the **deterministic engine is published** and Monte Carlo, the optimiser and the studio are not.
The only test results reported are those re-run in `CORE_CHECKPOINT_REVIEW_CP1.md`. Nothing was
deployed or submitted.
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
| 8 | `DEMO_VIDEO_SCRIPT.md` | Under-three-minute script, 90-second fallback, recording checklist | Documentation specialist (Sonnet) |
| 9 | `ACCEPTANCE_TEST_PLAN.md` | Gate-by-gate independent test plan, G1 to G9 | Lead |
| 10 | `KIRO_CONTRIBUTION_REGISTER.md` | What Kiro really contributed, in five categories, against the rules | Lead |
| 11 | `CORE_CHECKPOINT_REVIEW_CP1.md` | Independent re-run and 38 black-box checks of the published engine; three faults | Lead |
| 12 | `LICENSE_DRAFT.txt`, `LICENSE_NOTES.md` | MIT licence text with one blank, and how to install it | Lead |
| 13 | `github-pages-deploy.workflow.draft.yml` | Manual GitHub Pages deployment, inactive until copied to `.github/workflows/` | Lead |
| — | `RED_TEAM_REVIEW.md` | The red-team findings and what was done about each | Red-team reviewer (Opus); record by the lead |

## What blocks the submission today (from these files)

1. Monte Carlo, optimiser and studio are not on `main`; no deployment, no video (gates G4, G5,
   G7 to G9).
2. No `LICENSE` file at the root. Draft ready; the copyright holder's name is needed.
3. Kiro usage is real but narrow: specification, steering and the deterministic engine. Kiro has
   reached its usage limit. The rules leave "insufficient use of Kiro" to the judges.
4. Three engine faults from the independent review (CR-1 to CR-3), the first one worth fixing
   before release.
5. Operator items: Devpost registration, eligibility confirmation, disclosure of the starter kit,
   Kiro credit figure and Kiro surface used.

## Decisions waiting for the director

- Copyright holder for the licence.
- Hosting: GitHub Pages as primary; approve copying the workflow draft into `.github/workflows/`.
- Who fixes CR-1 to CR-3 and security findings F3, F4, F6 in `src/core`, now that Kiro has stopped.
- Recovered Kiro work: commit it as found before completing it (register section 5), or count it
  as Claude Code's.
- The two red-team questions (brand line; picker onboarding cost).
- Apply the proposed rows to `docs/KIRO_USAGE.md` and the statuses to
  `docs/research/REFERENCE_LIBRARY.md` (not edited here).
