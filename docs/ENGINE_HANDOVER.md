# Engine handover status (core completion)

Status file for the computational core after Kiro reached its monthly usage limit on 4 Dec 2026.
Owner of this file: the Claude Code session completing the core on branch `claude/core-completion`.
It complements `docs/BUILD_STATUS.md`, which this session does not edit (other sessions own it
today). Authorship is recorded in `docs/KIRO_USAGE.md`.

All roles named here are AI-simulated. Every number below comes from a **synthetic fixture** (it
shows the code computes what the equations say), never from real use.

## Branches

| Branch | Content | Merge |
|---|---|---|
| `kiro/k2a-recovery-snapshot` (`bf24b08`) | Kiro's uncommitted work exactly as found, unreviewed | Never merged on its own; kept as the record |
| `claude/core-completion` | Recovery plus the three checkpoints below | By the director only, after review |

## What existed before the takeover (Kiro's work)

- Published: commit `8a2dc24`, deterministic engine tasks 1 to 7 (117 tests at that commit).
- Uncommitted in the working tree, preserved unchanged in `bf24b08`:
  - `src/core/simulate.ts` (modified): parameter override validation, a variable lookup map, a
    bound-violation diagnostic on every violating tick, `totalBoundViolations`, and an explicit
    error instead of a silent zero for an unevaluated variable.
  - `src/core/selection.ts` (new): `selectionCost`, `metricAbsoluteDiff`, `metricRelativePct`,
    `interpretChange`, `compareMetric`.
  - `tests/core/selection.test.ts` (new): 23 tests.
  - `npm run check` on that tree: 140 tests passed. It had not been reviewed against the spec.
- Not present, although `tasks.md` task 5.1 was ticked: `src/core/interventions.ts`,
  `checkSelection`, `computeMetric`; and the test files `metrics.test.ts`, `compare.test.ts`,
  `canonical-json.test.ts`, `fingerprint.test.ts` named in tasks 4.3, 5.2 and 7.2.
- Nine untracked images in `assets/visuals/` were in the working tree. They are not engine work;
  this session left them untouched and uncommitted.

## Checkpoint 1: recovered work and deterministic corrections

Evidence: `npm run check` green on the checkpoint 1 tree alone: 13 test files, 218 tests (140 before). The frontend's example
model (`pumpkin-co.model.json` from `claude/c1-parallel-studio`) was loaded once through the
corrected engine in a temporary test: same fingerprint (`sha256:efb1b603…2774`), 142 nodes, same
single warning, and bit-identical objectives (626,964; 686,589.6000000002). That probe was deleted
and is not part of the suite, because the example belongs to the frontend branch.

| Audit item | Fix | Test |
|---|---|---|
| D1, D-02, F4 deep nesting throws | `input-scan.ts`: iterative scan before any recursive step; `E_LIMIT_EXCEEDED` (`astDepth` or `inputNesting`); parser stack overflow caught | `hardening.test.ts` D1 (up to 50,000 levels, self-referencing object) |
| D2 lone surrogates | Rejected in the scan with `E_SCHEMA` `reason: loneSurrogate`; end-of-string case fixed in `canonical-json.ts` | D2 |
| D3 parameter overrides | Kiro's validation kept and completed: unknown key, non-number, non-finite, out of bounds, non-object | D3 |
| D4 unknown objective reference | `E_UNKNOWN_REF` at load for objectives and `metricBound`; duplicate objective ids; `E_INVALID_BUDGET` | D4 |
| D5 unknown keys | Every schema object is strict; `E_SCHEMA` `reason: unrecognized_keys` | D5 (includes `__proto__`) |
| D6 bound-violation count | One diagnostic per variable at its first violating tick, `count` = violating ticks (design §5, MS §5.2). Kiro's per-tick variant was not kept: it contradicts the design and would produce up to 200,000 records per run. `totalBoundViolations` kept | D6 |
| D7 specific codes | Value rules moved out of Zod into `semantic.ts`: `E_SCHEMA_VERSION`, `E_INVALID_ID`, `E_INVALID_COST`, `E_INTERVENTION_WINDOW`, `E_NON_FINITE_INPUT`, `E_LIMIT_EXCEEDED` (`literalMagnitude`, `horizon`) | D7, `schema.test.ts` (8 expectations changed from `E_SCHEMA` to the MS §5.2 code) |
| D8 prose in errors | `details.message` removed; `details.reason` is a key | D7/D8 |
| D9, F3 size in bytes | UTF-8 bytes counted before parsing | D9 |
| D10 public surface | `checkSelection`, `computeMetric`, `selectionCost`, comparison helpers exported; `CoreFailure`, `ok`, `err`, `topologicalOrder`, `extractEdges` no longer exported | `metrics.test.ts` |
| D11 malformed selections | Shared `checkSelection`: array of strings, length limit, duplicates count once | D11, `metrics.test.ts` |
| D13 paths | Semantic errors use ids (`/variables/load/expr/args/1`); structural errors use array positions | D7 |
| D-01 wrong cycle | `findCycle` walks predecessors as MS §2.2 says | D-01 |
| F2 id-keyed tables | Working tables have no prototype; lookups on caller data use `Object.hasOwn`/`Map` | F2 (`constructor`, `prototype`, …) |
| F6 free text | Length limits (200 single-line, 2,000 notes) and no control characters | F6 |
| Silent fallbacks | No `?? 0` or `?? []` left in simulate, compare or metrics; a metric that cannot be computed is NaN | `metrics.test.ts` |
| False-positive tests | 84 `if (!x.ok) return;` in Kiro's tests replaced by a throw; `toBeCloseTo` removed | whole suite |

