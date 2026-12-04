# K2 Implementation Tasks

**Prerequisite:** K1 specification approved by project director.  
**Owner:** Kiro (K2 milestone)  
**Priority:** Execute Phase 1 tasks sequentially; all must pass before Phase 2.

## Phase 1: Deterministic Core (Critical Path)

### Task 1.1: Model Schema Validation
**File:** `src/core/schema.ts`  
**Dependencies:** None (uses Zod)  
**Acceptance:**
- Zod schema for `Model`, `Variable`, `Expression`, `Intervention`, `Objective`, `Constraint`.
- Export `validateModel(json: unknown): Model` that throws `ModelValidationError` on invalid input.
- Reject: missing required fields, duplicate IDs, invalid bounds, nonfinite `initialValue`, unknown variable references in interventions.
- Test: valid Pumpkin model passes; fixture with duplicate IDs rejected; fixture with negative horizon rejected.

### Task 1.2: Expression Parser and Validator
**File:** `src/core/expression.ts`  
**Dependencies:** schema.ts  
**Acceptance:**
- Parse Expression AST; validate operator arity, known operators only, no unknown variable references.
- Export `validateExpression(expr: Expression, variables: Set<string>): void` that throws if invalid.
- Export `extractDependencies(expr: Expression): { current: Set<string>, previous: Set<string> }`.
- Test: valid expression passes; unknown operator rejected; reference to undefined variable rejected; `@prev` correctly distinguished.

### Task 1.3: Topological Sort and Cycle Detection
**File:** `src/core/graph.ts`  
**Dependencies:** expression.ts  
**Acceptance:**
- Build current-step dependency graph (ignore `@prev` edges).
- Export `topologicalSort(variables: Variable[]): string[]` that returns evaluation order or throws `ModelValidationError` on cycle.
- Export `deriveDependencyGraph(variables: Variable[]): { nodes: ..., edges: ... }` with typed edges (current vs previous).
- Test: DAG model → valid order; cyclic model → throws; previous-step feedback model → valid order.

### Task 1.4: Safe Expression Evaluator
**File:** `src/core/evaluator.ts`  
**Dependencies:** expression.ts  
**Acceptance:**
- Export `evaluate(expr: Expression, context: Record<string, number>): number`.
- Handle all operators: `+`, `-`, `*`, `/`, `min`, `max`, `clamp`, conditional.
- Throw `EvaluationError` on: divide-by-zero, nonfinite result, missing variable in context.
- Test: `2 + 3` → `5`; `10 / 0` → throws; `min(5, 3)` → `3`; `clamp(15, 0, 10)` → `10`.

### Task 1.5: Deterministic Simulation Loop
**File:** `src/core/simulation.ts`  
**Dependencies:** schema.ts, evaluator.ts, graph.ts  
**Acceptance:**
- Export `simulate(model: Model, interventions?: string[], seed?: number): SimulationResult`.
- Implement t=0 initialization, t=1..horizon update with intervention application.
- Apply interventions during their active window (`startTime`, `duration`).
- Store time-indexed output for all variables.
- Test: Pumpkin model baseline → backlog sequence [4, 8, 12]; with capacity=10 → [0, 0, 0].

### Task 1.6: Backlog Fixture Test (Gate G2)
**File:** `tests/core/simulation.test.ts`  
**Dependencies:** Task 1.5  
**Acceptance:**
- Hardcode the demand=10, cap=6 model; horizon=3.
- Assert: `backlog` values at end of steps 1, 2, 3 are [4, 8, 12].
- Hardcode demand=10, cap=10 model; horizon=3.
- Assert: `backlog` values are [0, 0, 0].
- Both tests must pass with exact integer equality.

### Task 1.7: Dependency Graph Derivation Test (Gate G6)
**File:** `tests/core/graph.test.ts`  
**Dependencies:** Task 1.3  
**Acceptance:**
- Hand-annotate expected edges for Pumpkin model.
- Assert: derived graph matches annotation (zero false positives/negatives).
- Distinguish current vs previous-step edges in output.

## Phase 2: Stochastic and Optimization (If Credits Permit)

### Task 2.1: Seedable PRNG
**File:** `src/core/rng.ts`  
**Dependencies:** None  
**Acceptance:**
- Implement Mulberry32 PRNG per SCIENTIFIC_FOUNDATION section 4.1.
- Export `createRng(seed: number): () => number`.
- Test: seed=1 → first 5 values match known-answer vector documented in test.

