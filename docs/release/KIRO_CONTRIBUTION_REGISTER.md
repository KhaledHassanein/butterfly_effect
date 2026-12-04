# Kiro contribution register

**What this is:** an account of what the Kiro agent actually contributed to Butterfly Effect, kept
apart from what Claude Code contributed, with the evidence for each entry. It is the source for
the "How Kiro was used" text in the submission.
**Status:** 4 Dec 2026, about 11:45 UTC, from `origin/main` at `8a2dc24` and the snapshot branch
at `bf24b08`. Kept on the release
branch so that it does not collide with agents editing `docs/KIRO_USAGE.md` on `main`; section 8
gives the rows proposed for that file.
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

**One item, preserved as found; completion pending.**

| Item | Commit | What Kiro left, as found | Status |
|---|---|---|---|
| Unfinished K2A work after CP1 | `bf24b08` on branch `kiro/k2a-recovery-snapshot` (not on `main`) | `src/core/simulate.ts`: checks on parameter overrides, a lookup table, a bound-violation warning per tick and a total count. `src/core/selection.ts` (new, 183 lines): cost of a selection and helpers comparing a metric between scenarios. `tests/core/selection.test.ts` (new, 23 tests) | **Partial and unreviewed by its own account.** Independently checked on 4 Dec 2026: 140 tests pass on that tree; it is not wired into the public interface; one fault is changed but not fixed (`CORE_CHECKPOINT_REVIEW_CP1.md` section 7) |

Basis for calling it Kiro's: the commit message states that the content is Kiro's uncommitted
work, unmodified, committed by Claude Code only to preserve it. That is the operator's and the
committing agent's statement; git cannot show it. The snapshot was made before any completion
work, which is the separation this register asks for.

How it may be described: "Kiro left unfinished changes, which were preserved unchanged and then
reviewed and completed with Claude Code." It is **not** counted in sections 3 or 4, and its 23
tests are not added to "Kiro's verified tests" unless they reach `main` unchanged and pass there.

Still to record when the completion is published (branch `claude/core-completion`, per the
snapshot's message):

1. What Claude Code changed or added on top of `bf24b08`, as separate commits with the
   `Co-Authored-By` line.
2. The task numbers in `.kiro/specs/computational-core/tasks.md` each part belongs to.
3. Whether the snapshot's files reached `main` unchanged, changed, or not at all.

## 6. Subsequent Claude Code implementation

Entered so that the submission does not attribute it to Kiro.

| Item | Where | Status |
|---|---|---|
| Research foundation, benchmarks and audit (R1) | `docs/research/` | Published |
| Reconciliation of the Kiro specification (S1) | `60ce285` | Published |
| Studio application (C1) | branch `claude/c1-parallel-studio`, pull request 3 | In progress, not on `main`. Its commits state that no file under `src/core` was changed |
| Remaining engine: random streams, distributions, statistics, Monte Carlo, optimiser (tasks 8 to 11), hardening (13) | Not published yet | In progress per the operator. `CLAUDE.md` requires this to be recorded in `docs/KIRO_USAGE.md` and in the commit message |
| Fixes for review findings CR-1 to CR-3 in `src/core` | Not started | Will be Claude Code edits to Kiro-written files; record each |
| Release documents and this review | branch `claude/release-preparation`, pull request 4 | In progress |

## 7. What the official rules ask, against this record

Read from https://kiroween.devpost.com/rules (section 4 and 6) on 4 Dec 2026.

| Rule text | Our position, honestly |
|---|---|
| "Entrants must build a working software application using Kiro (IDE, CLI, Web, and/or Kiro Crew)… Insufficient use of Kiro will result in disqualification at the Judges' sole discretion." | Kiro wrote the first specification and steering, and implemented and tested the deterministic engine, which is the part every result on screen depends on. Kiro did **not** write the Monte Carlo layer, the optimiser or the studio. Whether that is "sufficient" is the judges' call; this register cannot settle it |
| "Your repo must contain the /.kiro directory at the root… to show usage of Kiro such as specs, hooks, and steering." | Met: 6 tracked files (3 specification, 3 steering). No hooks |
| Write-up: "Spec-driven development: How did you structure your spec… How did this compare to vibe coding?" | Real material: sections 2 and 3. A comparison with vibe coding can be made only if the operator actually did some with Kiro |
| Write-up: "Steering docs: How did you leverage steering…" | Real material: three steering files, including scientific-integrity rules. Say they were edited in S1 |
| Write-up: agent hooks, MCP, Kiro powers, custom agents, Kiro Crew, CLI or Web | **Not used on record. Leave out.** The rules list these as examples ("e.g."), not as requirements. Do not write around the gap |
| Write-up: "Property-based testing (PBT)" | Not used by Kiro at CP1. If Claude Code adds property tests later, describe them as Claude Code's |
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
| — | Recovered Kiro work | Only per section 5 above |
| — | Claude Code completion of the core | Under "Work on Kiro-owned paths done by another agent": task numbers, files, commit, and the line "Claude Code, not Kiro, including when run inside the Kiro IDE" |
