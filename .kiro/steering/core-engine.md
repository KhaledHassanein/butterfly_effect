# Steering: Core Computational Engine

**Applies to:** Kiro (K2, K3 milestones) and any agent authorised to work on `src/core/**`,
`tests/core/**`.
**Purpose:** Binding constraints for every implementation decision in the core engine.

> Written by Kiro in K1. Reconciled by Claude Code in S1 under the director's explicit
> authorisation (recorded in `docs/KIRO_USAGE.md`) so that it agrees with the binding scientific
> contract. Kiro's rules are kept unless they contradicted the contract.

## Read first

1. `docs/research/SCIENTIFIC_FOUNDATION.md`: the **binding scientific contract** (resolutions
   F1 to F32). It overrides every other document, this one included.
2. `docs/research/VERIFICATION_BENCHMARKS.md`: the expected values tests must reproduce.
3. `.kiro/specs/computational-core/requirements.md`, `design.md`, `tasks.md`.
4. For detail: `MATHEMATICAL_SPECIFICATION.md` (schema §11, errors §5.2, limits §9),
   `STATISTICAL_METHODS.md`, `OPTIMIZATION_METHODS.md`, all in `docs/research/`.

The root-level `SCIENTIFIC_FOUNDATION.md` written in K1 is **not** the contract; where it differs
from `docs/research/SCIENTIFIC_FOUNDATION.md` (Mulberry32, seed `S + i`, a 10,000-candidate cap
with greedy pruning, an FNV-1a fingerprint, `@prev` syntax, t = 0 for derived variables), ignore it.

## Absolute rules

### 1. Computed, never canned
Every number in every result comes from the engine evaluating the model at run time.
No fixture values, placeholder statistics, or hard-coded domain results.
Tests may use known-answer fixtures to *verify* computed results, not to *replace* computation.
A failing benchmark is a code bug: never edit an expected value to match the code.

### 2. Domain-agnostic core
The engine knows nothing about ecommerce, healthcare, software services or any other domain.
No imports, formulas, constants, variable names or strings related to "flash sale", "patients",
"inventory", "backlog" or any domain concept. Domain models are JSON in `src/examples/`
(Claude Code). Queue-shaped ids may appear in `tests/core/fixtures/` only.

### 3. Zero fabrication policy
- No invented test results in documents.
- No claimed Kiro usage without evidence; credit figures are read from Kiro, never estimated.
- No hook runs, test counts or feature flags without actual execution.
- Every number in a report must trace to a command actually run.

### 4. Explicit failure over silent degradation
- A Monte Carlo study with zero valid runs returns the typed failure `E_NO_VALID_RUNS` with
  per-code failure counts, never empty or misleading statistics.
- Division by zero returns `E_DIV_ZERO`; any non-finite value returns `E_NON_FINITE`; never NaN.
- A cycle through current-tick references is rejected with `E_CYCLE` naming the cycle (F5).
- Oversized models are rejected fast with `E_LIMIT_EXCEEDED`, not by a stack overflow.
- The engine never clamps silently: out-of-bounds inputs are rejected, out-of-bounds computed
  values raise `W_BOUND_VIOLATION` and the run continues (F7).
- Above the optimiser caps (4096 candidates; 5×10^7 work units, an unmeasured assumption) the
  optimiser refuses with a diagnostic. It never samples, prunes greedily or falls back (F29).

### 5. Separation of concerns
The module layout and dependency direction are in `design.md` §2 (`errors`, `limits`, `types`,
`schema`, `expr`, `order`, `interventions`, `simulate`, `metrics`, `compare`, `graph`,
`canonical-json`, `sha256`, `fingerprint`, `rng`, `distributions`, `stats`, `session`,
`montecarlo`, `enumerate`, `rank`, `optimize`, `sensitivity` (P1), `index`). One responsibility
per file, each under about 300 lines. No circular imports; imports flow downward only.
`simulate.ts` has no RNG; `rng.ts` and `stats.ts` know nothing about models; `graph.ts` does no
layout; `index.ts` has no logic.

### 6. Determinism contract
Given the same canonical model, selection, seed and run count, produce bit-for-bit identical
output on every invocation, independent of declaration order, object key order, chunk size and
cancel/restart (F5, MS §7). If a change breaks this, it is a bug, not a configuration option.
Cross-browser bit identity is expected but **not verified** (foundation §7.2).

### 7. Single sources of truth
- Schema: exactly MS §11 (F1). No aliases, no string expression syntax, no `type: "binary"` AST.
- Random streams: `fmix32-chain-v1` exactly as ST §1.3 (F15). No Mulberry32, no `Math.random`.
- Error codes: the one registry in `src/core/errors.ts` (F9).