### Task 2.2: Distribution Sampling
**File:** `src/core/distributions.ts`  
**Dependencies:** rng.ts  
**Acceptance:**
- Export `sampleFixed`, `sampleUniform`, `sampleTriangular`.
- Each function takes RNG and distribution parameters; returns sampled value.
- Test: `sampleUniform(0, 10, rng)` returns value in [0, 10]; 1000 samples have mean ≈ 5 ± 0.5.

### Task 2.3: Monte Carlo Runner
**File:** `src/core/montecarlo.ts`  
**Dependencies:** simulation.ts, rng.ts, distributions.ts  
**Acceptance:**
- Export `monteCarlo(model: Model, config: { runs: number, seed: number, metric: string, threshold?: { value: number, operator: string } }): MonteCarloResult`.
- Sample stochastic parameters per run; execute simulation; collect objective metrics.
- Compute quantiles (p05, p50, p95) only if `runsSucceeded >= 2`.
- If `runsSucceeded == 0`, throw `MonteCarloError` with failure summary.
- Test: deterministic model, same seed, 10 runs → identical objective values (zero std dev).

### Task 2.4: Statistical Sanity Tests
**File:** `tests/core/montecarlo.test.ts`  
**Dependencies:** Task 2.3  
**Acceptance:**
- Test: stochastic demand ~ Uniform(8, 12), seed=100, 1000 runs → p05 < p50 < p95.
- Test: model always produces NaN → `MonteCarloError` with explicit message.
- Test: same seed, deterministic model → all runs identical.

### Task 2.5: Intervention Enumerator
**File:** `src/core/optimizer.ts`  
**Dependencies:** simulation.ts  
**Acceptance:**
- Export `enumerateInterventions(interventions: Intervention[], budget: number): string[][]` that returns feasible subsets.
- Respect budget; cap at 10,000 subsets.
- Test: 3 interventions, budget=12 → valid subsets only; over-budget subsets excluded.

### Task 2.6: Constrained Optimizer
**File:** `src/core/optimizer.ts`  
**Dependencies:** Task 2.5, simulation.ts  
**Acceptance:**
- Export `optimize(model: Model, objective: Objective, constraints: Constraint[], seed: number): OptimizationResult`.
- Enumerate candidates; simulate each with same seed; select best objective.
- Break ties deterministically (lexicographic by intervention IDs).
- Test: 4 interventions, exhaustive case → matches brute-force result.

### Task 2.7: Optimizer Tests (Gate G5)
**File:** `tests/core/optimizer.test.ts`  
**Dependencies:** Task 2.6  
**Acceptance:**
- Test: budget enforcement (over-budget rejected).
- Test: exhaustive match on 4-intervention case.
- Test: tie-breaking (two interventions same objective → deterministic selection).

## Phase 3: Defensive Hardening

### Task 3.1: Nonfinite Detection
**Files:** evaluator.ts, simulation.ts, montecarlo.ts  
**Acceptance:**
- Every evaluation result checked with `isFinite(value)`.
- Throw or return error on NaN, Infinity.
- Test: expression `1 / 0` → throws `EvaluationError`; not silently NaN.

### Task 3.2: Large Model Rejection
**File:** schema.ts  
**Acceptance:**
- Reject models with >1000 variables or >10,000 horizon.
- Fail fast (<1s).
- Test: 1001-variable model → `ModelValidationError`.

### Task 3.3: Structured Error Types
**File:** `src/core/errors.ts`  
**Acceptance:**
- Export `ModelValidationError`, `EvaluationError`, `MonteCarloError` classes.
- Each includes context (variable ID, step number, reason).
- Test: error messages include variable ID and step in readable format.

## Success Criteria for K2 Milestone

- [ ] All Phase 1 tasks complete; deterministic simulation works.
- [ ] Backlog fixture test (G2) passes.
- [ ] Dependency graph test (G6) passes.
- [ ] `npm run typecheck` passes (zero errors).
- [ ] `npm run lint` passes (zero warnings).
- [ ] `npm test` passes (all core tests green).
- [ ] Phase 2 tasks (Monte Carlo, optimizer) complete if credits permit.
- [ ] If Phase 2 incomplete, document remaining work in BUILD_STATUS.md.
- [ ] All files committed; `docs/KIRO_USAGE.md` updated with actual credit consumption.
- [ ] Handover checkpoint pushed to GitHub.

## Estimated Credit Budget

- **Phase 1:** 15–20 credits (critical path; deterministic only).
- **Phase 2:** 10–15 credits (stochastic and optimization).
- **Phase 3:** 3–5 credits (hardening).
- **Total:** 28–40 credits for complete K2 implementation.

**Contingency:** If credits run low, prioritize Phase 1 completion. Claude Code can finish Phase 2 if necessary, documented in KIRO_USAGE.md.
