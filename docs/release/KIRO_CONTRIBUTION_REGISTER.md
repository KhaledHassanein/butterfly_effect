# Kiro contribution register

**What this is:** an account of what the Kiro agent actually contributed to Butterfly Effect, kept
apart from what Claude Code contributed, with the evidence for each entry. It is the source for
the "How Kiro was used" text in the submission.
**Status:** 4 Dec 2026, about 12:55 UTC, from `origin/main` at `8a2dc24`, the snapshot branch at
`bf24b08` and the completed engine on `claude/core-completion` at `43f819a` (final checkpoint). Kept on the release
branch so that it does not collide with agents editing `docs/KIRO_USAGE.md`; section 8 gives the
rows proposed for that file.
**Written by:** Claude Code (lead of the release branch).

## 1. Rules of this register

1. An entry counts as **Kiro** only if the Kiro agent produced it in a Kiro session, and a public
   commit shows it.
2. **Claude Code running inside the Kiro IDE window is Claude Code, not Kiro.** It is entered in
   section 6 however the editor was opened.
3. Work Kiro started and another agent finished is entered as **recovered** (section 5), naming
   which part is whose. It is not rounded up to "Kiro".
4. Nothing is entered in advance. Empty sections stay empty.
5. Credit figures come from the Kiro interface. A figure not yet read from it is written `TBD`.

**Limit of the evidence.** Git records the operator as author of every commit. The two Kiro
commits carry no `Co-Authored-By` line, while every Claude Code commit carries one; the commit
messages and `docs/BUILD_STATUS.md` name Kiro. That is consistent with the entries below, but git
cannot prove which agent typed a file. The entries rest on the operator's record of each session.
If Kiro keeps a session history, a screenshot of it is the strongest evidence and should be kept.

## 2. Actual Kiro specifications and steering

| Item | Commit | What Kiro produced | Later history |
|---|---|---|---|
| K1 specification session | `df40a98` | `.kiro/specs/core-computational-engine.md` (requirements-first specification), `.kiro/tasks.md` (177 lines), three steering files: `core-engine.md` (121 lines), `scientific-integrity.md` (76), `agent-ownership.md` (51); and a root `SCIENTIFIC_FOUNDATION.md` (230) | Kiro ran before the research was merged. In S1 (`60ce285`) Claude Code, with the director's authorisation, moved and rewrote the specification and task list against the audited research, added `design.md`, and edited all three steering files. **What is in `.kiro/` today is joint work.** Kiro's own text is preserved at `df40a98` |
| Task list kept current | `8a2dc24` | `.kiro/specs/computational-core/tasks.md`: tasks 1 to 7 and checkpoint CP1 ticked | — |

