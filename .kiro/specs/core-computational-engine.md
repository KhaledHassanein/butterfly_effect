# Butterfly Effect — Core Computational Engine Specification (K1)

**Version:** 1.0  
**Status:** Requirements-First Specification  
**Owner:** Kiro  
**Created:** 4 Dec 2026  
**Scientific Contract:** This specification defines the computational core for model-based decision engineering. All implementation must preserve determinism, explicit temporal semantics, and the separation between domain-agnostic engine and domain-specific models.

## 1. Executive Summary

The Butterfly Effect computational core transforms validated system models into executable simulations that compute cascading outcomes over discrete time steps. The engine is **domain-agnostic**—it evaluates arbitrary typed models without hardcoded ecommerce or healthcare formulas. Models define their own variables, equations, interventions, and objectives through a structured JSON schema and safe expression DSL.

**Primary scenario:** Pumpkin & Co. ecommerce flash sale (synthetic service capacity, demand spikes, queue dynamics).  
**Architecture principle:** One analytical core, zero duplicated formulas in UI, computed results only.

## 2. Core Responsibilities

### 2.1 Model Schema and Validation
- **Input:** JSON model conforming to defined schema (see section 4).
- **Output:** Validated, typed model structure or detailed rejection.
- **Rejection criteria:**
  - Duplicate or missing variable/intervention IDs
  - Malformed expressions or unknown variable references
  - Invalid bounds (min > max, nonfinite values)
  - Excessive model size (>1000 variables, >10000 time steps)
  - Instantaneous cyclic dependencies
  - Invalid intervention assignments (nonexistent variables, negative costs)

### 2.2 Expression DSL and Evaluation
- **Purpose:** Safe, structured arithmetic expressions without code execution.
- **Allowed constructs:**
  - Literals (numbers)
  - Current-step variable references: `{variableId}`
  - Previous-step state references: `{variableId}@prev`
  - Operators: `+`, `-`, `*`, `/`, `min(a,b)`, `max(a,b)`, `clamp(x,min,max)`
  - Optional: `if(condition, thenValue, elseValue)` with comparison operators (`<`, `>`, `<=`, `>=`, `==`, `!=`)
- **Forbidden:** JavaScript eval, Function constructor, arbitrary code execution, external references.
- **Safety:**
  - Reject divide-by-zero at evaluation time
  - Reject nonfinite intermediate or final results
  - Validate operator arity and type correctness
  - Whitelist all operators; unknown operators cause rejection

### 2.3 Temporal Semantics
- **Explicit time steps:** Model specifies `timeStep` unit (e.g., "minute", "hour") and `horizon` (number of steps).
- **t=0 initialization:** State variables receive their `initialValue`; derived variables evaluate from parameters and initial states.
- **t=1..horizon update:**
  1. Apply active interventions (override parameter or state values).
  2. Evaluate current-step derived variables in topologically sorted order.
  3. Update state variables using their expressions (may reference previous-step states via `@prev`).
  4. Store time-indexed output for all variables.
- **Previous-step feedback:** Allowed only via explicit `@prev` syntax. No implicit or instantaneous cycles.
- **Determinism:** Identical model + interventions + seed → identical output sequence.

### 2.4 Baseline vs Intervention Comparison
- **Baseline:** Simulation with no interventions active.
- **Intervention scenario:** Simulation with specified interventions applied during their active windows.
- **Consistency:** Both simulations use identical random seed for exogenous variables (if stochastic parameters exist).
- **Output:** Time-indexed difference arrays for each metric, clearly labeled.

### 2.5 Dependency Graph Derivation
- **Source:** AST of all variable expressions.
- **Nodes:** All variables (parameters, states, derived).
- **Edges:** 
  - Current-step edge: `A -> B` if B's expression references `{A}`.
  - Previous-step edge: `A -> B` if B's expression references `{A}@prev`.
  - Distinguish edge types visually (e.g., solid vs dashed).
- **Validation:** Topological sort must succeed for current-step subgraph (no cycles). Previous-step edges allowed.
- **No hardcoded edges:** All edges derived from actual model expressions.

### 2.6 Seeded Random Stream (Monte Carlo)
- **Purpose:** Explore uncertainty in stochastic parameters.
- **Algorithm:** Seedable PRNG (e.g., xorshift128+, Mulberry32) for reproducibility.
- **Distributions:**
  - `fixed`: constant value.
  - `uniform(min, max)`: uniform continuous distribution.
  - `triangular(min, mode, max)`: triangular continuous distribution.
