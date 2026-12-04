# Release preparation pack (drafts)

**What this folder is:** release and scientific-assurance documents prepared in parallel with the
engine (Kiro) and the studio UI (Claude Code, branch `claude/c1-parallel-studio`).
**Status:** all DRAFT, 4 Dec 2026, branch `claude/release-preparation`. Written against
`origin/main` at `38df34d`, where **no engine and no studio exist**. Nothing here reports a test
result, a performance figure or a validation of the product. Nothing was deployed or submitted.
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
| — | `RED_TEAM_REVIEW.md` | The red-team findings and what was done about each | Red-team reviewer (Opus); record by the lead |

## What blocks the submission today (from these files)

1. No engine, no studio, no deployment, no video (gates G2 to G9 not started on `main`).
2. No `LICENSE` file. The rules require one that GitHub shows in the repository's About section.
3. Kiro usage on record is one specification session. The rules disqualify "insufficient use of
   Kiro"; K2 (engine) and K3 (hook) must really happen and be logged.
4. Operator items: Devpost registration, eligibility confirmation, disclosure of the starter kit.

## Decisions waiting for the director

- Hosting: GitHub Pages as primary (`DEPLOYMENT_STRATEGY.md` section 8).
- Pass security findings F2, F3, F4, F6 to Kiro for `src/core`.
- The two red-team questions (brand line; picker onboarding cost).
- Apply the proposed status updates to `docs/research/REFERENCE_LIBRARY.md` (not edited here).
