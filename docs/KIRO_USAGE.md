# Kiro usage log

Real records only. Each row is added after the Kiro session actually happened. A credit figure is
read from Kiro itself where possible; if it is only Kiro's own reported estimate, it is labelled as
such and is not treated as a confirmed billing figure. Nothing is entered in advance.

| Date/time (Cairo) | Milestone | What Kiro produced (files) | Credits used | Evidence (commit, test output) |
|---|---|---|---|---|
| 4 Dec 2026 | K1 | Six files at their original paths: `SCIENTIFIC_FOUNDATION.md`, `.kiro/specs/core-computational-engine.md`, `.kiro/tasks.md`, `.kiro/steering/core-engine.md`, `.kiro/steering/scientific-integrity.md`, `.kiro/steering/agent-ownership.md` | about 4.44 (Kiro's reported estimate; not an independently confirmed billing figure) | commit `df40a98` |
| 4 Dec 2026 | K2A CP1 | 14 source files in `src/core/`, 9 test files in `tests/core/`, 5 fixture JSON files in `tests/core/fixtures/`, `src/core/index.ts` | TBD (read from Kiro interface after session) | CP1 commit on `main`; `npm run check` passed: 117 tests, 0 errors, build green |

## Work on Kiro-owned paths done by another agent

If Claude Code ever has to complete or fix anything under `src/core`, `tests/core` or `.kiro`, it
is listed here with the reason and the commit.

Milestone S1 (reconciliation with the audited research foundation). Authorised by the project
director for milestone S1 only. Commit: the S1 pull request (branch `claude/s1-spec-reconciliation`; the commit is the one that introduces this row).

| Date | Path | Who | Reason | Commit |
|---|---|---|---|---|
| 4 Dec 2026 | `.kiro/specs/core-computational-engine.md` moved to `.kiro/specs/computational-core/requirements.md`, then rewritten | Claude Code, applied mathematician role (Opus) | Reconciliation with the audited research foundation, authorised by the project director for milestone S1 only | S1 pull request (branch `claude/s1-spec-reconciliation`; the commit is the one that introduces this row) |
| 4 Dec 2026 | `.kiro/specs/computational-core/design.md` (new) | Claude Code, principal software architect role (Opus) | Same | S1 pull request (branch `claude/s1-spec-reconciliation`; the commit is the one that introduces this row) |
| 4 Dec 2026 | `.kiro/tasks.md` moved to `.kiro/specs/computational-core/tasks.md`, then rewritten | Claude Code, principal software architect role (Opus) | Same | S1 pull request (branch `claude/s1-spec-reconciliation`; the commit is the one that introduces this row) |
| 4 Dec 2026 | `.kiro/steering/core-engine.md` edited | Claude Code, principal software architect role (Opus) | Same | S1 pull request (branch `claude/s1-spec-reconciliation`; the commit is the one that introduces this row) |
| 4 Dec 2026 | `.kiro/steering/agent-ownership.md` edited | Claude Code, principal software architect role (Opus) | Same | S1 pull request (branch `claude/s1-spec-reconciliation`; the commit is the one that introduces this row) |
| 4 Dec 2026 | `.kiro/steering/scientific-integrity.md` edited | Claude Code, statistician role (Sonnet) | Same | S1 pull request (branch `claude/s1-spec-reconciliation`; the commit is the one that introduces this row) |
| 4 Dec 2026 | `SCIENTIFIC_FOUNDATION.md` (repository root) replaced by a pointer | Claude Code, technical documentation specialist role (Sonnet) | Same; the file is Kiro's K1 output, not a binding document (ADR-010) | S1 pull request (branch `claude/s1-spec-reconciliation`; the commit is the one that introduces this row) |

All roles are AI-simulated.

### Honest note on authorship

The requirements, design and task documents now in `.kiro/specs/computational-core/` are a joint
product. Their structure and several requirements come from Kiro's K1 session. The scientific
content was rewritten by Claude Code against the audited research foundation. Kiro has not yet
implemented any code (`src/core` is empty). The differences between Kiro's original and the
reconciled text are listed in `docs/research/SPEC_RECONCILIATION.md`; Kiro's original text is in
commit `df40a98`.