- **Sampling:** Generate independent samples per run per stochastic parameter.
- **Statistical reporting:**
  - Number of runs attempted, succeeded, failed, excluded.
  - Empirical quantiles (p05, p50, p95) of objective metric.
  - Probability of breaching user-defined threshold (e.g., backlog > 100).
  - **Zero-valid-runs contract:** If no runs succeed, return explicit failure with error summary, NOT misleading statistics.
- **Known-answer validation:** Deterministic model with fixed seed produces identical results across runs.

### 2.7 Constrained Optimization
- **Goal:** Enumerate feasible intervention combinations; identify best objective within budget.
- **Search space:** 
  - Single interventions and valid combinations (respecting mutual exclusions if modeled).
  - Cap enumeration at 10,000 candidates (fail-safe).
- **Feasibility constraints:**
  - Total cost ≤ budget.
  - Intervention-specific variable bounds respected.
  - No nonfinite results.
- **Objective:** Minimize or maximize a specified metric (e.g., cumulative unserved demand, total cost).
- **Deterministic ties:** When multiple candidates yield identical objective values, select by stable lexicographic ordering (e.g., by intervention ID).
- **Output:**
  - Selected intervention set.
  - Objective value.
  - Rejected candidates (with reasons: over-budget, infeasible, worse objective).
  - Tradeoff frontier (Pareto-optimal points) if multiple objectives considered (optional for P0).
- **Limitations:** Enumerative only; not guaranteed globally optimal beyond enumerated set.

## 3. Acceptance Tests and Correctness Properties

### 3.1 Deterministic Backlog Fixture (Gate G2)
**Model:** Service with incoming demand, fixed capacity, backlog accumulation.
- Demand: 10 requests/tick.
- Capacity: 6 requests/tick.
- Initial backlog: 0.
- Horizon: 3 ticks.
- **Expected end-of-tick backlogs:** 4, 8, 12.
- **With capacity=10:** 0, 0, 0 (demand fully served).

**Validation:** Exact integer match required. No approximation.

### 3.2 Known-Answer Validation for RNG (Gate G4)
**Test case:** Deterministic model (no stochastic parameters), seed=42, 10 Monte Carlo runs.
- **Expected:** All runs produce identical objective value.
- **Validation:** Standard deviation of objectives == 0.

**Test case:** Stochastic demand ~ Uniform(8, 12), seed=100, 1000 runs.
- **Expected:** p05 < p50 < p95 (monotonic quantiles).
- **Validation:** Assert quantile ordering; check empirical mean ≈ 10 ± sampling error.

### 3.3 Topological Ordering and Cycle Detection
**Test case:** Model with valid DAG (A → B → C).
- **Expected:** Evaluation order respects dependencies.

**Test case:** Model with instantaneous cycle (A → B → A without `@prev`).
- **Expected:** Reject at validation with clear error message.

**Test case:** Model with valid previous-step feedback (A → B, B@prev → A).
- **Expected:** Accept and simulate correctly.

### 3.4 Zero-Valid-Runs Monte Carlo (Scientific Requirement #1)
**Test case:** Model that always produces nonfinite results (e.g., divide-by-zero).
- **Expected:** Report "Monte Carlo failed: 0 valid runs out of 100 attempted. Reasons: [100 runs: division by zero in variable X]."
- **Validation:** No misleading quantiles or probabilities. Explicit failure.

### 3.5 Optimizer Budget Enforcement (Gate G5)
**Test case:** 3 interventions with costs [5, 10, 15], budget=12.
- **Expected:** Select intervention(s) with total cost ≤ 12; reject over-budget candidates.
- **Validation:** Enumerate all 7 non-empty subsets; verify only feasible ones evaluated.

**Test case:** Exhaustive reference on small model (4 binary interventions = 15 candidates).
- **Expected:** Optimal candidate matches brute-force result.

**Test case:** Tie-breaking (two interventions yield identical objective).
- **Expected:** Deterministic selection (lexicographic by ID).

### 3.6 Graph Edge Derivation (Gate G6)
**Test case:** Variable `served = min({demand}, {capacity})`.
- **Expected:** Edges `demand -> served`, `capacity -> served`.

