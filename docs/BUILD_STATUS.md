# Build status

Single resume file and master task list. Update it in every change. Nothing here is claimed unless
a command was actually run; anything not checked is written as `not verified`.

**Deadline:** Sat 5 Dec 2026 00:00 Cairo (Fri 4 Dec 22:00 UTC). Internal stop 23:00 Cairo.
**Last updated:** 4 Dec 2026, release integration (engine + studio + release documents), branch `claude/release-integration`.
**Sequence:** C0 → G0 → R1 → K1 → S1 → K2 → C1 → C2 → K3 → C3 → QA → RELEASE.

## Release integration (4 Dec 2026, about 20:00 UTC)

- Branch `claude/release-integration` = completed engine (`b04c50a`) + studio (`966f9e1`) + release documents (`ec8cf1d`).
- `npm run check`: 41 test files, 787 tests passed; production build passed.
- Browser tests: 116; last run 115 passed, 1 failed (keyboard file chooser, intermittent in the harness, cause unknown; it passed on the run before).
- Browser verified: Monte Carlo (Thousand Futures) and the search (Fate Weaver), nominal and under uncertainty, show engine results; the nominal first place matches the engine run in Node (686,590 cents at cost 1,000.00).
- Example labelled as operating profit; three intervention fees disclosed as charged separately.
- Open: root `LICENSE` (copyright holder not confirmed), Pages setting (owner), video, Devpost submission (owner).
- Milestone table below is historical; C1, C2, C3 work is delivered by this integration.

## Milestones

