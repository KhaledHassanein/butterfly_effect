# Build status

Single resume file and master task list. Update it in every change. Nothing here is claimed unless
a command was actually run; anything not checked is written as `not verified`.

**Deadline:** Sat 5 Dec 2026 00:00 Cairo (Fri 4 Dec 22:00 UTC). Internal stop 23:00 Cairo.
**Last updated:** 4 Dec 2026, K1 specification milestone complete (Kiro).

## Milestones

| # | Milestone | Owner | Status |
|---|---|---|---|
| C0 | Scaffold, dependencies, folders, asset check, first commit | Claude Code | **Done** |
| C0b | Publish to GitHub, sync and branch policy, cloud session setup | Claude Code | **Done** |
| K1 | Requirements-first spec + steering in `.kiro/` | Kiro | **Done** |
| K2 | Core engine + tests in `src/core`, `tests/core` | Kiro | **Next** |
| C1 | Full P0 studio UI on top of the Kiro core | Claude Code | Not started |
| C2 | End-to-end hardening, METHODOLOGY, README | Claude Code | Not started |
| K3 | Spec review, extra property test, real Kiro hook, optional CLI | Kiro | Not started |
| C3 | Release candidate, license, Devpost draft, deploy instructions | Claude Code | Not started |

## Ownership (no concurrent edits on the same paths)

| Paths | Owner |
|---|---|
| `src/core/**`, `tests/core/**`, `.kiro/**` | Kiro |
| everything else | Claude Code |

## GitHub synchronization

- Repository: https://github.com/KhaledHassanein/butterfly_effect (public). `origin/main` is the
  single source of truth.
- C0 commit `01e6a95` pushed 4 Dec 2026 with a normal (non-force) push to an empty remote; local
  and remote hashes matched (`git ls-remote origin`).
- Before publishing, tracked files were scanned for keys, tokens, passwords, private keys, local
  user paths and email addresses: none found. Commit metadata carries the author name and the
  email set in the local git config.

| Branch | Who writes | Rule |
|---|---|---|
| `main` | Local sessions on the operator's PC (Kiro, Claude Code), one at a time | Must pass `npm run check` |
| `kiro/<milestone>` | Kiro | Optional isolation before merge |
| `claude/<topic>` | Claude Code cloud sessions | Merged to `main` by pull request only |

Every session starts with `git pull --ff-only origin main` and ends with a checked commit and a
push. No force pushes, no history rewrites. Full policy: `CLAUDE.md`.

Cloud readiness: `.claude/settings.json` runs `scripts/cloud-setup.sh` (`npm ci`) at session
start. Whether a cloud session actually starts cleanly is `not verified` until the operator opens
one at claude.ai/code and connects the GitHub repository.

## Completed in K1 (4 Dec 2026)

Kiro produced the Requirements-First specification milestone for the shared computational core.

### Files created

| File | Purpose |
|---|---|
| `SCIENTIFIC_FOUNDATION.md` | Binding mathematical contract: temporal semantics, expression DSL, RNG, backlog fixture, optimizer formalism. Overrides conflicting specialist documents. |
| `.kiro/specs/core-computational-engine.md` | Full Requirements-First spec: schema, acceptance tests, example model, open questions, implementation priority. |
| `.kiro/steering/core-engine.md` | Binding coding and testing constraints for K2 implementation. |
| `.kiro/steering/scientific-integrity.md` | Zero-valid-runs rule, failed-run reporting, expected-value vs feasibility labeling, optimizer disclosure. |
| `.kiro/steering/agent-ownership.md` | Path ownership, handover protocol, concurrent edit prevention, public repo policy. |
| `.kiro/tasks.md` | Phase-by-phase K2 task breakdown with acceptance criteria for each task. |

### Requirements coverage

| Requirement | Coverage |
|---|---|
| Typed model import and schema validation | spec §4, steering core-engine rule 5 |
| Safe AST DSL, no eval/Function | spec §2.2, SCIENTIFIC_FOUNDATION §3 |
| Current vs previous-step semantics | spec §2.3, SCIENTIFIC_FOUNDATION §2 |
| Intervention evaluation and timing | spec §2.4, SCIENTIFIC_FOUNDATION §2 |
| Seeded Monte Carlo with failure reporting | spec §2.6, steering scientific-integrity §2 |
| Zero-valid-runs explicit failure (Requirement 1) | spec §3.4, steering scientific-integrity §2.1 |
| Failed/excluded run reporting (Requirement 2) | spec §5.2 `MonteCarloResult`, steering scientific-integrity §2.2 |
| Expected-value vs feasibility distinction (Requirement 3) | steering scientific-integrity §2.3 |
| Domain-agnostic shared core (Requirement 4) | steering core-engine rule 2 |
| Statistical sanity tests for RNG (Requirement 5) | spec §3.2, tasks.md Task 2.4 |
| Unresolved mathematical decisions identified (Requirement 6) | spec §8 (6 open questions) |
| Deterministic engine tasks prioritized before Monte Carlo | tasks.md Phase 1 (7 tasks) before Phase 2 |
| Constrained optimization | spec §2.7, SCIENTIFIC_FOUNDATION §6 |
| Dependency graph from AST (not hardcoded) | spec §2.5, steering core-engine rule 2 |
| Backlog hand-computed fixture | SCIENTIFIC_FOUNDATION §5, spec §3.1 |
| Pumpkin & Co. ecommerce scenario | spec §6 (complete example model JSON) |