**Test case:** Variable `nextBacklog = {currentBacklog}@prev + {demand} - {served}`.
- **Expected:** Current edges `demand -> nextBacklog`, `served -> nextBacklog`; previous-step edge `currentBacklog@prev -> nextBacklog`.

**Validation:** Compare derived graph against hand-annotated expected edges. Zero false positives/negatives.

## 4. Model Schema (TypeScript)

```typescript
interface Model {
  schemaVersion: string;         // "1.0"
  id: string;                    // Unique model identifier
  name: string;                  // Human-readable name
  description?: string;          // Optional explanation
  timeStep: string;              // "second" | "minute" | "hour" | "day" | custom unit
  horizon: number;               // Number of time steps (1..10000)
  variables: Variable[];
  interventions?: Intervention[];
  objectives: Objective[];
  constraints?: Constraint[];
}

interface Variable {
  id: string;                    // Unique stable identifier
  label: string;                 // Display name
  unit?: string;                 // "requests", "USD", "%", etc.
  source: string;                // "assumption" | "derived" | "external"
  type: "parameter" | "state" | "derived";
  initialValue?: number;         // Required for state variables at t=0
  bounds?: { min: number; max: number };
  expression?: Expression;       // Required for derived/state updates
  distribution?: Distribution;   // Optional stochastic parameter
}

type Expression = 
  | { type: "literal"; value: number }
  | { type: "variable"; id: string; previous?: boolean } // previous=true means @prev
  | { type: "binary"; op: "+" | "-" | "*" | "/"; left: Expression; right: Expression }
  | { type: "function"; name: "min" | "max" | "clamp"; args: Expression[] }
  | { type: "conditional"; condition: Expression; then: Expression; else: Expression };

type Distribution =
  | { type: "fixed"; value: number }
  | { type: "uniform"; min: number; max: number }
  | { type: "triangular"; min: number; mode: number; max: number };

interface Intervention {
  id: string;
  label: string;
  description?: string;
  target: string;                // Variable ID to override
  value: number;                 // Override value
  cost: number;                  // Nonnegative cost (integer cents or documented unit)
  duration?: number;             // Optional: active for N steps (default: entire horizon)
  startTime?: number;            // Optional: activation time (default: t=0)
}

interface Objective {
  id: string;
  label: string;
  metric: string;                // Variable ID to optimize
  direction: "minimize" | "maximize";
  aggregation: "final" | "cumulative" | "mean" | "max";
}

interface Constraint {
  type: "budget" | "threshold";
  value: number;
  variable?: string;             // For threshold constraints
  operator?: "<" | ">" | "<=" | ">=";
}
```

## 5. Execution Outputs

### 5.1 Simulation Result
```typescript
interface SimulationResult {
  modelId: string;
  modelVersion?: string;         // Optional hash/fingerprint
  scenarioLabel: string;         // "baseline" | intervention description
  seed?: number;                 // For stochastic runs
  timeSteps: number;
  variables: Record<string, number[]>; // variableId -> time-indexed values
  diagnostics: {
    warnings: string[];
    errors: string[];
  };
  metadata: {
    evaluationTimeMs: number;
    interventionsApplied: string[];
  };
}
```

### 5.2 Monte Carlo Result
```typescript
interface MonteCarloResult {
  runsAttempted: number;
  runsSucceeded: number;
  runsFailed: number;
  runsExcluded: number;
  failureReasons: Record<string, number>; // reason -> count
  quantiles?: {
    p05: number;
    p50: number;
    p95: number;
  };
  thresholdProbability?: {
    metric: string;
    threshold: number;
    operator: ">" | "<";
    probability: number;         // Fraction of valid runs breaching threshold
  };
  disclaimer: string;            // "Conditional on modeled assumptions, not calibrated real-world probabilities."
}
```

### 5.3 Optimization Result
```typescript
interface OptimizationResult {
  selected: {
    interventions: string[];     // IDs
    totalCost: number;
    objectiveValue: number;
  };
  rejected: Array<{
    interventions: string[];
    reason: "over-budget" | "infeasible" | "suboptimal";
    cost?: number;
    objectiveValue?: number;
  }>;
  candidatesEvaluated: number;
  candidatesEnumerated: number;
  limitReached: boolean;         // True if hit 10k cap
  pareto?: Array<{               // Optional tradeoff frontier
    interventions: string[];
    cost: number;
    objectiveValue: number;
  }>;
}
```

## 6. Example Model: Pumpkin & Co. Flash Sale

