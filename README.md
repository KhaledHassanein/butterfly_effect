# Butterfly Effect

**One decision. A thousand possible futures.**

A model-based decision studio that runs in the browser, built for Kiroween 2026 (category:
Frankenstein). You load a small system model written as equations; the engine computes how one
change cascades over time, explores uncertain inputs with seeded Monte Carlo, and searches the
on/off combinations of interventions that fit a budget.

It is a **scenario explorer conditional on modelled assumptions**. It is not a predictor, and its
bundled example (an invented shop, "Pumpkin & Co.") is not calibrated to real data.

- Live app: https://khaledhassanein.github.io/butterfly_effect/
- Method and limits: [`docs/release/METHODOLOGY_DRAFT.md`](docs/release/METHODOLOGY_DRAFT.md)
- Current state: [`docs/BUILD_STATUS.md`](docs/BUILD_STATUS.md)

## What it does

| Stage | What you can do | Computed by |
|---|---|---|
| The Oracle | Open the example or load your own model JSON; it is validated and refused with a coded reason if malformed | `validateModel`, `parseModel` |
| Web of Fate | See the dependency graph derived from the equations | `deriveGraph` |
| Parallel Realities | Switch interventions on and compare with the baseline, tick by tick | `compareScenarios` |
| Thousand Futures | Seeded Monte Carlo (100 to 1,000 runs): simulated 5th to 95th percentile range under the model's assumptions, and the share of runs that breach a threshold | `createMonteCarloStudy` |
| Fate Weaver | Exhaustive search of intervention combinations within a budget (up to 12 interventions, 4,096 candidates), on one nominal run or under uncertainty; reports the best among the enumerated candidates | `createOptimization` |
| The Ledger | Method, assumptions, engine capability table, exports | - |

Every number, graph edge and chart comes from the engine in `src/core` at run time. Nothing is
canned. There is no login, no server and no network request after the page loads. The bundled example uses synthetic data.

## Honest limits

- One invented example. Its "profit" is an **operating profit inside the model**: advertising spend
  and picker wages are counted, but three one-off intervention fees (temporary pickers, expedited
  restock, larger restock order) are charged separately against the budget and are not subtracted
  from the profit figure.
- The first-ranked combination can differ between a single nominal run and the average over sampled
  assumptions. The app reports both as computed; no explanation of the difference is claimed.
- Long runs are time-sliced on the main thread with progress and Cancel; there is no web worker. Cancel was
  not manually exercised in the final browser verification.
- Workload limits are listed in `.kiro/specs/computational-core/requirements.md` (release addendum):
  12 interventions and 4,096 candidates per search, 100 to 1,000 runs per study, 200,000 simulated
  runs per study or search, and a work budget of 50,000,000 units.
- One browser test (keyboard file chooser) fails intermittently in the test harness; cause unknown.
- English interface only. The text is keyed (`src/app/strings/`) so it can be translated.

## Run it

Needs Node 22.12 or newer.

```bash
npm ci
```

```bash
npm run dev
```

```bash
npm run check
```

`npm run check` runs the typecheck, lint, unit and property tests, and the production build.
`npm run smoke` runs the browser tests (needs `npx playwright install chromium` once).

## Who built what

- **Kiro**: the first specification and steering files in `.kiro/` (later reconciled jointly with
  Claude Code), and most of the deterministic engine (specification tasks 1 to 7) with its first
  tests. Kiro's unfinished work is preserved, unmerged, on branch `kiro/k2a-recovery-snapshot`.
  No Kiro hooks, MCP servers or powers were used.
- **Claude Code**: corrections to the deterministic engine, Monte Carlo, the search, workload and
  input safeguards, the studio interface, research and release documents, tests.
- **Human**: project direction, decisions and review.
- Specialist "roles" named in the documents are AI-simulated, not human experts. Decorative art is
  AI-assisted. Details: [`docs/KIRO_USAGE.md`](docs/KIRO_USAGE.md),
  [`docs/release/AI_ASSISTED_DISCLOSURE.md`](docs/release/AI_ASSISTED_DISCLOSURE.md).

## Licence

Intended licence: MIT. The licence file is added once the copyright holder is confirmed by the
project owner (draft: `docs/release/LICENSE_DRAFT.txt`).
