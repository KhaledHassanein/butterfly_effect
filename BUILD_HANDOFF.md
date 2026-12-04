# BUTTERFLY EFFECT — MASTER BUILD HANDOFF
**Kiroween 2026 | Frankenstein | One decision. A thousand possible futures.**

Start here. This is the single source of truth for the build. It defines a deadline-compatible implementation, not completed application functionality. The assets in this kit are original starter SVGs and synthesized audio. No local drive access is assumed.

## 0. Operator instructions (Windows, Kiro + Claude Code)
1. Extract this ZIP outside your project, then copy `BUILD_HANDOFF.md` into the root of the Butterfly Effect folder and copy `assets/` to `public/assets/` (merge carefully, do not overwrite existing work). Open that folder in Kiro.
2. In Kiro's PowerShell terminal, run `Get-Location`, `Get-ChildItem -Force`, `node --version`, `npm --version`, `git --version`, `claude --version`. Use the actual project directory, not an assumed path. If there is an existing repository or app, inspect and reuse it; do not scaffold over files.
3. If the directory has no application, ask Claude Code to scaffold into the existing folder without overwriting the handoff or assets. Suggested: create Vite React TypeScript scaffolding in a temporary sibling folder and copy only non-conflicting scaffold files into the project. Install `cytoscape echarts zod lucide-react`; dev dependencies `vitest fast-check @playwright/test tsx @types/node`. Use current package versions verified by the installer. Run `npm install`, `npm run dev`, then `git status`. Initialize Git if necessary. Create an initial checkpoint only when safe. Do not add credentials.
4. Check Kiro credit balance and register on Devpost. The official deadline is Friday 4 Dec 2026, 14:00 PST / 22:00 UTC / Saturday 5 Dec 00:00 Cairo. Set an internal stop at 23:00 Cairo; allocate at least one hour for deployment, video and submission. If the available time is shorter, cut optional features immediately.
5. Launch Claude Code by running `claude` at the project root. Paste PROMPT C0 below. Exit or stop it before running Kiro tasks on overlapping files. Use Git checkpoints. Never allow both agents to edit the same paths concurrently.

## 1. Product constitution
Build a working **model-based decision engineering studio**. It translates a system model into executable equations, calculates cascading outcomes over time, explores uncertain parameters and searches for feasible interventions. User can import new model JSON; outcomes must be computed, not canned. Showcase software dependency resilience as the principal domain (synthetic service capacity/queue data); optional commerce or hospital operations example. No real patient data. No real infrastructure probing. Do not call assumptions established causal facts. No paid API, account or database needed to use P0. Optional AI proposes models, but humans must approve inputs; never claim a stub or precomputed fixture is live AI. This is a model-based scenario explorer, not a validated real-world predictor. Name is metaphorical; do not imply mathematical chaos unless implemented and tested.

## 2. Scope and architecture
P0: real custom JSON import/export; validated model, editable parameters and interventions; typed deterministic simulation; time steps and explicit previous-step feedback; baseline vs intervention; seeded Monte Carlo (100–1000 runs, cancellation/worker or chunking); exposure to model assumptions; cost-constrained optimizer; dynamic graph and time series, provenance; tests, deploy, no login. One complete domain workflow. P1 only after P0 passes: CLI with JSON output and exit codes, Kiro hook, sensitivity ranking using finite differences or one-at-a-time parameter perturbations, second genuinely distinct example, model version comparison, optional MCP tool. P2: optional Neon-backed versioned model storage, live LLM extraction adapter, Power, extra visual/audio polish. No claims of unimplemented features.

Single TypeScript analytical core (no duplicate formulas in UI); React/Vite; Cytoscape; ECharts; Zod; IndexedDB or localStorage abstraction; Vitest/fast-check; Playwright smoke test. Browser-only by default. Use Web Worker if appropriate; a cancellation-safe chunked loop is acceptable. Monorepo not necessary today.

Suggested folders:
```
.kiro/                 # real specs, steering, hooks; commit root directory
src/core/              # model schema, evaluator, simulation, RNG, stats, optimizer
src/examples/          # synthetic fixture models and expected results
src/app/               # orchestration/state and persistence adapters
src/components/        # model editor, graph, charts, inspector, optimizer
src/styles/            # theme, reduced motion, accessibility
src/workers/           # optional worker boundary
scripts/               # optional CLI, check runner
public/assets/         # provided original starter asset pack
 tests/                # unit, property and integration tests
 docs/                 # model schema, methodology, Kiro use, limitations
```