**Scenario:** Ecommerce site experiences demand spike during flash sale. Service capacity is limited; excess demand creates backlog. Interventions scale infrastructure at a cost.

```json
{
  "schemaVersion": "1.0",
  "id": "pumpkin-flash-sale-v1",
  "name": "Pumpkin & Co. Flash Sale Capacity Planning",
  "description": "Synthetic ecommerce service capacity and queue dynamics during a promotional event.",
  "timeStep": "minute",
  "horizon": 10,
  "variables": [
    {
      "id": "demand",
      "label": "Incoming Requests",
      "unit": "requests/min",
      "source": "assumption",
      "type": "parameter",
      "initialValue": 100,
      "distribution": { "type": "triangular", "min": 80, "mode": 100, "max": 150 }
    },
    {
      "id": "baseCapacity",
      "label": "Baseline Service Capacity",
      "unit": "requests/min",
      "source": "assumption",
      "type": "parameter",
      "initialValue": 60
    },
    {
      "id": "additionalCapacity",
      "label": "Intervention-Added Capacity",
      "unit": "requests/min",
      "source": "derived",
      "type": "derived",
      "initialValue": 0,
      "expression": { "type": "literal", "value": 0 }
    },
    {
      "id": "totalCapacity",
      "label": "Total Effective Capacity",
      "unit": "requests/min",
      "source": "derived",
      "type": "derived",
      "expression": {
        "type": "binary",
        "op": "+",
        "left": { "type": "variable", "id": "baseCapacity" },
        "right": { "type": "variable", "id": "additionalCapacity" }
      }
    },
    {
      "id": "backlog",
      "label": "Pending Requests (Queue)",
      "unit": "requests",
      "source": "derived",
      "type": "state",
      "initialValue": 0,
      "expression": {
        "type": "function",
        "name": "max",
        "args": [
          { "type": "literal", "value": 0 },
          {
            "type": "binary",
            "op": "-",
            "left": {
              "type": "binary",
              "op": "+",
              "left": { "type": "variable", "id": "backlog", "previous": true },
              "right": { "type": "variable", "id": "demand" }
            },
            "right": { "type": "variable", "id": "totalCapacity" }
          }
        ]
      }
    },
    {
      "id": "served",
      "label": "Successfully Served Requests",
      "unit": "requests",
      "source": "derived",
      "type": "derived",
      "expression": {
        "type": "function",
        "name": "min",
        "args": [
          {
            "type": "binary",
            "op": "+",
            "left": { "type": "variable", "id": "backlog", "previous": true },
            "right": { "type": "variable", "id": "demand" }
          },
          { "type": "variable", "id": "totalCapacity" }
        ]
      }
    },
    {
      "id": "cumulativeUnserved",
      "label": "Cumulative Unserved Demand",
      "unit": "requests",
      "source": "derived",
      "type": "state",
      "initialValue": 0,
      "expression": {
        "type": "binary",
        "op": "+",
        "left": { "type": "variable", "id": "cumulativeUnserved", "previous": true },
        "right": { "type": "variable", "id": "backlog" }
      }
    }
  ],
  "interventions": [
    {
      "id": "scale-to-100",
      "label": "Scale to 100 req/min",
      "description": "Add 40 req/min capacity for entire horizon",
      "target": "additionalCapacity",
      "value": 40,
      "cost": 500
    },
    {
      "id": "scale-to-150",
      "label": "Scale to 150 req/min",
      "description": "Add 90 req/min capacity for entire horizon",
      "target": "additionalCapacity",
      "value": 90,
      "cost": 1200
    },
    {
      "id": "cache-boost",
      "label": "Enable Aggressive Caching",
      "description": "Reduce effective demand by 20%",
      "target": "demand",
      "value": 80,
      "cost": 300
    }
  ],
  "objectives": [
    {
      "id": "minimize-unserved",
      "label": "Minimize Total Unserved Demand",
      "metric": "cumulativeUnserved",
      "direction": "minimize",
      "aggregation": "final"
    }
  ],
  "constraints": [
    {
      "type": "budget",
      "value": 1000
    }
  ]
}
```

## 7. Implementation Priority and Task Breakdown

