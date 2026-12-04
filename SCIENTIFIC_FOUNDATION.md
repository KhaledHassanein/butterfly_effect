# Butterfly Effect — Scientific Foundation

**Status:** Binding contract. Overrides conflicting specialist documents.  
**Last updated:** 4 Dec 2026 (K1 milestone)  
**Purpose:** Establish the mathematical and scientific constraints that the computational core must satisfy.

## 1. Computational Model Class

Butterfly Effect implements a **discrete-time equation-based model** (sometimes called system dynamics or compartmental model). It is:

- **Deterministic** given fixed parameters: same model + same seed + same interventions = identical output.
- **Domain-agnostic:** the engine evaluates arbitrary typed expressions; it is not specialized for queues, healthcare, or any other field.
- **Non-continuous:** time advances in discrete, uniform steps. Dynamics between steps are not modeled.
- **Interpretive, not causal:** expression dependencies show which variables feed which computations, not causal attribution.

This is a scenario explorer, not a validated real-world predictor. All outputs are conditional on modeled assumptions.

## 2. Temporal Semantics — Formal Definition

Let `V` = set of all variable IDs, `t` = time step index from 0 to `horizon`.

### Variable Types
- **Parameter** `p ∈ V_param`: a constant (or intervention-overridden) value. Evaluated before derived variables. May have a distribution for Monte Carlo sampling.
- **State** `s ∈ V_state`: carries value across time steps. Requires `initialValue` for `t=0`. Updated using expressions that may reference `s@prev` (previous step value).
- **Derived** `d ∈ V_derived`: computed entirely from current-step values via expression. No `@prev` self-reference.

### Update Rule at Each Step t > 0
1. **Intervention application:** For each active intervention `i`, override the target variable's value.
2. **Topological evaluation:** For all derived and state variables, evaluate in topologically sorted order based on current-step expression dependencies.
   - **Constraint:** The current-step dependency graph (ignoring `@prev` edges) must be a DAG (directed acyclic graph). Cycles are forbidden and cause model rejection.
3. **State update:** State variable `s` takes its new value from evaluating `s.expression` at step `t`.
4. **Previous-step access:** `s@prev` in any expression resolves to the state of `s` at step `t-1`.

### t=0 Initialization
- State variables take their `initialValue`.
- Parameters take their `initialValue` (or sampled value for stochastic parameters).
- Derived variables evaluate from parameters and initial state values (no `@prev` available; initial `@prev` is treated as `initialValue` for state variables).

### Intervention Timing
- An intervention is active during steps `[startTime, startTime + duration - 1]`.
- Default: active for all steps `[0, horizon]`.
- Interventions override the target parameter value before derived evaluation.

## 3. Expression DSL — Formal Specification

### 3.1 Syntax (Structural AST)
Expressions are structured JSON objects (not strings). The grammar:

```
Expr :=
  | { type: "literal", value: number }
  | { type: "variable", id: string, previous?: boolean }
  | { type: "binary", op: "+" | "-" | "*" | "/", left: Expr, right: Expr }
  | { type: "function", name: "min" | "max" | "clamp", args: Expr[] }
  | { type: "conditional", condition: Expr, then: Expr, else: Expr }

// condition in conditional must be a comparison:
Comparison := { type: "comparison", op: "<" | ">" | "<=" | ">=" | "==" | "!=", left: Expr, right: Expr }
```

### 3.2 Evaluation Semantics
- `literal(v)` → `v` (must be finite; reject infinite/NaN literals)
- `variable(id)` → current-step value of `id`
- `variable(id, previous=true)` → previous-step value of `id`
- `binary("+", a, b)` → `a + b`; reject if result is not finite
- `binary("-", a, b)` → `a - b`; reject if result is not finite
- `binary("*", a, b)` → `a * b`; reject if result is not finite
- `binary("/", a, b)` → `a / b`; reject if `b == 0` or result is not finite
- `min(a, b)` → `Math.min(a, b)`
- `max(a, b)` → `Math.max(a, b)`
- `clamp(x, lo, hi)` → `Math.min(Math.max(x, lo), hi)` (requires `lo <= hi`)
- `conditional(c, t, e)` → `c ? t : e` (both branches evaluated; short-circuit is optional)

### 3.3 Type Safety
All values are `number` (IEEE 754 double). The DSL has no string, boolean, or array types.
Comparison expressions produce a `1` (true) or `0` (false) for use in conditional guards.

### 3.4 Forbidden Constructs
- JavaScript `eval`, `Function`, `new Function`, dynamic code execution.
- External variable references (file, network, global scope).
- Side effects (mutation, I/O, logging) inside expressions.
- Recursive expressions (an expression may not reference a variable whose expression references it back without `@prev`).

## 4. Random Number Generation

### 4.1 Algorithm
The engine uses **Mulberry32** (or equivalent reproducible PRNG) for all stochastic sampling.

Mulberry32 generates a 32-bit unsigned integer sequence from a 32-bit seed. The state is a single 32-bit integer advanced by a fixed recurrence (not dependent on platform, locale, or time).

**Reference implementation:**
```ts
function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s |= 0; s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
```

This function returns a uniform float in `[0, 1)`. The seed must be an integer in `[0, 2^32 - 1]`.

### 4.2 Sampling from Distributions

**Fixed:** `sample() = value` (no RNG call; deterministic).

**Uniform(min, max):** `sample() = min + rng() * (max - min)`

**Triangular(min, mode, max):**
```
F_c = (mode - min) / (max - min)   // critical probability
u = rng()
if u < F_c:
    sample = min + sqrt(u * (max - min) * (mode - min))
else:
    sample = max - sqrt((1 - u) * (max - min) * (max - mode))
```