## 3. Model and computational contract (Kiro owns P0 core)
Model schema: `schemaVersion`, `id`, `name`, `timeStep`, `horizon`, `variables`, `interventions`, `objectives`, `constraints`. Variable: stable id, label, unit, source/assumption, type (parameter, state, derived), finite initial value where needed, bounds, expression or distribution where appropriate. Distribution: fixed, uniform or triangular; define and test sampling. An intervention is an explicit assignment/override to a permitted parameter, with nonnegative cost, and optionally duration. Objective is an explicit metric and direction (e.g. minimize cumulative unserved demand); constraints are typed budget and allowed bounds. Use integer cents for monetary comparisons or clearly documented numerical tolerance. Reject duplicate/missing ids, malformed expressions, unknown references, invalid bounds, nonfinite results, excessive horizon/model sizes, and invalid intervention sets. No JavaScript eval, Function constructor, untrusted code execution or implicit cyclic equations.

Expression DSL: structured AST of literals, current references, previous-step references, add/subtract/multiply/divide/min/max/clamp and optional comparisons/conditional; whitelist operators, reject divide-by-zero, invalid arity and nonfinite intermediate results. Topologically evaluate current-step derived dependencies; reject instantaneous cycles, allow only explicit previous-step state feedback. Document t=0 and update semantics. Interventions apply before dependent evaluation. A graph edge must come from a real expression reference (including temporal edge distinction); no hardcoded edges. Record per-variable contributing expressions/inputs and assumption metadata. Do not pretend this proves causal attribution.

Example system: service demand, per-instance capacity, replica count, downstream capacity, served requests, backlog, service cost and cumulative unserved demand. At each tick: backlog + incoming demand -> available load -> served = min(load, effective capacity); next backlog = load - served; derive costs and cumulative metrics. A demand spike or capacity reduction propagates via actual equations. Model constraints must be consistent with units and time steps. Provide simple hand-computed fixture: demand 10/tick, cap 6, starting backlog 0; end-of-tick backlogs 4,8,12 over three ticks. With cap 10, backlog 0,0,0. Explain clearly whether unserved demand means backlog or lost work; never sum backlog as unique lost transactions. Choose objective explicitly, e.g. final backlog or backlog-time (request-ticks).

Simulation: output time-indexed values, diagnostics, model version/hash or stable fingerprint, scenario configuration. No nonfinite outputs. Baseline and intervention use common random seeds and sampled exogenous variables where valid to reduce comparison noise. For Monte Carlo report runs, seed, empirical p05/p50/p95 and probability of breaching a user-defined threshold; these are conditional on modeled assumptions, not real-world calibrated probabilities. Optimizer: enumerate a bounded number of intervention subsets or grid candidates; evaluate with identical seeds; respect budget and constraints; identify ties deterministically; return selected and rejected alternatives and tradeoff frontier if possible. Avoid claiming global optimality outside enumerated candidates. Cap workload and display progress/errors.

