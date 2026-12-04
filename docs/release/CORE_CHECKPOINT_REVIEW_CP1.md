# Independent review of core checkpoint CP1 (deterministic engine)

**What this is:** an independent check of the engine checkpoint published on `main` as commit
`8a2dc24` ("K2A CP1 deterministic engine Tasks 1-7"): its own tests re-run, plus 38 black-box
checks written by the reviewer without reading the engine's tests first.
**Date:** 4 Dec 2026, about 11:20 UTC. **Reviewer:** Claude Code (lead of the release branch), who
wrote none of the code under review. Run in a Linux cloud container, Node 22, **not in a browser**.
**Rule followed:** the reviewer reports and does not fix. `src/core` and `tests/core` were not
edited. Findings go to whoever now owns the core, through the director.
**Scope:** Tasks 1 to 7 only (validation, expressions, ordering, simulation, interventions, graph,
fingerprint). Monte Carlo and the optimiser are not in this checkpoint and were not reviewed.

## 1. Verdict

**Accept CP1 for the deterministic path, with three faults to fix before release** (section 4).
Every benchmark value the reviewer tried was reproduced through the public interface with models
written from scratch. No wrong number was found. The three faults concern hostile or unusual
input, not the arithmetic.

## 2. The checkpoint's own claims, re-run

| Claim in the commit message / `docs/BUILD_STATUS.md` | Re-run here | Result |
|---|---|---|
| `npm run check` passes | `npm ci` then `npm run check` at `8a2dc24` merged into this branch | **Confirmed**: typecheck, lint, tests, build all exit 0 |
| 10 test files, 117 tests (109 engine + 8 asset) | `npx vitest run --reporter=json` | **Confirmed**: 117 passed, 0 failed. Per file: errors 4, schema 25, expr 21, order 6, simulate 16, interventions 9, graph 5, sha256 15, hygiene 8, assets 8 |
| No `eval`, `Function`, `Math.random`, `Date`, DOM or `node:` in `src/core` | grep over `src/core` | **Confirmed** (only a comment mentions them) |
| Fingerprint of benchmark A is `sha256:4d09b305…f0e10f` | Present in `tests/core/sha256.test.ts`; the reviewer separately confirmed that the engine's hash equals Node's own SHA-256 of the engine's canonical text (check T21) | **Confirmed as implemented.** The canonical text was spot-checked on one sample (T22), not against the full RFC 8785 test set |
| "Property" tests | Search for `fast-check` in `tests/core` | **None.** The tests named "properties" are fixed examples. No property-based test exists in the core yet |

Two record-keeping slips, neither affecting behaviour:

- `docs/BUILD_STATUS.md` labels benchmarks A4 and A5 as "backlog: initial=0" and "initial=16". In
  `VERIFICATION_BENCHMARKS.md` A4 is conservation (30 = 18 + 12) and A5 is backlog-time (24). The
  tests themselves check the right things (`simulate.test.ts` lines 56 and 67).
- `.kiro/specs/computational-core/tasks.md` ticks tasks that name files which do not exist
  (`src/core/interventions.ts`, `tests/core/metrics.test.ts`, `compare.test.ts`,
  `canonical-json.test.ts`). The behaviour lives in other files and is exercised by other tests,
  but `aggregateMetric` and `canonicalJson` have no test file of their own.

## 3. The reviewer's own checks (38)

Script: a scratch file outside the repository, calling only `src/core/index.ts`. Models were built
in code with the reviewer's own variable names, not loaded from the fixture files.

| Group | Checks | Result |
|---|---|---|
| Benchmarks through fresh models: backlog 4, 8, 12; capacity 10 gives 0, 0, 0; capacity 10 at tick 2 only gives 4, 4, 8; conservation at a fractional capacity | T01, T02, T04, T05 | Pass |
| Order independence (variables declared in reverse); two runs give identical result objects | T03, T38 | Pass |
| Rejections: cycle (named `a, b, c, a`), division by zero, overflow to infinity, `prev` on a parameter, duplicate id, unknown reference, `min = max`, negative cost, horizon 1001, number given as text, not JSON, 200,000-level nested array, text over the size limit | T06 to T12, T18, T23, T24, T26, T35, T36 | Pass (each returns a coded error) |
| Semantics: nominal value is the triangular mode and the uniform midpoint; `if` is lazy; `clamp(lo, x, hi)` order; `time` leaf | T13 to T16 | Pass |
| Interventions: two on one parameter are a valid model and a rejected selection; a value outside the parameter's bounds is rejected | T17, T34 | Pass |
| Graph: 6 edges for the queue, exactly one marked previous-tick | T19 | Pass (the reviewer's first expectation of 5 edges was a miscount; the engine's 6 is right) |
| Fingerprint: unchanged by key order and declaration order; changed by a label edit; equals an independent SHA-256 | T20, T21, T22 | Pass |
| `__proto__` as a JSON key does not pollute `Object.prototype` | T28 | Pass |
| Hostile or unusual input | T25, T29, T30 | **Three faults**, section 4 |
| Observations | T27, T32, T33, T37 | Section 5 |

## 4. Faults