Credits: about 4.44 for K1 (Kiro's own estimate, not a billing figure).
Not on record: hooks (the `.kiro/` folder has no hooks directory), MCP, powers, custom agents.

## 3. Kiro's published deterministic engine

| Item | Commit | What Kiro produced | Status |
|---|---|---|---|
| K2A checkpoint CP1, tasks 1 to 7 of the specification | `8a2dc24` on `main` | 14 files in `src/core/`, 2,087 lines: error registry, limits, model types, validation, expression evaluator, evaluation order and cycle detection, simulation loop, metric aggregation, scenario comparison, dependency graph, canonical JSON, SHA-256, fingerprint, public interface | Published. Implements the deterministic half of the specification |

Credits: `TBD` in `docs/KIRO_USAGE.md` (to be read from the Kiro interface by the operator).
The engine was built from the reconciled specification and its numbered tasks, so this is the
project's one real instance of **spec-driven development with Kiro**: specification, then design,
then tasks, then implementation task by task, then a checkpoint.

## 4. Kiro's verified tests

| Item | Commit | What Kiro produced | Verification |
|---|---|---|---|
| Engine tests | `8a2dc24` | 9 test files in `tests/core/` (1,485 lines, 109 tests) and 5 benchmark fixture files (442 lines) | **Re-run independently** by this branch on 4 Dec 2026: 109 engine tests pass (117 with the 8 asset tests); `npm run check` green. See `CORE_CHECKPOINT_REVIEW_CP1.md` |

"Verified" here means: re-run by an agent that did not write them, and the main benchmark values
reproduced through separately written models. It does not mean the tests are complete. The same
review found three faults the tests do not cover (CR-1 to CR-3), and found **no property-based
test** in the core, so property-based testing must not be credited to Kiro.

## 5. Recovered unfinished Kiro changes

**One item, preserved as found, then reviewed and corrected by Claude Code. Confirmed 4 Dec 2026.**

| Item | Commit | What Kiro left, as found | What happened to it |
|---|---|---|---|
| Unfinished K2A work after CP1 | `bf24b08` on branch `kiro/k2a-recovery-snapshot` (kept as the record, never merged on its own) | `src/core/simulate.ts`: checks on parameter overrides, a lookup table, a bound-violation warning per tick and a total count. `src/core/selection.ts` (new, 183 lines): cost of a selection and helpers comparing a metric between scenarios. `tests/core/selection.test.ts` (new, 23 tests). 140 tests passed on that tree; unreviewed by its own account | Taken into `claude/core-completion` and **changed** in checkpoint 1 (`13c44ff`): `simulate.ts` rewritten on Kiro's base (parameter checks kept and completed; the per-tick warning replaced by one warning per variable with a count, as the design says); `selection.ts` and its test edited (about 100 lines changed in each direction across the two files); the helpers were wired into the public interface |

Basis for calling the snapshot Kiro's: the commit message and `docs/ENGINE_HANDOVER.md` state that
it is Kiro's uncommitted work, unmodified, committed by Claude Code only to preserve it. That is
the operator's and the committing agent's statement; git cannot show it.

Also on record in the handover: `tasks.md` task 5.1 was ticked by Kiro although
`interventions.ts`, `checkSelection`, `computeMetric` and four named test files did not exist.
Claude Code wrote the missing parts. **Do not describe task 5 as completed by Kiro.**

How it may be described: "Kiro left unfinished changes, which were preserved unchanged on a
separate branch and then reviewed, corrected and completed with Claude Code." The snapshot is
**not** counted in sections 3 or 4. Its 23 tests did not reach the completed branch unchanged, so
they are not added to "Kiro's verified tests".

Kiro's own test files from `8a2dc24` were also edited in checkpoint 1: 84 silent early returns
(`if (!x.ok) return;`, which let a failing case pass) were replaced by a throw, and 8 expectations
were changed to the specific error codes of the specification. So the count "109 Kiro tests"
is true **at commit `8a2dc24` only**; on the completed branch those files are joint work.

## 6. Subsequent Claude Code implementation

Entered so that the submission does not attribute it to Kiro. Source: `docs/ENGINE_HANDOVER.md`
and `docs/KIRO_USAGE.md` on `claude/core-completion`, checked against the commits.

| Item | Where | Status |
|---|---|---|
| Research foundation, benchmarks and audit (R1) | `docs/research/` | On `main` |
| Reconciliation of the Kiro specification (S1) | `60ce285` | On `main` |
| Deterministic corrections on the recovered work: input scan, strict schema, semantic checks, specific error codes, prototype-safe tables, `checkSelection`, `computeMetric`, hardening and metrics tests | `13c44ff` (checkpoint 1) | Published on `claude/core-completion`, **not on `main`**. 218 tests at that checkpoint by its own record |
| Tasks 8, 9, 10: random streams, distributions, statistics, common random numbers, seeded Monte Carlo, chunking and cancellation | `da5d4c2` (checkpoint 2) | Same branch. 319 tests at that checkpoint by its own record |
| Evaluator speed-up | `6af8f32` | Same branch |
| Task 11: exhaustive budget-constrained optimiser, ranking, frontier, uncertainty mode; fixtures BM-A to BM-D; audit fixes | `65e88af` (checkpoint 3) | Same branch. 380 tests in 22 files at that checkpoint, re-run independently by this review (`CORE_CHECKPOINT_REVIEW_CP3.md`) |
| Final checkpoint: limits on metrics and thresholds, unavailable paired difference, share of flagged runs, runner-up counted in the work cap, partial table on cancel, refusal of unsafe direction and control characters; 11 property tests (task 13) | `43f819a` | Same branch, pull request 5. **404 tests in 24 files, re-run independently by this review** (`CORE_CHECKPOINT_REVIEW_FINAL.md`). Claude Code's, not Kiro's |
| Property-based tests (fast-check) in the optimiser suite | `65e88af` | Claude Code's, not Kiro's |
| Studio application (C1), bound to the deterministic engine | branch `claude/c1-parallel-studio`, pull request 3 | Not on `main`. Monte Carlo and optimiser not yet connected to the interface |
| Task 12 (sensitivity analysis) | — | Not done by anyone; deferred by the director until after the P0 release |
| Integration of Monte Carlo and the optimiser into the studio; "Living Observatory" interaction design | local Claude Code session, authorised 4 Dec 2026 | In progress, nothing pushed, no evidence yet. Not Kiro's |
| Release documents and independent reviews | branch `claude/release-preparation`, pull request 4 | In progress |

**Kiro wrote none of tasks 8 to 11.** The handover names the AI-simulated roles that did
(separate Claude Code subagents, reviewed by the lead session). Claude Code run inside the Kiro
IDE is still Claude Code.

## 7. What the official rules ask, against this record

Read from https://kiroween.devpost.com/rules (section 4 and 6) on 4 Dec 2026.

| Rule text | Our position, honestly |
|---|---|
| "Entrants must build a working software application using Kiro (IDE, CLI, Web, and/or Kiro Crew)… Insufficient use of Kiro will result in disqualification at the Judges' sole discretion." | Kiro wrote the first specification and steering, and implemented and tested the deterministic engine, which is the part every result on screen depends on. Kiro also left unfinished comparison helpers and input checks, recovered and corrected by Claude Code (section 5). Kiro did **not** write the corrections, the Monte Carlo layer, the optimiser (tasks 8 to 11) or the studio. Whether that is "sufficient" is the judges' call; this register cannot settle it |
| "Your repo must contain the /.kiro directory at the root… to show usage of Kiro such as specs, hooks, and steering." | Met: 6 tracked files (3 specification, 3 steering). No hooks |
| Write-up: "Spec-driven development: How did you structure your spec… How did this compare to vibe coding?" | Real material: sections 2 and 3. A comparison with vibe coding can be made only if the operator actually did some with Kiro |
| Write-up: "Steering docs: How did you leverage steering…" | Real material: three steering files, including scientific-integrity rules. Say they were edited in S1 |
| Write-up: agent hooks, MCP, Kiro powers, custom agents, Kiro Crew, CLI or Web | **Not used on record. Leave out.** The rules list these as examples ("e.g."), not as requirements. Do not write around the gap |
| Write-up: "Property-based testing (PBT)" | Not used by Kiro. The property tests in the optimiser suite (fast-check) are Claude Code's; if mentioned, say so |
| Judging, "Technological Implementation (20%)": "How thoroughly and skillfully does the project use Kiro? … Was a variety of Kiro tools used impactfully?" | Depth on two features (specification, steering) and one implementation checkpoint. Variety is low. Expect a modest score here and do not inflate it |
| "The Project … must function as depicted in the video and/or expressed in the text description." | The Kiro scene in the video shows only `.kiro/` files, commit `8a2dc24` and the engine test run |

**A hook may still be claimed only if it is really configured in Kiro and really fires**, with a
screenshot. With the usage limit reached, assume it will not happen.

## 8. Rows proposed for `docs/KIRO_USAGE.md` (not applied by this branch)

For the K2A CP1 row: replace "CP1 commit on `main`" with "commit `8a2dc24`", and add "independently
re-run 4 Dec 2026: 117 tests pass; three faults reported (`docs/release/CORE_CHECKPOINT_REVIEW_CP1.md`)".
Fill the credit figure from the Kiro interface.

New rows, when true:

| Date | Milestone | Record |
|---|---|---|
| 4 Dec 2026 | Kiro usage limit | Kiro agent reached its monthly usage limit after K2A CP1 (operator's report). Tasks 8 onward were not done by Kiro |
| 4 Dec 2026 | Recovered Kiro work | Already recorded on `claude/core-completion` (`docs/KIRO_USAGE.md`, section "Core completion after Kiro's usage limit"). This branch proposes no further row |
| 4 Dec 2026 | Claude Code completion of the core | Already recorded there with files and commits. One gap to fill when it is merged: checkpoint 3 is written as "the commit that adds this line"; replace with `65e88af` (the handover on `43f819a` may already have done so; check at merge) |