**Known-answer vector for validation:**
Given seed=1, the first 5 Mulberry32 values must match a fixed sequence documented in `tests/core/rng.test.ts`. This sequence is the reference for regression testing. Any change to the RNG algorithm is a breaking change requiring new known-answer vectors.

### 4.3 Multi-Run Seeding
For N Monte Carlo runs with base seed `S`:
- Run `i` uses seed `(S + i) mod 2^32`.
- This ensures different samples per run while keeping the entire study reproducible from `S` alone.

Stochastic parameters are sampled once per run at the start of that run, before the simulation loop.

## 5. Queue/Backlog Model Semantics

The backlog model used in the Pumpkin & Co. example follows these formal update rules:

```
load(t) = backlog(t-1) + demand(t)
served(t) = min(load(t), totalCapacity(t))
backlog(t) = max(0, load(t) - totalCapacity(t))
cumulativeUnserved(t) = cumulativeUnserved(t-1) + backlog(t)
```

**Important definitions:**
- `backlog(t)` = pending requests at end of step `t` (not served in this step).
- `served(t)` = requests successfully handled in step `t`.
- `cumulativeUnserved` = running sum of end-of-step backlog (request-steps, not unique transactions).

The term "unserved demand" in objectives refers to this backlog accumulation. It is **not** a count of unique lost transactions. This is documented in model descriptions and UI.

**Reference fixture (must pass as acceptance test G2):**
- demand=10/step, capacity=6/step, initial backlog=0, horizon=3
- Step 1: load=0+10=10, served=min(10,6)=6, backlog=max(0,10-6)=4
- Step 2: load=4+10=14, served=min(14,6)=6, backlog=max(0,14-6)=8
- Step 3: load=8+10=18, served=min(18,6)=6, backlog=max(0,18-6)=12
- **Expected backlog sequence: [4, 8, 12]** ✓

- demand=10/step, capacity=10/step, initial backlog=0, horizon=3
- Step 1: load=0+10=10, served=min(10,10)=10, backlog=max(0,10-10)=0
- Step 2: load=0+10=10, served=min(10,10)=10, backlog=max(0,10-10)=0
- Step 3: load=0+10=10, served=min(10,10)=10, backlog=max(0,10-10)=0
- **Expected backlog sequence: [0, 0, 0]** ✓

## 6. Optimization Formalism

The optimizer solves a **bounded enumeration problem:**

```
Given:
  I = { i₁, i₂, ..., iₙ } — available interventions
  B — budget constraint
  f(S) — objective function (simulated metric for intervention set S)

Find:
  S* ⊆ I such that:
    cost(S*) ≤ B
    f(S*) is minimized (or maximized per objective.direction)
    |power(I)| ≤ 10,000 (enumeration cap)
```

**Properties:**
- When `|I|` is small (≤13), enumerate all 2^|I| non-empty subsets.
- When `|I| > 13` (would exceed 10k subsets), apply greedy pruning or report cap reached.
- Identical seed for all candidates (not same seed per run; seed is fixed per optimization study).
- Tie-breaking: compare intervention ID strings lexicographically; lowest comes first.

**Limitations (required disclosures):**
- Not guaranteed globally optimal beyond the enumerated set.
- Interactions between interventions are captured through simulation, not analytical bounds.
- Combinatorial explosion limits applicability to small intervention spaces.

## 7. What This Engine Does Not Model

The following are explicitly out of scope and must not be claimed in any output:
- Continuous-time dynamics (ODEs, PDEs).
- Stochastic processes with memory/autocorrelation.
- Agent-based behavior or emergent properties.
- Causal inference or counterfactual reasoning.
- Real-time system telemetry or live data feeds.
- Financial modeling with regulatory compliance.
- Epidemiological transmission dynamics.

## 8. Numerical Stability Requirements

- All results must satisfy `isFinite(value)` before being stored.
- All inputs must satisfy `isFinite(value)` before being accepted (except during validation).
- Division: denominator must be checked for zero before evaluation.
- Monetary values: costs and budgets are stored as integer cents (multiply by 100 when input as dollars, compare as integers). Document the unit explicitly.
- Quantile computation: requires at least 2 valid runs. With 1 valid run, return only p50 (the single value); document this in the result.
- Empty sets: `min([])` is undefined — such expressions must be rejected at model validation.

## 9. Versioning and Fingerprinting

A model's fingerprint is a stable string derived from the canonicalized model JSON (sorted keys, no whitespace). It is used for:
- Labeling simulation outputs for traceability.
- Detecting model changes in version comparison.

The fingerprint is **not** a cryptographic hash for security purposes. It is a reproducibility label.
Any deterministic hash function (e.g., FNV-1a over the canonical string) is acceptable.

## 10. Compliance with BUILD_HANDOFF.md

This document operationalizes BUILD_HANDOFF sections 1–3 into verifiable mathematical constraints.
In any conflict between:
- BUILD_HANDOFF (product requirements, scope, timing)
- SCIENTIFIC_FOUNDATION (mathematical definitions, test fixtures, numerical contracts)
- Specialist documentation (expression parser design, optimizer algorithm choices)

**Resolution order:** SCIENTIFIC_FOUNDATION overrides specialists; BUILD_HANDOFF overrides SCIENTIFIC_FOUNDATION on product scope (what to build); SCIENTIFIC_FOUNDATION overrides BUILD_HANDOFF on how to compute results.

The backlog fixture in section 5 of this document is the definitive arithmetic reference for acceptance test G2.