### Phase 1: Deterministic Core (Critical Path)
1. **Model schema validation (Zod)** — reject malformed JSON, duplicate IDs, invalid bounds.
2. **Expression AST parser and type checker** — validate expression structure, operator arity.
3. **Topological sort and cycle detection** — distinguish current vs previous-step edges.
4. **Safe expression evaluator** — handle literals, references, operators, previous-step lookups.
5. **Deterministic simulation loop** — t=0 initialization, t=1..horizon update with intervention application.
6. **Backlog fixture test (G2)** — verify 4/8/12 and 0/0/0 cases.
7. **Dependency graph derivation (G6)** — AST traversal to generate nodes and typed edges.

### Phase 2: Stochastic and Optimization (If Credits Permit)
8. **Seedable PRNG** — implement or vendor a reproducible RNG (e.g., Mulberry32).
9. **Distribution sampling** — fixed, uniform, triangular.
10. **Monte Carlo runner** — N runs, track success/failure/exclusion, compute quantiles.
11. **Statistical sanity tests** — deterministic model with same seed, quantile ordering.
12. **Zero-valid-runs failure reporting** — explicit error when all runs fail.
13. **Intervention enumerator** — generate feasible candidate sets, cap at 10k.
14. **Constrained optimizer** — evaluate candidates, enforce budget, deterministic tie-breaking.
15. **Optimizer tests (G5)** — budget enforcement, exhaustive reference, tie-breaking.

### Phase 3: Defensive Hardening (Before K2 Completion)
16. **Nonfinite detection** — reject NaN, Infinity in evaluator and simulation output.
17. **Large model rejection** — enforce variable/horizon limits.
18. **Error recovery and diagnostics** — structured error messages with variable/step context.

## 8. Open Scientific Questions and Unresolved Decisions

### Q1: Numerical Tolerance for Cost Comparisons
- **Issue:** Floating-point arithmetic may introduce rounding errors in cost sums.
- **Options:**
  - Use integer cents throughout (multiply all costs by 100).
  - Use epsilon-based comparison (e.g., `Math.abs(a - b) < 1e-9`).
- **Recommendation:** Integer cents for P0 (simpler, exact). Document clearly in schema.
- **Decision required by:** K2 implementation start.

### Q2: Intervention Mutual Exclusion
- **Issue:** Some interventions may be incompatible (e.g., "scale to 100" and "scale to 150" both target `additionalCapacity`).
- **Options:**
  - Allow arbitrary combinations (last-applied wins).
  - Add `mutuallyExclusive` groups to schema.
  - Reject models with conflicting interventions at validation.
- **Recommendation:** P0 allows arbitrary; warn if multiple interventions target same variable. P1 adds explicit mutual exclusion.
- **Decision required by:** Optimizer implementation.

### Q3: Monte Carlo Convergence and Sample Size
- **Issue:** How many runs ensure statistical validity?
- **Context:** 100 runs may yield noisy quantiles; 1000+ runs increase computation time.
- **Options:**
  - Fixed run count (user-specified, default 100).
  - Adaptive stopping (halt when quantile confidence interval narrows below threshold).
- **Recommendation:** P0 uses fixed count; adaptive stopping is P1.
- **Decision required by:** Monte Carlo implementation.

### Q4: Expression DSL Conditionals
- **Issue:** Conditional expressions increase complexity; not strictly required for P0.
- **Options:**
  - Include `if(condition, then, else)` in P0 (richer models).
  - Defer to P1 (reduce K2 scope).
- **Recommendation:** Include conditionals in P0 (enables realistic threshold logic like "if backlog > 50 then escalate"). Add tests for short-circuit evaluation and type safety.
- **Decision required by:** Expression parser implementation.

### Q5: Time-Varying Interventions
- **Issue:** `startTime` and `duration` add temporal complexity.
- **Options:**
  - P0 supports full temporal control.
  - P0 applies interventions for entire horizon; P1 adds temporal control.
- **Recommendation:** P0 supports `startTime` and `duration` (critical for realistic scenarios like "scale up only during peak hours"). Test edge cases (duration extends beyond horizon).
- **Decision required by:** Intervention application logic.

### Q6: Stochastic State Variables
- **Issue:** Current schema applies distributions to parameters only. What if a state variable needs stochastic updates (e.g., random failure events)?
- **Options:**
  - P0 restricts distributions to parameters.
  - Allow distributions in state expressions (complicates seeding).
- **Recommendation:** P0 parameters only; defer state-level stochasticity to P1.
- **Decision required by:** Schema finalization.

## 9. Non-Functional Requirements