| # | Milestone | Owner | Status |
|---|---|---|---|
| C0 | Scaffold, dependencies, folders, asset check, first commit | Claude Code | **Done** |
| G0 | Publish to GitHub, sync and branch policy, cloud session setup | Claude Code | **Done** |
| R1 | Scientific foundation: specialist agents, research documents, independent audit | Claude Code (research agents) | **Done** (offered as pull request #1, never merged; superseded by the S1 pull request) |
| K1 | Requirements-first spec + steering in `.kiro/` | Kiro | **Done, superseded in part - see S1** (ran on `main` before the research was merged; commit `df40a98`) |
| S1 | Reconcile the Kiro K1 files with the audited research foundation | Claude Code (specialist roles) | **Done, in review** (pull request open; not merged) |
| K2 | Core engine + tests in `src/core`, `tests/core` | Kiro | **K2A CP1 done** (Tasks 1–7, deterministic engine; commit on `main`). Task 8 (Monte Carlo) is K2B. |
| C1 | Full P0 studio UI on top of the Kiro core | Claude Code | Not started |
| C2 | End-to-end hardening, METHODOLOGY, README | Claude Code | Not started |
| K3 | Spec review, extra property test, real Kiro hook, optional CLI | Kiro | Not started |
| C3 | Release candidate, license, Devpost draft, deploy instructions | Claude Code | Not started |
| QA | Independent gate-by-gate verification (QA engineer, red team, security roles) | Claude Code | Not started |
| RELEASE | Deploy, video, Devpost submission | Operator | Not started |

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

## R1 scientific foundation (4 Dec 2026)

Ran locally on the operator's PC, not in a cloud session (`CLAUDE_CODE_REMOTE` unset). Cloud
start-up is still `not verified`.

- **Specialist definitions:** 23 roles in `.claude/agents/` (7 Opus, 16 Sonnet). AI-simulated roles.
- **Activated in R1 (6):** applied mathematician (Opus), operations research expert (Opus),
  statistician (Sonnet), ecommerce operations (Sonnet), healthcare operations (Sonnet), then the
  independent mathematical auditor (Opus) after the others finished. Each wrote one file.
- **Deliverables:** nine documents in `docs/research/` plus `KIRO_K1_PROMPT.md` (never used; marked
  superseded). `docs/research/SCIENTIFIC_FOUNDATION.md` is the binding contract and overrides the others.
- **Audit result:** every deterministic benchmark, all 34 random-stream vectors and all four
  optimiser benchmarks were recomputed independently and matched. The audit raised 5 critical and
  13 major findings, all about contradictions between documents or wrong claims, none about a wrong
  benchmark number in the engine fixtures. All are resolved in `SCIENTIFIC_FOUNDATION.md` section 3;
  the specialist documents themselves were not edited (errata in its section 6).
- **Primary scenario:** fictional Halloween flash-sale shop (ecommerce). ADR-008.
- **Verification of this branch:** `npm run check` passes (8 tests, asset checks only). No engine
  code exists; nothing in `src/core`, `tests/core` or `.kiro` was created.
- **CI:** `.github/workflows/ci.yml` runs `npm ci` and `npm run check` on pull requests and on
  pushes to `main`.

## K1 as originally completed by Kiro (historical; superseded in part by S1)

4 Dec 2026. Kiro produced the Requirements-First specification milestone directly on `main` (commit `df40a98`). It could not see the research documents, which were in an unmerged pull request, so many of its scientific choices differ from the binding contract. The paths below are the original paths; several no longer exist (see the S1 section). This section records what Kiro wrote, not what is binding now.

### Files created

| File | Purpose |
|---|---|
| `SCIENTIFIC_FOUNDATION.md` (repository root) | Kiro's own mathematical foundation: temporal semantics, expression DSL, RNG, backlog fixture, optimizer formalism. It called itself binding; it is **not** (superseded, now a pointer; ADR-010). |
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

About 4.44 credits. This is Kiro's own reported estimate, not an independently confirmed billing figure. Recorded in `docs/KIRO_USAGE.md`.

## S1 specification reconciliation (4 Dec 2026)

Branch `claude/s1-spec-reconciliation`, started from current `main`. The project director
authorised Claude Code to edit the Kiro-owned specification and steering files for this
reconciliation only (ADR-011). All roles are AI-simulated.

**What was done**

- The R1 files (`docs/research/`, `.claude/agents/`, `.github/workflows/ci.yml`, `CLAUDE.md`,
  `docs/DECISIONS.md`) were brought over as file content, not by merging the R1 branch, so its
  first commit (with a local scratch-folder path) stays out of `main` (ADR-012).
- Kiro's specification and task list were moved with `git mv` into
  `.kiro/specs/computational-core/` and rewritten against the 32 resolutions and clarifications
  S1-a to S1-h of the binding foundation. `design.md` is new.
- The three steering files were edited. The root `SCIENTIFIC_FOUNDATION.md` became a pointer
  (ADR-010).
- Every difference between Kiro's K1 text and the contract is listed in
  `docs/research/SPEC_RECONCILIATION.md`.
- New prompt for Kiro: `docs/research/KIRO_K2_PROMPT.md`. `docs/research/KIRO_K1_PROMPT.md` is
  marked superseded (never used).
- Pull request #1 is superseded by the S1 pull request and is to be closed without merging.

**Files**

| File | Change |
|---|---|
| `.kiro/specs/computational-core/requirements.md` | moved from `.kiro/specs/core-computational-engine.md`, rewritten (applied mathematician role, Opus) |
| `.kiro/specs/computational-core/design.md` | new (principal software architect role, Opus) |
| `.kiro/specs/computational-core/tasks.md` | moved from `.kiro/tasks.md`, rewritten (principal software architect role, Opus) |
| `.kiro/steering/core-engine.md`, `agent-ownership.md` | edited (principal software architect role, Opus) |
| `.kiro/steering/scientific-integrity.md` | edited (statistician role, Sonnet) |
| `SCIENTIFIC_FOUNDATION.md` (root) | replaced by a pointer |
| `docs/research/SPEC_RECONCILIATION.md` | new conflict matrix |
| `docs/research/SCIENTIFIC_FOUNDATION.md` | section 3.6 added (clarifications S1-a to S1-h) |
| `docs/research/KIRO_K2_PROMPT.md` | new; `KIRO_K1_PROMPT.md` marked superseded |
| `docs/DECISIONS.md`, `docs/KIRO_USAGE.md`, `docs/BUILD_STATUS.md` | updated (ADR-010 to ADR-013) |

**Verification:** `npm run check` passes on this branch (typecheck, lint, 8 tests, production build). The 8 tests are asset checks; there is still no engine code. Independent audit of the
reconciled specification (`docs/research/SPEC_RECONCILIATION_AUDIT.md`): first pass "pass with required fixes" (no critical finding, 4 major and 15 minor wording conflicts between the spec files); all fixes applied by a different specialist; re-check verdict **PASS**, no open finding. Document audit only: no code exists and nothing was executed.
No engine code exists; nothing in `src/core` or `tests/core` was created.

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

## K2A CP1: deterministic engine Tasks 1–7 (4 Dec 2026)

Kiro implemented the deterministic simulation engine on `main` in a single session.

### Source files created (`src/core/`)

| File | Purpose |
|---|---|
| `errors.ts` | `ErrorCode`, `WarningCode`, `CoreError`, `Diagnostic`, `Result<T>`, `ok/err`, `CoreFailure`, `ERROR_CODES` |
| `limits.ts` | `LIMITS` constants (MS §9; candidates=4096 per F29) |
| `types.ts` | Normative model types from MS §11 (`op`-based AST, `expr`, `clamp(lo,x,hi)`) |
| `schema.ts` | Zod structural + semantic validation → `ValidatedModel`; `validateModel`, `parseModel` |
| `expr.ts` | `walkRefs`, `astMetrics`, `EvalContext`, `evaluate` (lazy if, exact comparisons, E_DIV_ZERO, E_CLAMP_RANGE, E_NON_FINITE, W_LARGE_MAGNITUDE) |
| `order.ts` | `topologicalOrder` (Kahn + min-id tie-break), `extractEdges`, `DependencyEdge` |
| `simulate.ts` | `simulate`, `nominalParameterValues`, `SimulationResult`, `ScenarioConfig` |
| `metrics.ts` | `aggregateMetric` (final/sum/max/mean left-to-right) |
| `compare.ts` | `compareScenarios`, `ComparisonResult` |
| `graph.ts` | `deriveGraph`, `GraphNode`, `GraphEdge`, `DependencyGraph` |
| `canonical-json.ts` | `canonicalJson` (RFC 8785; rejects lone surrogates, `-0`→`"0"`) |
| `sha256.ts` | `sha256Hex`, `sha256Bytes` (pure TypeScript FIPS 180-4; no `node:crypto`) |
| `fingerprint.ts` | `computeFingerprint` ("sha256:" + hex; sorts variables/interventions by id) |
| `index.ts` | Phase 1 public API re-exports |

### Test files created (`tests/core/`)

| File | Tests |
|---|---|
| `errors.test.ts` | 4 |
| `schema.test.ts` | 25 |
| `expr.test.ts` | 21 |
| `order.test.ts` | 6 |
| `simulate.test.ts` | 16 |
| `interventions.test.ts` | 9 |
| `graph.test.ts` | 5 |
| `sha256.test.ts` | 15 |
| `hygiene.test.ts` | 8 |
| **Total (engine)** | **109** |

Pre-existing asset tests: 8. Grand total: **117 tests, 10 test files**.

### Benchmark verification (MS §11 / VERIFICATION_BENCHMARKS.md)

| Benchmark | Result |
|---|---|
| A1 backlog: initial=4,8,12 nominal cap | Exact match |
| A2 backlog: cap=10 → 0,0,0 | Exact match |
| A3 interventions: 4,4,8 (MS §8.2 table) | Exact match |
| A4 backlog: initial=0 | Exact match |
| A5 backlog: initial=16 | Exact match |
| A6 backlog: demand=6 cap=10 initial=12 | Exact match |
| B delayed autoscaling | Exact match |
| C retry storm | Exact match |
| CB circuit breaker | Exact match |
| D goal-seeking autoscaler | Exact match |

Fingerprint vector: `sha256:4d09b305cd99f04a4c67d4388e452c7a8d5fb51b8df432f340e111dc57f0e10f` (benchmark-a.json, variables and interventions sorted by id, RFC 8785 canonical JSON).

### Key design decisions made in K2A

- **SHA-256**: Pure synchronous TypeScript (not `node:crypto` or WebCrypto) — `validateModel` must stay synchronous and `src/core` must not import `node:` (design §8, ST §1.6).
- **Cycle detection**: Walk successors starting from smallest id (MS §2.2). First attempt walked predecessors; corrected to build successor map.
- **Bounds check order**: `E_INVALID_BOUNDS` checked before `E_PARAM_OUT_OF_BOUNDS` so the former takes precedence.

### Verification (K2A CP1)

| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | pass, 0 errors |
| Lint | `npm run lint` | pass, 0 warnings |
| Tests | `npm run test` | 10 files, 117 tests, 0 failures |
| Production build | `npm run build` | pass, 19 modules, JS 220 kB (69 kB gzip) |
| Full suite | `npm run check` | **pass** |

## Outstanding work

- [x] K1: Kiro spec and steering. Done 4 Dec 2026 (superseded in part by S1).
- [x] Director: reviewed and merged the S1 pull request (K2A started directly on `main`; S1 content already on `main`).
- [x] K2A CP1: Tasks 1–7 deterministic engine. Done 4 Dec 2026, commit on `main`.
- [ ] K2B: Task 8 Monte Carlo (Kiro), using `docs/research/KIRO_K2_PROMPT.md`.
- [ ] C1: convert the ecommerce model JSON to the normative schema, fix `receipts` for sampled lead
      times, regenerate its Monte Carlo figures with the engine, then re-audit.
- [ ] C1 or P1: same conversion for the clinic model; use the audit's corrected optimum (6.20).
- [ ] C2: time the optimiser on the real engine and set the work cap from measurement.
- [ ] C2: publish a fingerprint test vector; check results are identical in two browsers.
- [ ] C3: open the "not verified" references that the README or methodology relies on, or reword.
- [ ] Not run in R1: the property-test catalogues (they become Kiro's tests in K2).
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
| G2 | Core tests pass; backlog fixture 4/8/12; cap 10 gives 0/0/0 | **Pass** (K2A CP1: benchmarks A1–A6, B, C, CB, D all pass; 117 tests green) |
| G3 | Arbitrary valid model changes outputs; cycles and non-finite rejected | **Pass** (K2A CP1: schema validation, cycle detection, non-finite guard in expr.ts) |
| G4 | Same seed gives identical Monte Carlo; quantiles ordered | Not started (K2B) |
| G5 | Optimizer respects budget, matches exhaustive reference, deterministic ties | Not started |
| G6 | Graph edges derived from AST; current vs previous-step edges distinguished | **Pass** (K2A CP1: graph.ts, benchmark A exact edge set, benchmark B previous edges) |
| G7 | UI matches engine outputs, handles malformed files, one realistic workflow | Not started |
| G8 | Production build + browser smoke, accessible, no network needed for core | **Build pass** (K2A CP1). Browser smoke not started. |
| G9 | Public URL, public GitHub, license, `.kiro` committed, video, truthful writeup | Not started |

## Kiro credits

Budget about 50. Used so far: K1 about 4.44 (Kiro's reported estimate, not independently
confirmed). Recorded in `docs/KIRO_USAGE.md`.

## Known issues / notes

- npm 11 reported that the `esbuild` install script is not on the allow-list. `tsx` (which uses
  esbuild) still ran correctly, so no action taken.
