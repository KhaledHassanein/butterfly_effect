# Steering: Agent Ownership and Handover Protocol

**Applies to:** All agents.
**Purpose:** Prevent concurrent edits, enforce path ownership, and define safe handover checkpoints.
**Constitution:** `CLAUDE.md` is the project constitution. Where this file and `CLAUDE.md` differ,
`CLAUDE.md` wins and this file should be corrected.

> Written by Kiro in K1. Aligned with `CLAUDE.md` by Claude Code in S1 under the director's
> explicit authorisation (recorded in `docs/KIRO_USAGE.md`).

## Binding scientific contract

`docs/research/SCIENTIFIC_FOUNDATION.md` is the binding scientific contract for the computational
core. **Every agent must read it before any work on `src/core/**`, `tests/core/**` or
`.kiro/specs/computational-core/**`.** Where it differs from any other document (research files,
specs, steering, the root-level `SCIENTIFIC_FOUNDATION.md` written in K1), it wins. Changing it is
the project director's decision, recorded as an ADR in `docs/DECISIONS.md`.

## Path ownership table

| Paths | Owner | Principle |
|---|---|---|
| `src/core/**` | Kiro | Analytical engine; domain-agnostic; no UI code |
| `tests/core/**` | Kiro | Engine test suite; pure Node environment |
| `.kiro/**` | Kiro | Specs, steering, hooks |
| `src/app/**` | Claude Code | Orchestration, state, persistence, string catalogue |
| `src/components/**` | Claude Code | React components; call core exports only |
| `src/styles/**` | Claude Code | Tokens, base CSS |
| `src/workers/**` | Claude Code | Optional worker boundary |
| `src/examples/**` | Claude Code | Example model JSON files |
| `tests/*.test.ts` | Claude Code | Asset checks, integration tests |
| `tests/smoke/**` | Claude Code | Playwright browser tests |
| `docs/**` | Claude Code | Kiro supplies the evidence (credit figures, test output) for `docs/KIRO_USAGE.md` and `docs/BUILD_STATUS.md` |
| `scripts/**` | Claude Code | Cloud setup, check runner |
| Config files | Claude Code | package.json, tsconfig, vite.config, CI workflow, etc. |

**Exception rule (from `CLAUDE.md`).** Claude Code may edit Kiro-owned paths only with the
project director's explicit authorisation, recorded in `docs/KIRO_USAGE.md`. This has happened
**once**: in milestone S1, Claude Code edited `.kiro/specs/computational-core/` and
`.kiro/steering/` to reconcile Kiro's K1 output with the binding scientific contract. If Kiro
credits run out, Claude Code may finish core work, recorded honestly in `docs/KIRO_USAGE.md` and
in the commit message.

## Branches and synchronisation (summary of `CLAUDE.md`)

- `main` on GitHub is the single source of truth and must always pass `npm run check`.
- Kiro works on `main` in a local session, or on `kiro/<milestone>` when work must be isolated.
- Claude Code cloud sessions, and any milestone the director wants reviewed first, work on
  `claude/<topic>` and open a pull request.
- Pull requests are merged only by the project director, or on the director's explicit
  instruction, and only when CI is green.
- Never force push. Never rewrite pushed history. If a push is rejected, pull, re-run the checks,
  push again.

## Handover checkpoint protocol

Before either agent finishes a session and leaves work for the other:

1. Run `npm run check` (typecheck, lint, test, build). It must pass cleanly.
2. Commit the changed files, staged by name, with a Conventional Commit message ending in a
   `Co-Authored-By:` line naming the model that did the work.
3. `git push` to the branch the work belongs on (see above).
4. Update `docs/BUILD_STATUS.md` with what was completed and what is next.
5. Confirm in the BUILD_STATUS "Current Owner" field which agent is active.

No handover is valid without a pushed, clean commit. Unpushed work does not exist for the other
agent. A milestone whose inputs sit in an unmerged pull request has not been handed over.

## Before any agent starts (Kiro included)

1. No other agent session is open on overlapping paths.
2. `git status` is clean.
3. `git pull --ff-only origin main` succeeds.
4. The milestone's inputs are actually present in the working tree. For core work:
   `docs/research/SCIENTIFIC_FOUNDATION.md` and `.kiro/specs/computational-core/`
   (`requirements.md`, `design.md`, `tasks.md`). If they are missing, stop. (Lesson from
   4 Dec 2026: K1 ran before the research pull request was merged and produced a competing
   specification, reconciled in S1.)

## Concurrent edit prevention

Two agents never edit the same files simultaneously, even on separate branches.

## Public repository policy

The repository at https://github.com/KhaledHassanein/butterfly_effect is public.
Every commit must be scanned before pushing:
- No secrets, tokens, passwords, database URLs or API keys.
- No real user data or personal information.
- Stage files explicitly by name: `git add <file>`. Never `git add -A`.
- Branch names, commit messages and pull request descriptions contain nothing sensitive.