### 9.1 Performance Budgets
- **Model validation:** <100ms for typical model (50 variables).
- **Deterministic simulation:** <500ms for 100-step, 50-variable model.
- **Monte Carlo (100 runs):** <5s for simple model; <30s for complex model.
- **Optimization (1000 candidates):** <10s.
- **Large model rejection:** Fail fast (within 1s) for oversized inputs.

### 9.2 Maintainability
- **Code structure:** Separate concerns: validation, parsing, evaluation, simulation, optimization.
- **Testing:** Minimum 80% line coverage for `src/core`; 100% coverage for evaluator and simulation loop.
- **Documentation:** Every public function has JSDoc with purpose, inputs, outputs, failure modes.

### 9.3 Determinism and Reproducibility
- **Same input + same seed → identical output** (bit-for-bit identical, not just numerically close).
- **Testable:** Generate 10 runs with same seed; assert equality of serialized output.

### 9.4 Error Reporting
- **Validation errors:** "Variable 'x' referenced in expression but not defined."
- **Runtime errors:** "Division by zero in variable 'capacity' at time step 5."
- **Monte Carlo failures:** "Run 42 failed: nonfinite result in variable 'served' at step 3."

## 10. Verification Checklist (Before K2 Completion)

- [ ] Zod schema matches TypeScript interfaces; rejects all invalid fixtures.
- [ ] Expression parser rejects unknown operators, invalid arity, malformed AST.
- [ ] Topological sort detects instantaneous cycles; allows previous-step feedback.
- [ ] Evaluator handles all operators; rejects divide-by-zero and nonfinite results.
- [ ] Deterministic simulation produces expected backlog sequence (4/8/12 and 0/0/0).
- [ ] Dependency graph matches hand-annotated expected edges; zero false positives.
- [ ] PRNG produces reproducible sequences; same seed → identical samples.
- [ ] Monte Carlo with deterministic model and same seed → identical runs.
- [ ] Monte Carlo with stochastic model → monotonic quantiles (p05 < p50 < p95).
- [ ] Monte Carlo with zero valid runs → explicit failure, no misleading stats.
- [ ] Optimizer respects budget; rejects over-budget candidates.
- [ ] Optimizer matches exhaustive reference on 4-intervention case.
- [ ] Optimizer breaks ties deterministically (lexicographic by ID).
- [ ] Nonfinite detection catches NaN and Infinity at every evaluation.
- [ ] Large model rejection enforces variable and horizon limits.
- [ ] All tests pass: `npm test` (Vitest).
- [ ] Type check passes: `npm run typecheck`.
- [ ] Lint passes: `npm run lint`.

## 11. Scientific Limitations and Disclaimers (For Documentation)

1. **This is a scenario explorer, not a validated predictor.** Outputs are conditional on modeled assumptions, not calibrated real-world probabilities.
2. **Monte Carlo quantiles reflect sampling uncertainty, not epistemic uncertainty.** Models omit unknown-unknowns.
3. **Optimization is enumerative over enumerated candidates only.** Not guaranteed globally optimal.
4. **Expressions are deterministic arithmetic, not causal models.** Correlation does not imply causation.
5. **Temporal semantics are discrete-step updates, not continuous dynamics.** Appropriate for queue/inventory systems; may not suit continuous processes.
6. **Synthetic data only.** No real patient, infrastructure, or financial data. No claim of production readiness.

## 12. Success Criteria for K1 Milestone

- [ ] This specification document created and committed to `.kiro/specs/`.
- [ ] Model schema (section 4) is implementable without ambiguity.
- [ ] Acceptance tests (section 3) provide executable correctness checks.
- [ ] Example model (section 6) demonstrates realistic workflow.
- [ ] Open questions (section 8) identified explicitly; no silent guessing.
- [ ] Implementation priority (section 7) guides K2 task creation.
- [ ] Verification checklist (section 10) covers all gates G2–G6.
- [ ] Scientific disclaimers (section 11) prevent overclaims.
- [ ] Specification reviewed and approved by project director before K2 starts.

---

**Next Steps:**
1. Project director reviews this specification.
2. Approve or request revisions.
3. Kiro creates K2 implementation tasks based on Phase 1 and Phase 2 priorities.
4. No implementation begins until K1 approval.

**Estimated K2 Credit Budget:** 20–30 credits for Phases 1–2; 5–10 credits for Phase 3 hardening.