### Changes the frontend should know about (public API)

- New exports: `checkSelection`, `computeMetric`, `selectionCost`, `compareObjective`,
  `compareMetric`, `metricAbsoluteDiff`, `metricRelativePct`, `interpretChange`, types `Selection`,
  `MetricSpec`, `MetricComparison`, `ChangeInterpretation`. Removed exports: `CoreFailure`, `ok`,
  `err`, `topologicalOrder`, `extractEdges` (the studio did not import them).
- `E_SCHEMA.details` is now `{ path, reason, expected?, keys? }`; there is no `message`.
- Unknown keys in a model file are now errors. A model that relied on an extra field must declare
  it in the schema first.
- `simulate` and `parseModel`/`validateModel` no longer throw for any input tested; the studio's
  `guardResult` wrapper is now a second line of defence only.
- `W_BOUND_VIOLATION.details` is `{ value, bound, count }` (first violating tick in `tick`).
- `SimulationResult` has two fields beyond design §3.4: `boundsViolated`, `totalBoundViolations`.

### Deliberately not changed

- D12 (output key order): `series` keeps declaration order. The studio uses the first key as its
  default variable, so sorting keys today would change what it shows. Values are unaffected.
- The 5×10^7 work cap is still an unmeasured assumption (F29).

## Checkpoint 2: random streams, statistics and Monte Carlo (tasks 8, 9, 10)

Written by Claude Code. `rng.ts`, `distributions.ts`, `stats.ts` and their tests were written by
a statistician-role subagent (Claude Sonnet) and reviewed by the lead session; `session.ts`,
`sampling.ts`, `montecarlo-config.ts`, `montecarlo.ts` and `montecarlo.test.ts` by the lead session
(Claude Fable 5.2). None of this is Kiro's work.

Evidence: `npm run check` on the checkpoint 2 tree: 17 test files, 319 tests.

| Item | Where | Evidence (synthetic fixtures) |
|---|---|---|
| `fmix32-chain-v1` streams, seed validation | `rng.ts` | S1 to S6 and all 34 known-answer vectors of ST §1.5 as literals; 37 tests |
| Fixed, uniform, triangular (inverse CDF, one `u`) | `distributions.ts` | S11 worked examples incl. degenerate modes, MS AC1.5; 16 tests |
| Mean, two-pass sd, SE, type 7 quantiles, Wilson | `stats.ts` | S7 (1.035, 5.1, 9.125), S8 ([0.0700, 0.1981]), S9 for n = 1, 10, 100, 1000; 17 tests |
| Common random numbers | `sampling.ts` | ST §4.4 table (10 runs, seed 42) reproduced run by run through the sampler and `simulate` |
| Seeded Monte Carlo | `montecarlo.ts` | ST §4.4 at N = 1000, seed 42, through `runMonteCarlo`: p05 0, p50 0.2745, p95 8.3542, mean 2.1423, sd 2.9375; ST §5.2 paired difference −1.2154, SE 0.0426. All match to the printed digits |
| Chunking, progress, cancellation | `session.ts` | Chunk sizes 1, 7, 100, N give byte-identical JSON; cancel gives `E_CANCELLED {completedRuns}`; a restart reproduces the full result |
| Failed-run accounting | `montecarlo.ts` | Partly failing model: failures counted by code, first failures listed, statistics over valid runs only |
| Zero valid runs | `montecarlo.ts` | `E_NO_VALID_RUNS` with per-scenario counts by code; no statistics returned |
| Workload safeguard | `montecarlo-config.ts` | scenarios × runs × horizon × nodes above 5×10^7 refused before any run, every factor stated |

Notes for the frontend:
- `createMonteCarloStudy`, `runMonteCarlo`, `RNG_VERSION` and the types of design §3.5 are exported
  with the exact field names of `src/app/engine/contract.ts`. `scenarios` and `metrics` are optional
  in the engine's config type (defaults: baseline only; the model's objectives).
- The baseline is always scenario 0 with id `baseline`; a configured scenario may not use that id.
- `session.result()` before the last unit returns `E_CANCELLED` with `reason: "notFinished"`.
- A run whose metric overflows to a non-finite number counts as a failed run (`E_NON_FINITE`).
- Not verified: speed. The 5×10^7 cap is still the unmeasured assumption of F29.
