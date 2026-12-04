# Steering: Agent Ownership and Handover Protocol

**Applies to:** All agents.  
**Purpose:** Prevent concurrent edits, enforce path ownership, and define safe handover checkpoints.

## Path Ownership Table

| Paths | Owner | Principle |
|---|---|---|
| `src/core/**` | Kiro | Analytical engine; domain-agnostic; no UI code |
| `tests/core/**` | Kiro | Engine test suite; pure Node environment |
| `.kiro/**` | Kiro | Specs, steering, hooks |
| `src/app/**` | Claude Code | Orchestration, state, persistence |
| `src/components/**` | Claude Code | React components; calls core exports only |
| `src/styles/**` | Claude Code | Tokens, base CSS |
| `src/workers/**` | Claude Code | Optional worker boundary |
| `src/examples/**` | Claude Code | Fixture model JSON files |
| `tests/*.test.ts` | Claude Code | Asset checks, integration tests |
| `tests/smoke/**` | Claude Code | Playwright browser tests |
| `docs/**` | Claude Code (content) / Kiro (evidence entries) | BUILD_STATUS updated by both; KIRO_USAGE by Kiro |
| `scripts/**` | Claude Code | Cloud setup, check runner |
| Config files | Claude Code | package.json, tsconfig, vite.config, etc. |

## Handover Checkpoint Protocol

Before either agent finishes a session and leaves work for the other:

1. Run `npm run check` (typecheck + lint + test). Must pass cleanly.
2. Commit all staged changes with a Conventional Commit message.
3. `git push` to `origin/main`.
4. Update `docs/BUILD_STATUS.md` with what was completed and what is next.
5. Confirm in the BUILD_STATUS "Current Owner" field which agent is active.

No handover is valid without a pushed, clean commit. Unpushed work does not exist for the other agent.

## Concurrent Edit Prevention

Two agents never edit the same files simultaneously, even on separate branches.
Before starting K2, confirm:
- No Claude Code session is open.
- `git status` is clean.
- `git pull --ff-only origin main` succeeds.

## Public Repository Policy

The repository at https://github.com/KhaledHassanein/butterfly_effect is public.
Every commit must be scanned before pushing:
- No secrets, tokens, passwords, database URLs, or API keys.
- No real user data or personal information.
- Stage files explicitly by name: `git add <file>`. Never `git add -A` without reviewing changes.
- Branch names and commit messages do not contain sensitive information.
