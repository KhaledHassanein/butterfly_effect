# QA report, milestone C1 (studio UI logic and screens)

Independent QA, written by an AI specialist in the qa-engineer role (simulated role, not a human credential).
All results are conditional on the model's stated assumptions. Nothing here is a real-world prediction.
Worktree: `<repo>`. No browser was used. No calculation engine exists in this branch.

## Commands and results (last run)

| Command | Result |
|---|---|
| `npx vitest run` | 15 files (14 passed, 1 failed), 350 tests: 347 passed, 3 failed |
| `npx tsc -b` | no errors |
| `npx oxlint` | 0 warnings in `tests/`; 2 warnings in `src/app/state/StudioProvider.tsx` (lines 93 and 117, see O5) |

Files written by QA: `tests/ui/{port,binding,runner,studioState,modelDocument,persistence,exporters,format,exprFormat,strings,hygiene,views}.test.ts`,
`tests/ui/fixtures/{tinyModel,scriptedSession,fakeEngine}.ts`, `tests/domain/pumpkinCo.test.ts`, this report.
`tests/ui/chartModels.test.ts` and `tests/assets.test.ts` belong to others and passed.
The fixtures are test doubles with hand-written values; none evaluates an expression or computes a statistic.

## Defects

### Found by QA, fixed by the lead, re-verified by QA (tests now pass)

| # | Where | What | Evidence (test) | Severity |
|---|---|---|---|---|
| F1 | `src/app/strings.ts` `t()` | A parameter containing `$&` or `$'` was mangled by `replaceAll`; a parameter value that looked like another placeholder was expanded a second time. | strings.test.ts "placeholder substitution" | low |
| F2 | `persistence.ts` `saveDocument` | Two saves in one millisecond with equal text length got the same id (delete would remove both). | persistence.test.ts "different ids" | low |
| F3 | `persistence.ts` `loadSession` | A snapshot with `study: null` or a non-string selection loaded as valid. | persistence.test.ts | low |
| F4 | `view/exprFormat.ts` | Threw on malformed trees; printed "1 undefined 2" for an unknown operator; `a < b < c` for a nested comparison; rounded a 15-digit literal to 12 digits; `time` and a variable named `tick` both printed `tick` (the example model has such a variable). | exprFormat.test.ts | low to medium |

### Open (tests stay failing; source not touched by QA)

| # | Where | What | Evidence | Severity |
|---|---|---|---|---|
| D1 | `src/components/futures/StudySettingsPanel.tsx:47` | The Futures screen throws `Cannot read properties of undefined (reading 'kind')` when an imported, unvalidated document has a parameter with no `distribution`. The outline reader accepts any variable with a string id and known type. Rendering crashes (whole screen unless an error boundary exists; not checked). | views.test.ts, futures, malformed document `{"variables":[{"id":"a","type":"parameter"}],...}` | medium |
| D2 | `src/components/weaver/OptimizerSettingsPanel.tsx:47` | The Weaver screen throws in `t()` (`reading 'replace'`) when an objective has no `direction`: it builds the key `shared.direction.undefined`. Same trigger class as D1. | views.test.ts, weaver, two malformed documents | medium |

Both only occur on an unvalidated document. With no engine every import is unvalidated, so today any malformed file can reach them.

### Observations (code reading, not proven by a failing test)

- O1 (low, not verified by execution): `StudioProvider.installDocument` saves the session snapshot with `stateRef.current.study` and `.optimizer` (the previous document's) when `keepWork` is false and no study is passed (`loadText`), while the reducer resets both. A restored session could then carry settings that were not on screen.
- O2 (low): with `keepWork` true the reducer filters only `selection`; `optimizer.candidateIds` and `objectiveId` are kept unfiltered. Today's edits never remove ids, so no visible effect.
- O3 (low): `buildOptimizationConfig` returns null only when `objectiveId` is null and the model has no objective; a set `objectiveId` on a model with no objectives gives a config.
- O4 (info): CSV exports start with `#` comment lines. That is not RFC 4180; spreadsheets show them as rows. Intentional per source comments, but worth a line in the user guide.
- O5 (info): oxlint warns `react/refs` (ref read during render) and `only-export-components` in `StudioProvider.tsx`.
- O6 (info): ECharts grid options in `BreachChart`, `FrontierChart`, `QuantileRangeChart`, `lineOption.ts` use physical `left`/`right`. That is the library's API; the hygiene scan covers CSS and inline styles only. Chart RTL behaviour not verified.
- O7 (info): Node 26 prints an ExperimentalWarning about `localStorage`; `defaultStore()` falls back to memory correctly.
- `readModelOutline` is deliberately lax (documented in `modelDocument.test.ts`); screens must guard every other field, which D1 and D2 show they do not yet.

## Gate-by-gate view (C1 scope)

| Area | Status | Basis |
|---|---|---|
| Engine port and binding | pass | port.test.ts, binding.test.ts (property test over all 2^10 subsets sampled; binding stays correct when `src/core/index.ts` appears) |
| Study runner (chunking, cancel, clock independence) | pass | runner.test.ts, 100-run property tests |
| State, keys, staleness | pass | studioState.test.ts (36 tests plus optimiser-runs behaviour: `uncertainty.runs` comes from `optimizer.runs`, not `study.runs`) |
| Document reading and editing, malformed JSON | pass | modelDocument.test.ts, `fc.jsonValue()` and arbitrary text never throw |
| Persistence, exports | pass | persistence.test.ts, exporters.test.ts (full-precision values, RFC 4180 quoting, provenance lines) |
| Formatting and expression printing | pass | format.test.ts, exprFormat.test.ts |
| String catalogue | pass | all 29 error and 3 warning codes have messages; no key clashes between modules; no banned word used as a claim |
| Pumpkin & Co. example (structure only) | pass | pumpkinCo.test.ts: 49 variables (24/4/21), refs resolve, no cycle, limits, audited `receipts` form with no `eq`, all notes illustrative, study file and `optimizerRuns` 100..1000 |
| Source hygiene | pass | hygiene.test.ts (no `tests/` import, no eval, no `Math.random`, no network call, no inline colour, no physical CSS property, no mock/fixture wording in app code) |
| Screens with no engine | partly pass | unavailable wording present, no `chart-host`, zero digits in analysis panels for realities, futures, weaver; malformed-document renders fail (D1, D2) |
| Screens with scripted engine | pass | hand-written values appear formatted, fingerprint, seed, runs and stream version appear, stale notice precedes stale results |

Banned-word rule: a sentence using `predict*`, `forecast*`, `confidence interval`, `prove*` or `causes` passes only if it also contains "not" or "never". 11 sentences were allowed under that rule and all were genuine negations ("They are not predictions.", "It is not a confidence interval and not a forecast.", "It does not show that one thing causes another." and similar). No other exceptions were needed.

## Not verified

- Anything in a real browser: layout, focus order, contrast, reduced motion, RTL, drawing of charts (static rendering runs no effects or clicks; browser globals were stubbed empty for `views.test.ts`).
- Any engine behaviour: no `src/core` in this branch. Numbers shown in tests are hand-written test values, so "the UI shows what the engine returned" is proven only for the scripted port.
- Click paths and provider actions (load, select, run, cancel) end to end; error boundary behaviour; the O1 mismatch by execution.
- `npm run build`, `npm run smoke`, CI.
- Spec compliance of the example's numeric values (structure only was checked).
