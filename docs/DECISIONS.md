# Decisions

Short architecture decision records, newest last.

## ADR-001 — Stack and dependencies (4 Dec 2026)
Vite + React + TypeScript, browser-only, as fixed by BUILD_HANDOFF section 2. Dependencies and the
one-line reason for each:
- `zod` — validates imported model JSON at the boundary.
- `cytoscape` — interactive dependency graph.
- `echarts` — time-series and distribution charts.
- `lucide-react` — icon set (graph node and UI icons).
- `vitest` + `fast-check` — unit and property-based tests of the core.
- `@playwright/test` — browser smoke test.
- `tsx` — runs TypeScript scripts (future CLI) without a build step.

## ADR-002 — Split of ownership between Kiro and Claude Code (4 Dec 2026)
Kiro owns the analytical core (`src/core`, `tests/core`) and `.kiro/`; Claude Code owns the UI,
config and docs. Reason: the hackathon requires substantial, genuine Kiro use, and separate paths
prevent the two agents overwriting each other.

## ADR-003 — `assets/` kept, `public/assets/` is the served copy (4 Dec 2026)
The original kit folder is preserved untouched; Vite serves the copy in `public/assets/`. The UI
reaches assets only through `src/app/assetManifest.ts`, which a test checks against the disk.

## ADR-004 — Tests live in `tests/`, engine tests in `tests/core/` (4 Dec 2026)
Vitest runs in the `node` environment because the core is pure TypeScript. Browser behaviour is
covered by Playwright in `tests/smoke/` (excluded from Vitest).

## ADR-006 — R1 research milestone before Kiro (4 Dec 2026)
Sequence is now C0 → G0 → R1 → K1 → K2 → C1 → C2 → K3 → C3 → QA → RELEASE. Reason: the engine's
semantics, random streams and optimiser rules are fixed and independently audited before Kiro
spends credits on a spec, so Kiro implements one unambiguous contract.

## ADR-007 — `SCIENTIFIC_FOUNDATION.md` is the binding scientific contract (4 Dec 2026)
Where research documents disagree, the foundation wins. The specialist documents were not edited
after the audit, so the audit trail stays intact; their errata are listed in the foundation.
Notable choices: schema spelling of the mathematical specification; `prev` on states only; lazy
`if`; counter-based random streams `fmix32-chain-v1`; type 7 quantiles; once-per-run sampling in
P0; same-parameter intervention conflicts checked on the selection, not the model; exhaustive
enumeration capped at 4096 candidates.

## ADR-008 — Primary scenario is the fictional ecommerce flash sale (4 Dec 2026)
Departs from BUILD_HANDOFF section 1 (software dependency resilience). Reason: it fits the event
theme, exercises every engine feature, and has an audited negative result and an audited
interaction. The service-capacity queue stays as the verification fixture and simplest model; the
clinic model is the second example. The project director may overturn this.

## ADR-009 — Specialist agents and continuous integration (4 Dec 2026)
23 role definitions in `.claude/agents/`, generated from one table so they share a structure;
only the roles a milestone needs are activated. A minimal GitHub Actions workflow runs
`npm ci` and `npm run check`. No new runtime dependency was added in R1.

## ADR-005 — Lightweight string catalogue instead of an i18n library (4 Dec 2026)
`src/app/strings.ts` is a typed key-to-text map with a `t()` helper. Reason: keeps all user-facing
text in one place and translatable later, without adding a dependency on deadline day.

## ADR-010 — One authoritative scientific foundation (4 Dec 2026)
Kiro's K1 session wrote a root-level `SCIENTIFIC_FOUNDATION.md` that called itself binding. It
disagreed with the audited research foundation on many points. Decision: the only binding contract
is `docs/research/SCIENTIFIC_FOUNDATION.md`. The root file is now a short pointer. Kiro's original
text stays in history at commit `df40a98`. The differences are listed in
`docs/research/SPEC_RECONCILIATION.md`. Reason: two binding documents would eventually contradict
each other.

## ADR-011 — S1 reconciliation of the Kiro specification (4 Dec 2026)
Kiro's K1 specification was moved to `.kiro/specs/computational-core/` (requirements, design,
tasks) and rewritten against the 32 resolutions of the foundation and clarifications S1-a to S1-h.
The three steering files were edited to match. The project director authorised Claude Code to edit
these Kiro-owned files for this reconciliation only; ADR-002 (ownership) stands for all other work.
Kiro's idea structure and compatible requirements were kept; contradicting ones were replaced.
Kiro's original text is preserved in history (commit `df40a98`), and the work is logged in
`docs/KIRO_USAGE.md`.

## ADR-012 — Integration by file content, not by merging the R1 branch (4 Dec 2026)
The R1 branch's first commit contains a local scratch-folder path in three documents; its second
commit removes it. Merging the branch would put that path into `main`'s history. Decision: the R1
files (research documents, specialist definitions, CI workflow, `CLAUDE.md`, this decision log)
were brought onto a new branch started from current `main` as file content. Pull request #1 is
superseded by the S1 pull request and is closed without merging; its branch can then be deleted.

## ADR-013 — Handover check before starting a milestone (4 Dec 2026)
Kiro ran K1 on `main` without the research, which sat in an unmerged pull request. Decision: before
an agent starts a milestone, it confirms that the inputs it needs exist on `main` (for example by
listing the expected files). A milestone that lives only in an unmerged pull request has not been
handed over. The K2 prompt (`docs/research/KIRO_K2_PROMPT.md`) contains this check as a checklist.

## ADR-014 — The fingerprint hashes the model as written (4 Dec 2026)
The model fingerprint is the SHA-256 of the canonical JSON of the model exactly as the author wrote
it; defaults are not filled in first. So a model that states `start: 1` and one that omits it
behave identically but have different fingerprints. Reason: the fingerprint identifies a document,
and filling defaults would tie it to the engine version. The digest is a synchronous
pure-TypeScript SHA-256 inside the core (no `crypto` import in `src/core`), checked in tests
against published examples and Node's own implementation. Raised by the S1 audit (finding m14).