### Acceptance gates status after K1

| Gate | Status |
|---|---|
| G2 (backlog fixture) | Specified in SCIENTIFIC_FOUNDATION §5; test cases written in spec §3.1; implementation pending K2 |
| G3 (arbitrary valid model) | Covered by schema validation spec §2.1; pending K2 |
| G4 (deterministic Monte Carlo) | RNG spec in SCIENTIFIC_FOUNDATION §4; pending K2 |
| G5 (optimizer correctness) | Formalized in SCIENTIFIC_FOUNDATION §6; pending K2 |
| G6 (graph from AST) | Covered by spec §2.5; pending K2 |

### Open scientific questions (from spec §8)

| # | Question | Status |
|---|---|---|
| Q1 | Integer cents vs float epsilon for cost comparisons | Recommendation: integer cents. Decision required before K2 Task 1.1. |
| Q2 | Intervention mutual exclusion | Recommendation: allow in P0 with warning; explicit groups in P1. |
| Q3 | Monte Carlo convergence / sample size | Recommendation: fixed count P0; adaptive stopping P1. |
| Q4 | DSL conditional expressions in P0 | Recommendation: include in P0 (needed for threshold logic). |
| Q5 | Time-varying interventions in P0 | Recommendation: include (startTime/duration); test edge cases. |
| Q6 | Stochastic state variables | Recommendation: parameters only in P0; defer state stochasticity to P1. |

### Kiro credit consumption (K1)

Recorded in `docs/KIRO_USAGE.md` after session ends. Actual session credit count to be read from Kiro interface.

## Completed in C0 (verified 4 Dec 2026)

- Vite 8 + React 19 + TypeScript 7 scaffold, built in a temp folder and copied in without
  overwriting `BUILD_HANDOFF.md` or `assets/`.
- Runtime dependencies: `cytoscape`, `echarts`, `zod`, `lucide-react`, `react`, `react-dom`.
- Dev dependencies: `vitest`, `fast-check`, `@playwright/test`, `tsx`, `@types/node`, `typescript`,
  `vite`, `@vitejs/plugin-react`, `oxlint`.
- Folder layout from BUILD_HANDOFF section 2. `src/core`, `src/examples`, `src/components`,
  `src/workers`, `scripts` are empty on purpose.
- Asset pack copied to `public/assets/` (byte-identical to `assets/`, checked with `diff -r`).
- Starter shell that shows the brand and an honest "not built yet" notice. No analytical output.
- `CLAUDE.md`, `AGENTS.md`, `.gitignore` (`.kiro/` not ignored), README placeholders.

### Verification evidence (C0)

| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | pass, 0 errors |
| Lint | `npm run lint` | pass, 0 warnings |
| Tests | `npm test` | 1 file, 8 tests passed (asset pack checks only; no engine tests exist yet) |
| Production build | `npm run build` | pass, 19 modules, JS 220 kB (69 kB gzip) |
| Dev server | `npx vite --port 5199` | HTTP 200 for `/`, `/src/main.tsx`, logo SVG, WAV |
| tsx runner | `npx tsx -e ...` | pass |
| Browser render (visual) | — | `not verified` (no browser session in C0) |
| Playwright smoke | — | `not verified` (browsers not installed; C1) |

## Outstanding work

- [x] K1: Kiro spec and steering (operator pastes prompt K1 in Kiro). **Done — see section below.**
- [ ] K2: Kiro core and tests.
- [ ] C1: studio UI, persistence, smoke test (`npx playwright install chromium` first).
- [ ] C2: hardening, negative-result example, `docs/METHODOLOGY.md`, full README.
- [ ] K3: Kiro hook with recorded evidence, `docs/KIRO_USAGE.md` filled from real records.
- [ ] C3: MIT `LICENSE` (operator supplies author name), Devpost draft, video outline, deploy.
- [ ] Operator: check Kiro credit balance, Devpost registration, hosting choice.
- [ ] Operator: connect the GitHub repo to Claude Code cloud (claude.ai/code) if cloud sessions are wanted.
- [ ] P1 (only after all P0 gates pass): sensitivity ranking, CLI, second example model.

## Acceptance gates (BUILD_HANDOFF section 5)

| Gate | Meaning | Status |
|---|---|---|
| G1 | Clean install + dev server works | **Pass** for `npm install` + dev server; `npm ci` from a fresh clone `not verified` |
| G2 | Core tests pass; backlog fixture 4/8/12; cap 10 gives 0/0/0 | Not started |
| G3 | Arbitrary valid model changes outputs; cycles and non-finite rejected | Not started |
| G4 | Same seed gives identical Monte Carlo; quantiles ordered | Not started |
| G5 | Optimizer respects budget, matches exhaustive reference, deterministic ties | Not started |
| G6 | Graph edges derived from AST; current vs previous-step edges distinguished | Not started |
| G7 | UI matches engine outputs, handles malformed files, one realistic workflow | Not started |
| G8 | Production build + browser smoke, accessible, no network needed for core | Not started |
| G9 | Public URL, public GitHub, license, `.kiro` committed, video, truthful writeup | Not started |

## Kiro credits

Budget about 50. Used so far: `not recorded` (operator fills in after each Kiro milestone in
`docs/KIRO_USAGE.md`).

## Known issues / notes

- npm 11 reported that the `esbuild` install script is not on the allow-list. `tsx` (which uses
  esbuild) still ran correctly, so no action taken.
