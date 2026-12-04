# Build status

Single resume file and master task list. Update it in every change. Nothing here is claimed unless
a command was actually run; anything not checked is written as `not verified`.

**Deadline:** Sat 5 Dec 2026 00:00 Cairo (Fri 4 Dec 22:00 UTC). Internal stop 23:00 Cairo.
**Last updated:** 4 Dec 2026, end of R1 (scientific foundation), on branch `claude/r1-scientific-foundation`, awaiting review.
**Sequence:** C0 → G0 → R1 → K1 → K2 → C1 → C2 → K3 → C3 → QA → RELEASE.

## Milestones

| # | Milestone | Owner | Status |
|---|---|---|---|
| C0 | Scaffold, dependencies, folders, asset check, first commit | Claude Code | **Done** |
| G0 | Publish to GitHub, sync and branch policy, cloud session setup | Claude Code | **Done** |
| R1 | Scientific foundation: specialist agents, research documents, independent audit, revised Kiro prompt | Claude Code (research agents) | **Done, in review** (pull request open; not merged) |
| K1 | Requirements-first spec + steering in `.kiro/` | Kiro | **Next, after the R1 review** (prompt: `docs/research/KIRO_K1_PROMPT.md`) |
| K2 | Core engine + tests in `src/core`, `tests/core` | Kiro | Not started |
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
- **Deliverables:** nine documents in `docs/research/` plus `KIRO_K1_PROMPT.md`.
  `SCIENTIFIC_FOUNDATION.md` is the binding contract and overrides the others.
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

- [ ] Director: review and merge the R1 pull request; confirm ecommerce as primary scenario (ADR-008).
- [ ] K1: Kiro spec and steering (operator pastes the prompt in `docs/research/KIRO_K1_PROMPT.md`).
- [ ] C1: convert the ecommerce model JSON to the normative schema, fix `receipts` for sampled lead
      times, regenerate its Monte Carlo figures with the engine, then re-audit.
- [ ] C1 or P1: same conversion for the clinic model; use the audit's corrected optimum (6.20).
- [ ] C2: time the optimiser on the real engine and set the work cap from measurement.
- [ ] C2: publish a fingerprint test vector; check results are identical in two browsers.
- [ ] C3: open the "not verified" references that the README or methodology relies on, or reword.
- [ ] Not run in R1: the property-test catalogues (they become Kiro's tests in K2).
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