## 4. Sequential agent prompts (copy/paste in order)
### C0 — Claude Code: scaffold and orchestration only
```
Read BUILD_HANDOFF.md fully. Inspect existing files and git state first. Preserve all user files and supplied assets. Scaffold a React+TypeScript Vite project if absent, install dependencies, prepare scripts dev/build/test, folders, .gitignore excluding secrets and node_modules but NOT .kiro, and README placeholders marked pending. Do not implement src/core or core tests: Kiro owns those. Create docs/BUILD_STATUS.md with exact status and task ownership. Verify startup and report commands/results. Commit only scoped changes if safe; do not push, deploy, access external data, or request new paid services. Stop and tell me what to do in Kiro.
```
### K1 — Kiro: create Requirements-First feature spec
```
Read BUILD_HANDOFF.md, especially sections 1–3 and 5. Create a concise Requirements-First feature spec for Butterfly Effect's shared computational core in .kiro/specs/ and suitable project steering. Focus on typed model import, safe AST DSL, current vs previous-step semantics, intervention evaluation, seeded Monte Carlo and constrained optimizer. Include executable correctness properties, a small analytically verifiable model, and testable acceptance criteria. Do not implement UI or cloud services. Keep tasks small and prioritize deterministic engine first. Stop after spec generation; no Run All Tasks. Budget is limited to 50 total credits.
```
Review the actual spec and verify it matches the contract; record actual credit consumption. Target 4–6 credits planning, not guaranteed. Approve only scoped tasks.
### K2 — Kiro: implement core and tests
```
Implement only the approved deterministic core tasks and their tests first. Own src/core and corresponding tests. Implement schema validation, safe AST interpreter, topological current-step ordering, explicit previous-step state update, deterministic baseline/intervention comparison, graph derivation and the hand-computed backlog fixture. Execute tests, show failures fixed, and report exact exports and known limits. Stop when tests pass. Then, if sufficient credits remain, implement seeded Monte Carlo and bounded constrained optimization with tests in a separate checkpoint. No UI, no cloud, no invented results. Save actual .kiro specs and test evidence. Report actual test counts and commands.
```
Allocate roughly 20–30 credits for meaningful implementation and verification; check after each task. Keep 8–10 credits for fixes/hooks if possible. No guarantee of exact usage. If exhausted, Claude may complete remaining core functionality transparently, but do not misrepresent Kiro usage. Insufficient Kiro use can disqualify.
### C1 — Claude Code: complete frontend and supporting modules
```
Read BUILD_HANDOFF.md, actual .kiro specs, docs/BUILD_STATUS.md, core exports and test results. Integrate the existing Kiro core; do not duplicate calculations or silently rewrite it. Build the entire P0 user journey: cinematic landing, one-click real example, model import/export, parameter editor, intervention selector, computed dependency graph, baseline/intervention timeline, uncertainty distribution, budget optimizer, assumptions and evidence inspector. Use actual engine outputs only. Integrate assets from public/assets using manifest. Include responsive design, keyboard controls, reduced motion, opt-in muted audio and accessible contrast. Add browser smoke test, local model persistence and usable failure states. Implement no fake controls. Run typecheck/test/build and browser smoke where available. Prioritize a working vertical path; stop adding optional features if any P0 acceptance gate fails. Update BUILD_STATUS with commands and honest status, commit scoped files. Stop for review.
```
### C2 — Claude Code: end-to-end hardening, not new scope
```
Read BUILD_STATUS and inspect current repository. Run the full test suite, production build and one real browser session. Verify imported custom models (not only canned examples), invalid JSON, deterministic repeated runs, graph edges, baseline/intervention difference, Monte Carlo reproducibility, optimizer budget, export and reload. Fix real bugs without changing core semantics without a test and documented reason. Add an explicit example showing a negative result (intervention may worsen objective). Run accessible keyboard and mobile smoke checks. Produce docs/METHODOLOGY.md and concise README with setup, model format, limitations, architecture, actual benchmark results and exact testing commands. Keep docs truthful. No broad feature expansion. Do not publish secrets or user data.
```
### K3 — Kiro: actual engineering regression workflow
```
Review core implementation against the approved spec, independently execute tests, add a real property-based test for a missing invariant if feasible, and use Kiro's hook UI to configure a scoped regression check on core/model changes or manual invocation. Hook should invoke a real test/check script, not a no-op. Verify it actually fires and record evidence. If credits permit, implement a CLI wrapper to use the same engine; optional MCP/Power only after all gates pass. Record actual Kiro contributions in docs/KIRO_USAGE.md. Do not fabricate hook execution, test counts, or usage history.
```
### C3 — Claude Code: release candidate
```
Freeze features. Execute npm ci (or documented equivalent), npm test, npm run build, and applicable smoke tests. Inspect git status, .gitignore, tracked .kiro, third-party licenses, no credentials, no invented demo results. Prepare an MIT license with actual author details supplied by operator, README install instructions, Devpost draft, under-3-minute video outline, and deployment instructions (static Vite site). Do not submit, push public changes or publish video without operator authorization. Produce release checklist with each check pass/fail/not run; prioritize fixing blockers. Report only completed features.
```

## 5. Acceptance gates and verification
G1: clean install + dev server works. G2: core tests pass; 3-step backlog fixture matches 4/8/12; cap=10 yields zero. G3: arbitrary valid model input changes outputs without editing source. Reject instantaneous cycles and nonfinite data, allow previous-step feedback. G4: same seed and model produce identical Monte Carlo output; quantiles ordered; all sample results finite or diagnosed. G5: optimizer respects budget, matches exhaustive reference on small case, deterministic tie; no negative costs. G6: graph derives edges from AST and distinguishes prior/current time. G7: UI matches engine outputs, handles malformed files, demonstrates one realistic workflow. G8: production build and browser smoke test, accessible controls, no network dependence for core. G9: public functional URL, public GitHub, actual license and assets, .kiro committed (inspect `git ls-files .kiro`), no secrets, video public YouTube under 3 min, English description, category Frankenstein, truthful Kiro writeup. No fabricated test results. Optional additions only if all applicable gates pass.

