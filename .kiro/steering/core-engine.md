# Steering: Core Computational Engine

**Applies to:** Kiro (K2, K3 milestones) — `src/core/**`, `tests/core/**`  
**Purpose:** Binding constraints for every implementation decision in the core engine.

## Absolute Rules

### 1. Computed, Never Canned
Every number in every result comes from the engine evaluating the model at runtime.
No fixture values, placeholder statistics, or hardcoded domain results.
Tests may use known-answer fixtures to *verify* computed results, not to *replace* computation.

### 2. Domain-Agnostic Core
The engine knows nothing about ecommerce, healthcare, or any specific domain.
No imports, formulas, constants, or strings related to "flash sale", "patients", "inventory",
or any domain concept. Domain specifics belong in model JSON files in `src/examples/`.

### 3. Zero Fabrication Policy
- No invented test results in documents.
- No claimed Kiro usage without evidence.
- No hook runs, test counts, or feature flags without actual execution.
- Every number in a report must trace to a command actually run.

### 4. Explicit Failure Over Silent Degradation
- Monte Carlo with zero valid runs must throw or return a typed failure, not empty quantiles.
- Division by zero must surface as an error, not NaN.
- Cycle detection must reject the model, not silently loop.
- Large models must be rejected fast, not cause stack overflow.

### 5. Separation of Concerns
```
src/core/
  schema.ts         — Zod model schema; validation; no evaluation logic
  expression.ts     — Expression AST types and parser/validator
  evaluator.ts      — Safe expression evaluation; no I/O
  simulation.ts     — Deterministic time-step loop; no RNG
  rng.ts            — Seedable PRNG; no model references
  distributions.ts  — Sampling functions; depends only on rng.ts
  montecarlo.ts     — Monte Carlo runner; depends on simulation + rng
  optimizer.ts      — Intervention enumeration; depends on simulation
  graph.ts          — Dependency graph derivation from AST; no layout
  index.ts          — Public exports; no internal logic
```
No circular imports between these modules. Import hierarchy flows top-to-bottom.

### 6. Determinism Contract
Given the same:
- Model JSON
- Intervention set
- Seed (for stochastic runs)

Produce bit-for-bit identical output on every invocation, on every machine.
If a change breaks this, it is a bug, not a configuration option.

## Code Conventions for core/

### TypeScript Strict Mode
All files under `src/core/` use TypeScript strict mode. `tsconfig.app.json` already enforces this.
No `any` types. No `as unknown as X` escapes. No type suppression comments.

### Module Exports
Every exported function has a JSDoc comment with:
```ts
/**
 * [One-sentence purpose].
 * @param param1 - [Description]
 * @returns [Description]
 * @throws {ValidationError} [When]
 */
```

### Error Types
Core defines three error classes (never use raw `Error` in public API):
- `ModelValidationError` — invalid model JSON structure.
- `EvaluationError` — runtime arithmetic error (nonfinite, divide-by-zero).
- `MonteCarloError` — zero valid runs or statistical impossibility.

### Numeric Stability
- Reject any result where `!isFinite(value)`.
- For cost comparisons: use integer cent arithmetic (multiply floats by 100 and round before comparing to budget).
- Document unit and precision expectations in every exported function that handles monetary values.

### No Silent Mutation
Simulation functions accept model and inputs; return new result objects. Never mutate the input model.

## Test Conventions for tests/core/

- One test file per core module (e.g., `tests/core/simulation.test.ts`).
- Test file opens with a comment explaining what invariants it covers.
- All hand-computed fixture values include an inline comment showing the arithmetic.
- Property tests use `fast-check` for input generation; at least one property test per major function.
- Assertion: use Vitest's `expect(...).toBe(...)` for exact matches; `toBeCloseTo` only for intentionally approximate results with documented epsilon.

### Mandatory Test Cases (from spec section 3)
Every implementation commit must maintain:
1. `simulation.test.ts`: demand=10, cap=6, horizon=3 → backlogs [4, 8, 12]. // 4+6=10; 8+6=14>10 so backlog grows
2. `simulation.test.ts`: demand=10, cap=10, horizon=3 → backlogs [0, 0, 0].
3. `expression.test.ts`: instantaneous cycle → `ModelValidationError`.
4. `expression.test.ts`: previous-step feedback → valid simulation.
5. `montecarlo.test.ts`: 0 valid runs → `MonteCarloError` with failure summary.
6. `montecarlo.test.ts`: same seed, deterministic model → identical results.
7. `optimizer.test.ts`: over-budget candidates rejected.
8. `optimizer.test.ts`: exhaustive match on 4-intervention case.
9. `graph.test.ts`: derived edges match hand-annotated expected set.

## What This Specification Does Not Authorize

- Implementing `src/app`, `src/components`, `src/workers` — Claude Code owns these.
- Adding dependencies not already in `package.json` without documenting in `docs/DECISIONS.md`.
- Connecting to external APIs, databases, or networks.
- Implementing P1 features (CLI, sensitivity, MCP) until all P0 gates pass.
- Claiming optimizer is globally optimal beyond the enumerated search space.

## Credit Tracking

After each K2 task completes:
1. Record credits used in `docs/KIRO_USAGE.md`.
2. Update `docs/BUILD_STATUS.md` acceptance gates.
3. Commit progress with a Conventional Commit message.

If credits run out before K2 completes, record this honestly in `docs/KIRO_USAGE.md`. Claude Code may finish remaining core work, but that must be noted in every subsequent report.