| ID | Severity | What happens | How to reproduce | Suggested fix (for the core's owner) |
|---|---|---|---|---|
| CR-1 | **Medium** | An expression nested about 1,000 levels deep makes `validateModel` and `parseModel` **throw an uncaught `RangeError`** (stack overflow inside Zod's recursive parse) instead of returning a coded error. The depth limit of 32 works up to at least 500 levels, then the crash comes first. Such a file is about 45 KB, far under the 1 MB limit | Build `add(add(add(…lit 1…)))` 1,000 deep and call `validateModel`. 500 deep returns `E_LIMIT_EXCEEDED` correctly | Measure depth with a loop (not recursion) **before** the Zod parse, or wrap the parse in `try/catch` and map `RangeError` to `E_LIMIT_EXCEEDED`. Add the test. The studio branch reports that it guards a 5,000-level document on its side; the core's "never throws" contract should still hold |
| CR-2 | **Low to medium** | A variable whose id is `constructor` loses its `W_BOUND_VIOLATION` diagnostic. The series and the `boundsViolated` flag are still right, but the diagnostics list is empty. Cause: id-keyed tables in `simulate.ts` are plain objects, so `table["constructor"]` finds the inherited `Object` function. This is security finding F2, now confirmed in code. `constructor` is the only id the pattern allows that collides | State variable with id `constructor`, bounds max 5, in the queue model. Compare with id `qq` | Use `Map`, or `Object.create(null)`, for every id-keyed table (`boundViolationFirst`, `boundViolationCounts`, `largeMagnitudeWarned`, and the value tables). Matters for the optimiser, which must reject candidates on this warning: it should read the flag, not the list, until fixed |
| CR-3 | Low | Unknown keys are silently accepted and dropped by validation (for example an extra top-level `extraKey`). The specification does not require rejection, but a mistyped optional field such as `duraton` is then ignored without warning, and the fingerprint of the raw file differs from that of the cleaned model | Add any unknown key to a valid model | Reject unknown keys (`z.strictObject`) or return a warning listing them |

## 5. Observations (not faults)

- **Size limit counts characters, not bytes** (`jsonText.length`). The constant is named
  `MODEL_JSON_BYTES`. A file of two-byte characters can be up to twice the stated size. Low risk;
  rename or count bytes.
- **`simulate(…, { parameterValues })` trusts its caller.** An unknown id or a non-parameter id is
  ignored without error; a non-finite value is caught later as `E_NON_FINITE`. Fine while only the
  Monte Carlo layer calls it; worth a check when that layer is written.
- **Timing, for orientation only:** the largest model the limits allow (200 variables, 1,000
  ticks) ran once in about 0.6 s in this container. This is one run on one machine in Node. It is
  **not** a browser measurement and must not be quoted as a performance figure.
- **Not reviewed:** RFC 8785 number formatting beyond one sample; benchmarks B, C, CB and D beyond
  the checkpoint's own passing tests; the 1 MB limit's speed; anything in a browser.

## 6. What this allows the release documents to say

- "The deterministic engine reproduces the hand-computed backlog fixture (4, 8, 12 and 0, 0, 0)":
  **supported**, by the engine's tests and by this review.
- "109 engine tests pass at commit `8a2dc24`": **supported** (recorded command above). The count
  will change; quote the number from the release commit.
- "Property-based tests": **not supported** for the core at this checkpoint.
- "The engine never throws on bad input": **not supported** until CR-1 is fixed.
- Gates: G2 is met for the core at this commit. G3 and G6 are met at engine level; their parts
  that concern the studio (import through the UI, the drawn graph) belong to the acceptance run.

## 7. Addendum: Kiro recovery snapshot `bf24b08` (branch `kiro/k2a-recovery-snapshot`)

Reviewed 4 Dec 2026, about 11:45 UTC, in a separate checkout; nothing was merged. The commit
message says it is Kiro's uncommitted work exactly as found when Kiro reached its usage limit,
committed by Claude Code only to preserve it, and that it is **not reviewed and not complete**.
This review cannot confirm that the content is unmodified; that rests on the committer's statement.

**Contents:** `src/core/simulate.ts` changed (75 lines), `src/core/selection.ts` new (183 lines),
`tests/core/selection.test.ts` new (210 lines, 23 tests).

| Check | Result |
|---|---|
| Typecheck, lint, tests on the snapshot tree | Pass: 11 files, **140 tests** (117 + 23), as the commit message states |
| The reviewer's 38 black-box checks, re-run on the snapshot | Same results as CP1 for all benchmarks. Improved: `parameterValues` naming an unknown or non-parameter id is now refused (`E_UNKNOWN_REF`), and a non-finite value is refused up front (`E_NON_FINITE_INPUT`). Unchanged: CR-1 (deep nesting crash) and CR-3 (unknown keys) |
| CR-2 (`constructor` id) | **Changed, not fixed.** The warning is no longer dropped, but its `violationCount` is now the text `"function Object() { [native code] }1"` instead of a number, because the count table is still a plain object. The new `totalBoundViolations` is correct (2) |

Points for whoever completes it:

1. **Result shape changed.** Bound-violation warnings are now issued once per variable **per
   tick** (before: once per variable), and the detail field is renamed from `count` to
   `violationCount`. Anything written against CP1, the studio included, must be re-checked.
2. **`selection.ts` is not exported** from `src/core/index.ts`, so nothing can call it yet. The
   commit message notes that `checkSelection` and `computeMetric` are absent.
3. A state variable missing from the tick's values still falls back silently to its previous
   value or 0 (`prevState[id] ?? 0`); the non-state case now returns `E_NON_FINITE` with a
   "variable not evaluated" reason, which is the wrong code for that fault. Both are meant to be
   unreachable, and no test shows them reached.
4. `selection.test.ts` has no property-based test.

**Verdict on the snapshot:** safe to build on (it breaks nothing the reviewer tests), but it is
partial work and must not be described as a finished or verified Kiro deliverable.
