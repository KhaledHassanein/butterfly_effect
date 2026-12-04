# Red-team review of the release drafts (record)

**What this is:** the record of the scientific red-team review of the drafts in `docs/release/`,
and what was done about each finding.
**Date:** 4 Dec 2026. **Reviewer:** scientific red-team reviewer role (Opus, AI-simulated,
read-only). The reviewer reported; the lead (Claude Code) applied the fixes. The reviewer has
**not** re-read the fixed text, so this is not a closed audit.
**Scope reviewed:** methodology draft, claims register, Devpost draft, video script, reference
verification, and (lightly) the submission checklist and acceptance-test plan. Checked against
`docs/research/SCIENTIFIC_FOUNDATION.md`, `VERIFICATION_BENCHMARKS.md`, `REFERENCE_LIBRARY.md`
and `docs/KIRO_USAGE.md`. The reviewer had no shell: numbers were checked by hand arithmetic.

## Verdict

**First pass: fail as written** (3 critical, 13 major, 16 minor findings). The reviewer's stated
condition for "pass with required fixes" was that the three critical findings be fixed. All three
were fixed as below. **Re-check by the reviewer: not done.**

## Critical findings (false or prohibited statements in public-facing text)

| ID | Where | Problem | Action |
|---|---|---|---|
| R01 | Devpost draft, "Challenges" | Said every audit finding was about wording, not numbers. False: one finding was a wrong expected optimum in the clinic example, one a false acceptance criterion | Rewritten; the audit is now called "a separate AI-simulated audit role" |
| R02 | Video script, Kiro scene | "We built the engine with Kiro." The usage log says Kiro has implemented no code | Rewritten to what the log records, with fill-in slots for K2 and K3 |
| R03 | Video script, intervention scene | Generalised to "more advertising lowers cumulative profit" and narrated a mechanism before any engine output exists. In the research audit, doubling in the peak only raises profit | Rewritten to the 14-day doubling only; mechanism is a fill-in slot, to be spoken only if visible on screen |

## Major findings

| ID | Problem | Action |
|---|---|---|
| R04 | "Turns a written system model into equations" reads as automatic (AI) model drafting | Tagline and video line reworded; prohibition P30 added to the register |
| R05 | Kiro credited alone for steering files that Claude Code later edited; "requirements-first" not in the usage log | Reworded to match `docs/KIRO_USAGE.md` |
| R06 | Methodology omitted: bound judged on the mean, one failed run rejects, paired difference | Added |
| R07 | Pareto frontier defined wrongly ("beats on both") | Replaced by the dominance definition in methodology and register (C17) |
| R08 | "Raising the budget never worsens the best objective" stated without conditions | Conditions added (same model, seed, run count; no cap refusal) |
| R09 | Shop gain of +59,626 quoted beside a cost of 100,000 with no note that intervention cost is outside profit | Register rows C25 and S13 added; methodology limitation 16 added |
| R10 | Common random numbers described as always reducing noise | Reworded: usual, not guaranteed |
| R11 | Methodology said "only opened sources are cited", then listed unopened ones | Reference list rewritten after the records were opened (see `REFERENCE_VERIFICATION.md` section 8); Little's law removed, since no computation uses it |
| R12 | Reference report suggested citing sources seen only in search summaries | Superseded: records were opened later the same day. The citation position is now section 8 of that file |
| R13 | Wrong item count in the reference report | Corrected to 15 |
| R14 | Final-hour step could be read as "remove the tag" from an unverified sentence | Reworded: remove the tag only with recorded evidence, otherwise delete the sentence |
| R15 | Video close "many possible futures" reads as forecasting | Changed to "many modelled outcomes" |
| R16 | Video script said the claims register did not exist | Updated; the check now points to register table 3 |

## Minor findings

R17 to R31 (qualifiers on "same seed", character-code ordering, the 12-of-32 enumeration limit,
the 95% level and operator of the Wilson example, clinic marked as P1, timing consistency,
dependencies "declared, not yet used", wording of two acceptance-test rows) were applied as
proposed. R32 fell away when the submission checklist was rewritten from the official rules.