## 6. UI and art direction
A haunted observatory: black-violet background, luminous butterfly network, amber interventions, rose failure states, teal improvements. Colors: #0A0814 abyss; #19132B panel; #A78BFA spectral violet; #F9B36C amber; #65F5CA recovery; #FB7185 risk; #EDE9FE text. Use system fonts to avoid bundling fonts. Visual language: the Oracle (model import), Web of Fate (graph), Ripple Engine (simulation), Parallel Realities (comparison), Thousand Futures (Monte Carlo), Fate Weaver (optimizer). Plain-language subtitles always visible. Landing must lead to usable simulation within one click. Do not let hero art cover data/labels. Responsive graph, tooltips, high contrast; no flashing, respect prefers-reduced-motion. Sound off by default; no autoplay.

## 7. Asset manifest (provided vs planned)
Copy kit `assets/` to `public/assets/`. Paths relative to that folder:
- `brand/logo.svg` — original editable vector mark, use header/logo and favicon.
- `brand/wordmark.svg` — original vector lockup, use hero, README, social.
- `visuals/hero.svg` — original procedural vector background, use hero; CSS overlay for text contrast.
- `visuals/grid.svg` — subtle reusable grid background.
- `visuals/timeline.svg` — original decorative split timeline, use empty state/intro only; not analytical output.
- `social/cover.svg` — original 1200×630 cover; convert to PNG before sites requiring raster.
- `audio/reveal.wav`, `audio/resolve.wav` — original synthesized short sound cues, optional, off by default.
- Planned: cinematic raster hero image, animated butterfly particles via CSS/SVG, dynamic graph node icons from Lucide, app screenshots/video after implementation. Do not represent decorative image as computed data. No third-party copyrighted artwork or music included. Actual graphical asset files are provided; no UI or simulation code is claimed complete.

## 8. Neon decision and optional integration
P0 works with local persistence and import/export. Neon is optional for saved workspaces, versioned models, simulation run metadata and reproducibility. It is not the numerical engine, not a graph layout engine and not required to execute Monte Carlo. Only add if P0 release is verified and time permits. At project root `npx neon@latest init` (official CLI docs; review prompts and authorize only intended project). Configure Kiro MCP via official instructions if needed. Use development branch, least privilege. Never put DATABASE_URL or MCP API keys in client, logs or tracked files. Implement server-only API with auth/access controls, validated model limits, migrations and tests. No public unauthenticated write endpoint. Suggested tables: models(id, owner_id, name), model_versions(id, model_id, version, schema_version, model_json, created_at), simulation_runs(id, model_version_id, seed, config_json, summary_json, created_at); foreign keys, uniqueness and access policies. Database branches are for isolated development/testing, not one branch per simulation run. If no secure API deployment, leave Neon unimplemented and document it honestly. Official links: https://neon.com/docs ; https://github.com/neondatabase/mcp-server-neon

## 9. Competition and demo
Official rules https://kiroween.devpost.com/rules (checked Dec 4 2026). New project, substantial Kiro usage, public working URL, public GitHub with root .kiro and open-source license, public YouTube demo <3 minutes, English submission, category and Kiro writeup. Third-party integrations must be authorized; disclose pre-existing work beyond standard resources. Keep app available through judging. Verify current regional eligibility and applicable terms. Never claim unused Kiro features or a working Power without testing. Optional blog/social if core submission complete; check exact official conditions.

Suggested demo: 0:00 problem; 0:20 import a model; 0:40 actual graph from model; 1:00 intervention and dynamic cascade; 1:30 seeded Monte Carlo and uncertainty; 1:55 budget optimizer; 2:20 actual Kiro spec/test/hook evidence; 2:45 limitations and practical value. Record actual app running, not concept screens. Use original sound or none. Keep under 3 minutes.

Scientific references for methodology review (not claims of validation): https://www.pywhy.org/dowhy/ ; https://simpy.readthedocs.io/ ; https://pysd.readthedocs.io/ ; https://www.anylogic.com/ ; https://www.netlogo.org/ . Cite only sources actually consulted in submission. Synthetic assumptions, no calibrated predictive claims. Include actual model and reproducible seed when reporting performance.

## 10. Deadline triage
Immediately scaffold and run K1/K2. If deterministic core is not green, stop everything else. If time becomes short, prioritize import + real simulation + graph + one intervention + tests and public release over Monte Carlo extensions, optimizer UI, AI, Neon, MCP or sound. Do not remove scientifically essential assumptions/limitations. Record actual time/credits after milestones. Reserve final hour for upload and Devpost. Final acceptance is based on demonstrated functionality, not feature count. This brief is a proposed architecture and does not establish eligibility, winning probability, or completion.
