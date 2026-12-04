# Butterfly Effect — project constitution

Model-based decision engineering studio for Kiroween 2026 (category: Frankenstein).
**`BUILD_HANDOFF.md` is the authoritative product and engineering spec. Read it before any
architectural decision.** This file holds the permanent working rules. `AGENTS.md` only points here.

## Resume here
- Current state, task ownership and acceptance gates: `docs/BUILD_STATUS.md` (update it in every
  change; it is this project's STATE file and master TODO in one).
- Decisions: `docs/DECISIONS.md`. Real Kiro contribution log: `docs/KIRO_USAGE.md`.
- Deadline: **Sat 5 Dec 2026 00:00 Cairo** (Fri 4 Dec 22:00 UTC). Internal stop 23:00 Cairo.
  When time is short, follow the triage order in BUILD_HANDOFF.md section 10.

## Commands
| Purpose | Command |
|---|---|
| Dev server | `npm run dev` |
| Typecheck | `npm run typecheck` |
| Lint | `npm run lint` |
| Unit + property tests | `npm test` |
| Production build | `npm run build` |
| All gates before a commit | `npm run check` |
| Browser smoke (from C1) | `npm run smoke` |

## Ownership — never edit another agent's paths without the operator's say-so
| Paths | Owner |
|---|---|
| `src/core/**`, `tests/core/**`, `.kiro/**` | **Kiro** (milestones K1, K2, K3). Claude Code may edit these only with the director's explicit authorisation, recorded in `docs/KIRO_USAGE.md` (done once so far: `.kiro/` specs and steering in S1) |
| `src/app/**`, `src/components/**`, `src/styles/**`, `src/workers/**`, `src/examples/**`, `tests/*.test.ts`, `tests/smoke/**`, `docs/**`, config files | **Claude Code** |

- Claude Code and Kiro never run at the same time on overlapping files. Commit a checkpoint before
  handing over.
- If Kiro credits run out, Claude may finish core work, but must record that honestly in
  `docs/KIRO_USAGE.md` and the commit message.

## GitHub synchronization and branches
Repository: https://github.com/KhaledHassanein/butterfly_effect (public). `main` on GitHub is the
single source of truth; every workspace (this PC, Kiro, Claude Code cloud) syncs through it.

| Branch | Who writes | Purpose |
|---|---|---|
| `main` | Operator's local sessions (Kiro, Claude Code on this PC), one at a time | Always passes `npm run check` |
| `kiro/<milestone>` | Kiro | Optional, when Kiro work must be isolated before merge |
| `claude/<topic>` | Claude Code (cloud sessions, and any local milestone the director wants reviewed first) | Merged to `main` by pull request after review |

1. **Start of every session:** `git status` must be clean, then `git pull --ff-only origin main`.
2. **End of every milestone or handover:** run `npm run check`, commit, `git push`. Unpushed work
   does not exist for the other agents.
3. **Never force push. Never rewrite pushed history.** If a push is rejected, pull (fast-forward
   or rebase your unpushed commits), re-run the checks, push again.
4. Cloud sessions never commit to `main` directly and never touch Kiro-owned paths. They work on a
   `claude/<topic>` branch and open a pull request.
5. Path ownership (table above) applies on every branch. Two agents never have the same paths in
   flight at once, even on different branches.
6. The repository is public: nothing private goes in a commit, a branch name or a PR description.
7. **Open feature branches.** While a pull request is open, nobody else builds on that branch. After
   it is merged, every workspace runs `git checkout main && git pull --ff-only origin main` before
   new work, and the merged branch is deleted. If `main` moved while a branch was open, update the
   branch with `git merge origin/main` (no rebase of pushed commits, no force push).
8. **Handover check before any agent starts (Kiro included).** Pull `main`, then confirm the inputs
   the milestone depends on are actually present in the working tree (for core work:
   `docs/research/SCIENTIFIC_FOUNDATION.md` and `.kiro/specs/computational-core/`). If they are
   missing, stop. A milestone whose inputs sit in an unmerged pull request has not been handed over.
   (Lesson from 4 Dec 2026: K1 ran before the R1 pull request was merged and produced a competing
   specification, reconciled in S1.)
9. Pull requests are merged only by the project director, or on the director's explicit
   instruction, and only when the CI check (`.github/workflows/ci.yml`, `npm run check`) is green.

## Milestone sequence and specialist protocol
Sequence: C0 → G0 → R1 → K1 → S1 → K2 → C1 → C2 → K3 → C3 → QA → RELEASE. Each milestone ends at a review
checkpoint; the project director authorises the next one.

- Specialist definitions live in `.claude/agents/` (23 roles). They are AI-simulated professional
  roles, not human credentials; never present their output as a licensed opinion.
- For each milestone appoint only the specialists it needs: research or domain (when a new method
  or model is introduced), implementation, and an **independent** QA or audit role that did not do
  the work. Do not activate every specialist at once.
- Research before implementing a new scientific or domain method. The binding scientific contract
  is `docs/research/SCIENTIFIC_FOUNDATION.md`; where it differs from another research document, the
  foundation wins.
- Model choice: Opus where reasoning quality decides correctness (architecture, mathematics,
  optimisation, audit, red team); Sonnet for most implementation, documentation and verification;
  a script or a lighter model for mechanical work.
- One deliverable file per specialist. Specialists never edit each other's files; the lead
  consolidates. The auditor reports and does not fix what it audits.
- Shared records: `docs/BUILD_STATUS.md` (status and TODO), `docs/DECISIONS.md` (decisions),
  `docs/research/SCIENTIFIC_FOUNDATION.md` (scientific assumptions and open questions),
  `docs/research/REFERENCE_LIBRARY.md` (sources and whether they were actually opened).

## Hard rules
1. **Computed, never canned.** Every number, graph edge and chart on screen comes from the engine in
   `src/core` at run time. No fabricated results, no placeholder controls, no fake AI.
2. **One analytical core.** No formula is duplicated in the UI. The UI calls core exports only.
3. **No `eval`, no `Function` constructor**, no untrusted code execution. Expressions are a
   whitelisted structured AST.
4. **Honest claims.** This is a scenario explorer conditional on modelled assumptions, not a
   validated predictor. Never state assumptions as causal facts. Never claim Kiro usage, test
   counts, hook runs or features that did not actually happen.
5. **Synthetic data only.** No real patient data, no real infrastructure probing, no paid services,
   no login required for P0.
6. **Secrets stay out of git.** Stage files by name, never `git add -A`. `.kiro/` IS committed.
7. Pushing commits to GitHub follows the synchronization policy above. **Do not deploy, publish a
   video or submit to Devpost** without the operator's explicit go-ahead.

## Code standards
- TypeScript strict; `npm run check` must pass before every commit. Small Conventional Commits,
  ending with a `Co-Authored-By:` line naming the model that did the work.
- Every file opens with a header comment (what and why). Public functions get a docstring
  (purpose, inputs, outputs, failure cases). Comments explain why, not what.
- User-facing text goes through the keyed catalogue `src/app/strings.ts` (`t('key')`), never
  hard-coded in components. Layout uses logical CSS properties (inline/block), so it is RTL-safe.
- Colours, spacing and motion come from `src/styles/tokens.css`. No inline colours or magic numbers.
- Assets are referenced only through `src/app/assetManifest.ts`. They are decorative and must never
  be presented as computed output. The original kit in `assets/` is kept untouched;
  `public/assets/` is the served copy.
- Accessibility: keyboard reachable, visible focus, high contrast, `prefers-reduced-motion`
  respected, sound off by default with no autoplay.
- New dependency needs a one-line reason in `docs/DECISIONS.md`. Split files past ~300 lines.

## Environment notes (Windows 11)
- Node 26, npm 11, TypeScript 7, Vite 8, Vitest 5, React 19.
- For long file edits write a script file rather than a bash heredoc.
- Claude Code cloud sessions: `.claude/settings.json` runs `scripts/cloud-setup.sh` at session
  start, which installs dependencies with `npm ci` (cloud only; it does nothing on this PC).
  Node 22.12 or newer is required (`engines` in `package.json`).
- Playwright browsers are not downloaded yet; C1 runs `npx playwright install chromium` when the
  smoke test is added.
