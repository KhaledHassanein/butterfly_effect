# Kiro usage log

Real records only. Each row is added after the Kiro session actually happened. A credit figure is
read from Kiro itself where possible; if it is only Kiro's own reported estimate, it is labelled as
such and is not treated as a confirmed billing figure. Nothing is entered in advance.

| Date/time (Cairo) | Milestone | What Kiro produced (files) | Credits used | Evidence (commit, test output) |
|---|---|---|---|---|
| 4 Dec 2026 | K1 | Six files at their original paths: `SCIENTIFIC_FOUNDATION.md`, `.kiro/specs/core-computational-engine.md`, `.kiro/tasks.md`, `.kiro/steering/core-engine.md`, `.kiro/steering/scientific-integrity.md`, `.kiro/steering/agent-ownership.md` | about 4.44 (Kiro's reported estimate; not an independently confirmed billing figure) | commit `df40a98` |
| 4 Dec 2026 | K2A CP1 | 14 source files in `src/core/`, 9 test files in `tests/core/`, 5 fixture JSON files in `tests/core/fixtures/`, `src/core/index.ts` | **Unverified** (not confirmed from the Kiro interface; do not quote a number) | CP1 commit on `main`; `npm run check` passed: 117 tests, 0 errors, build green |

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
content was rewritten by Claude Code against the audited research foundation. At the time of S1 Kiro had not yet
implemented any code. The differences between Kiro's original and the
reconciled text are listed in `docs/research/SPEC_RECONCILIATION.md`; Kiro's original text is in
commit `df40a98`.

## Core completion after Kiro's usage limit (4 Dec 2026)

Kiro reached its monthly usage limit during K2. The project director instructed Claude Code to
recover Kiro's uncommitted work and finish the core (authorisation: the takeover brief of 4 Dec
2026, which permits edits to `src/core/`, `tests/core/`, `.kiro/` specification and task-status
files and this file). Details and evidence: `docs/ENGINE_HANDOVER.md`.

**What is Kiro's:** everything in commit `8a2dc24` (deterministic engine, tasks 1 to 7), and the
uncommitted work preserved unchanged in commit `bf24b08` on branch `kiro/k2a-recovery-snapshot`
(`src/core/selection.ts`, `tests/core/selection.test.ts`, and edits to `src/core/simulate.ts`).
Kiro's credit figure for K2A is unverified (director's ruling, 4 Dec 2026: record it only when
confirmed from the Kiro interface; until then it stays marked unverified).

**What is Claude Code's** (model Claude Fable 5.2 unless a row says otherwise; roles AI-simulated):

| Date | Path | Who | Reason | Commit |
|---|---|---|---|---|
| 4 Dec 2026 | `src/core/input-scan.ts`, `structure.ts`, `semantic.ts`, `semantic-expr.ts`, `semantic-interventions.ts`, `text.ts`, `interventions.ts` (new); `schema.ts`, `simulate.ts` (rewritten on Kiro's base); `metrics.ts`, `compare.ts`, `order.ts`, `canonical-json.ts`, `expr.ts`, `limits.ts`, `index.ts`, `selection.ts` (edited) | Claude Code | Audit defects D1 to D13, D-01, F2, F3, F4, F6; `checkSelection`, `computeMetric` | checkpoint 1 on `claude/core-completion` |
| 4 Dec 2026 | `tests/core/hardening.test.ts`, `metrics.test.ts`, `helpers.ts` (new); Kiro's test files edited to remove silent early returns and to expect the MS section 5.2 codes | Claude Code | Regression tests; false-positive tests | checkpoint 1 |
| 4 Dec 2026 | `src/core/rng.ts`, `distributions.ts`, `stats.ts` and their three test files (new) | Claude Code, statistician role (Claude Sonnet subagent), reviewed by the lead session | Tasks 8 and 9 | checkpoint 2 |
| 4 Dec 2026 | `src/core/session.ts`, `sampling.ts`, `montecarlo-config.ts`, `montecarlo.ts`, `tests/core/montecarlo.test.ts` (new) | Claude Code | Task 10 | `da5d4c2` |
| 4 Dec 2026 | `src/core/expr.ts`, `simulate.ts` (speed: error paths built only on failure) | Claude Code | Measured study time at the work cap | `6af8f32` |
| 4 Dec 2026 | `src/core/enumerate.ts`, `rank.ts`, `optimize.ts`, `optimize-eval.ts`, tests `enumerate`, `rank`, `optimize`, fixtures `bm-a..d.json` (new) | Claude Code, operations research role (Claude Opus subagent), reviewed by the lead session | Task 11 | checkpoint 3 |
| 4 Dec 2026 | `tests/core/optimize-montecarlo.test.ts` (new); `src/core/index.ts` (optimiser exports); `.kiro/specs/computational-core/design.md` section 13 and `tasks.md` status | Claude Code | Cross-check R10.9; as-built record | checkpoint 3 |
| 4 Dec 2026 | `src/core/limits.ts`, `text.ts`, `semantic.ts`, `montecarlo-config.ts`, `montecarlo.ts`, `enumerate.ts`, `optimize.ts`, `session.ts`, `simulate.ts` (edited); `tests/core/audit-regressions.test.ts` (new) | Claude Code | Director's final targeted corrections | final checkpoint |
| 4 Dec 2026 | `tests/core/properties/` (new) | Claude Code, QA role (Claude Sonnet subagent) | Property tests, task 13.1 | final checkpoint |
| 4 Dec 2026 | `src/core/workload.ts`, `tests/core/workload-safeguards.test.ts` (new); `limits.ts`, `semantic.ts`, `montecarlo-config.ts`, `enumerate.ts`, `optimize.ts` (edited); design section 13 | Claude Code: lead session (design, measurements, corrections after audit), TypeScript-engineer role (Claude Sonnet subagent), audited by an auditor role (Claude Opus subagent), timed by a performance-engineer role (Claude Sonnet subagent) | Release-blocking workload safeguards (release review N9, N10), authorised by the director on 4 Dec 2026 | security checkpoint |
| 4 Dec 2026 | `.kiro/specs/computational-core/requirements.md` (release addendum: limits as finally implemented) | Claude Code | Director's final release takeover instruction: "Update .kiro/specs/computational-core/requirements.md to reflect the final implemented limits" | release integration |

Checkpoint commits on `claude/core-completion`: 1 = `13c44ff`, 2 = `da5d4c2`, 3 = `65e88af`,
final = `43f819a`. Kiro wrote none of tasks 8 to 11.

### Three kinds of work, kept apart

| Kind | What | Where |
|---|---|---|
| Genuine Kiro contribution | Deterministic engine, tasks 1 to 7, as Kiro committed it | `8a2dc24` |
| Recovered unfinished Kiro work | `selection.ts`, its test, and edits to `simulate.ts`, uncommitted when Kiro hit its limit; preserved byte for byte, never verified by Kiro | `bf24b08` (`kiro/k2a-recovery-snapshot`) |
| Claude Code implementation | Corrections to the above, tasks 8 to 11, audits, final targeted corrections | `13c44ff`, `da5d4c2`, `6af8f32`, `65e88af` and the final checkpoint on `claude/core-completion` |

## Kiro surface and credits (founder's statement, 4 Dec 2026)

- Kiro surface used: **Kiro IDE**.
- Kiro credit amount: **not verified**; no figure is published.