## Added on the reviewer's "missing items" list

- Methodology section 10: nine limits of the method (mean-only scoring, selection on a noisy
  mean, one failed run rejecting a candidate, percentile noise at small N, breach share, nominal
  run is not the average, tick size, floating point, intervention cost outside the objective).
- Register: claims C23 to C25, assumptions S13 and S14, prohibitions P21 to P30.

## Open questions the reviewer raised for the director

1. **The brand line.** "One decision. A thousand possible futures." (`BUILD_HANDOFF.md`, README,
   `index.html`) reads as forecasting. Not changed here: those files are outside this branch's
   scope. Keep it only next to a visible "scenario explorer, not a predictor" line, or change it.
2. **The shop's 20,000-cent picker onboarding cost** sits outside profit, so the headline gain is
   not net of it. It is the easiest number for a judge to attack. Either disclose it on screen
   (register C25) or charge it inside the model in C1.
3. **Not checked by the reviewer:** the shop's fixed parameter values in register rows S02 to S04
   beyond the seven interventions; whether section 1.5 of the statistics document holds exactly
   34 vectors; anything requiring code to run.

## What the reviewer said should not be weakened

The "it is not" table and mandatory percentile wording in the methodology; the "pending engine
verification" status on every row; the ban on quoting private-generator Monte Carlo figures; the
video notes "do not write the research numbers here" and "do not force the negative result"; the
honest Kiro note and fill-in slots in the Devpost draft; "not run, never pass" in the test plan.

## Second pass, 4 Dec 2026 (after the full engine was published)

Scope: the rewritten video script, the Devpost draft, methodology header and sections 5, 6, 10,
11, and claims register section 0. Same AI-simulated reviewer role, read-only; it re-ran no
figures. Verdicts as written: video script **fail** until RT2-01 to RT2-04 were fixed; Devpost and
methodology **pass with fixes**; register section 0 **pass**.

| ID | Severity | Finding | Action taken by the lead |
|---|---|---|---|
| RT2-01 | Critical | Video: "Kiro built the deterministic engine with its tests" overstates Kiro (parts of task 5 missing; tests and recovered code corrected by Claude Code) | Replaced with the reviewer's wording |
| RT2-02, RT2-13 | Major, minor | Devpost: same overclaim; "the calculation engine" implies all of it | "worked through tasks 1 to 7", interventions removed from the list, the missing parts and the 84 tightened test checks stated; "first, deterministic half" |
| RT2-03 | Major | Video: "Not more advertising. Better-timed advertising" is false; the peak action doubles spend on four days | Replaced |
| RT2-04, RT2-14 | Major, minor | The search's score leaves out listed action costs; some fees are not charged inside the model's profit at all | Sentence added to scene 5 and a note listing which costs are inside profit; limitation added to the Devpost text |
| RT2-05, RT2-06 | Major, minor | Scene 3 implied the backlog alone explains the profit drop; "whole system" reads as the real world | Reworded as proposed |
| RT2-07 to RT2-11 | Minor | "guesses"; "every time"; "everything you saw"; test run shown after the Kiro sentence; "in the repository" while unmerged | All reworded as proposed |
| RT2-12 | Minor | Backlog 31 and 86 not traceable | Recorded in `CORE_CHECKPOINT_REVIEW_CP3.md` section 3 |
| RT2-15 to RT2-17 | Minor | Methodology: cap "unmeasured" against one Node timing; "Monte Carlo error is reported" too broad; "every method below" includes sensitivity | Corrected |
| RT2-18 | Minor | Time stamps inconsistent | Already corrected to one time before the report arrived |

The reviewer has **not re-read** the corrected text. New questions for the director:

1. Should the example model charge the pickers' fee, the faster-restock fee and the larger order
   inside `profit` before the search is shown? Under uncertainty (seed 42) the first-ranked set
   adds exactly the two actions that cost nothing inside the score. This is a model decision for
   the studio's owner, not a release-branch change.
2. Is the Kiro sentence of RT2-01 acceptable for the video?