## Code conventions for core/

### TypeScript strict mode
All files under `src/core/` use TypeScript strict mode (`tsconfig.app.json`).
No `any`. No `as unknown as X` escapes. No type suppression comments.

### Module exports
Every file opens with a header comment (what it is for and why). Every exported function has a
JSDoc comment:
```ts
/**
 * [One-sentence purpose].
 * @param param1 - [Description]
 * @returns [Description, including the Result error codes it can return]
 */
```

### Errors and results
- The public API returns `Result<T>` (`{ ok: true, value } | { ok: false, error }`) and does not
  throw for model, input or run failures (design §7).
- Every error carries a stable code from the registry plus a structured payload. The core holds no
  user-facing prose; the UI and CLI look messages up by code.
- Warnings (`W_*`) are returned as diagnostics and never abort.

### Numbers and money
- Reject any non-finite literal at load and any non-finite value during a run.
- Only costs and budgets are money: `costCents` and budgets are non-negative safe integers,
  validated (`E_INVALID_COST`), summed as integers and never rounded or converted (F12, F31).
- Model quantities are plain floating-point numbers compared raw; rounding is for display only,
  half away from zero, and never in the core's dynamics.
- `timeStep` is a label; never multiply by it (F8).

### No silent mutation
Functions accept a model and inputs and return new result objects. Never mutate the input model.

### No ambient state
No `Math.random`, `Date`, `performance`, timers, `crypto`, `node:*`, DOM or React under
`src/core`. Long work is exposed as a session the caller advances (design §4).

## Test conventions for tests/core/

- One test file per core module, mirroring `src/core/` (layout in `design.md` §9).
- Each test file opens with a comment explaining which invariants and benchmark ids it covers.
- Hand-computed fixture values carry an inline comment showing the arithmetic and the source
  section, e.g. `// A1: load 10, served min(10, 6) = 6, backlog 10 - 6 = 4`.
- Property tests use `fast-check` with a fixed seed; at least one property per major function.
- Integer benchmarks: `expect(...).toBe(...)`. Floating-point identities: the shared helper with
  tolerance `1e-9 × max(1, Σ|inputs|)` (F32). Do not use `toBeCloseTo`.

### Mandatory test cases
Every implementation commit must keep these green:
1. `simulate.test.ts`: **A1** demand 10, capacity 6, horizon 3 → backlog 4, 8, 12.
2. `simulate.test.ts`: **A2** demand 10, capacity 10 → backlog 0, 0, 0.
3. `order.test.ts`: **CY** current-tick cycle → `E_CYCLE` with the named cycle.
4. `order.test.ts` / `simulate.test.ts`: the same loop through `prev` on a state → valid run.
5. `interventions.test.ts`: **A3** capacity 10 at tick 2 only → 4, 4, 8.
6. `graph.test.ts`: derived edges equal the hand-annotated set (current and previous).
7. `fingerprint.test.ts`: the published benchmark A fingerprint vector.

From Phase 2 onwards also:
8. `rng.test.ts`: every known-answer vector of ST §1.5 (S1 to S6 and the `u` values).
9. `montecarlo.test.ts`: zero valid runs → `E_NO_VALID_RUNS` with a failure summary.
10. `montecarlo.test.ts`: same seed, deterministic model → identical results.
11. `optimize.test.ts`: over-budget candidates rejected with `over_budget`; BM-A to BM-D.
12. `optimize.test.ts`: result equals a brute-force reference on small random instances.

## What this specification does not authorise

- Implementing `src/app`, `src/components`, `src/workers`, `src/examples`: Claude Code owns these.
- Adding dependencies not already in `package.json` without a one-line reason in
  `docs/DECISIONS.md`.
- Connecting to external APIs, databases or networks.
- Implementing P1 features (CLI, sensitivity, lagged `prev(x, k)`, per-tick resampling, level
  grids, MCP) until all P0 gates pass.
- Claiming the optimiser is globally optimal beyond the enumerated candidates, or calling the
  output spread a "confidence interval", "prediction" or "forecast" (F24).

## Credit tracking

After each K2 task completes:
1. Record the credits used in `docs/KIRO_USAGE.md`, read from the Kiro interface.
2. Update `docs/BUILD_STATUS.md` acceptance gates.
3. Commit progress with a Conventional Commit message.

If credits run out before K2 completes, record this honestly in `docs/KIRO_USAGE.md`. Claude Code
may finish remaining core work, but that must be noted in every subsequent report.
