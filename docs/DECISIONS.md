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

## ADR-005 — Lightweight string catalogue instead of an i18n library (4 Dec 2026)
`src/app/strings.ts` is a typed key-to-text map with a `t()` helper. Reason: keeps all user-facing
text in one place and translatable later, without adding a dependency on deadline day.
