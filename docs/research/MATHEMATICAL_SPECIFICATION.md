# Butterfly Effect — Mathematical Specification of the Simulation Core

**Purpose.** This document is the implementation contract for the P0 analytical core (`src/core/`): what a model *means* mathematically, how the engine must evaluate it, which errors it must raise, and which properties tests must check. It formalises the baseline semantics in `BUILD_HANDOFF.md` §3, keeps them where they are sound, and changes them where noted (each change is marked **[CHANGE]**).

**Author role.** Applied mathematician / system-dynamics specialist — an AI-simulated role (Claude Opus 5.5), not a human credential.
**Date.** 2026-12-04. **Status.** Proposed for P0; owners of `src/core` decide.

**Verification statement.** Every number in every worked example below was recomputed by a throwaway plain-JavaScript script that iterates the equations directly (not an engine): `C:\Users\slash\AppData\Local\Temp\claude\e8c6fd95a9b79e02\752016fa-1b8a-4cf3-9cf8-eb44c3a3d61b\scratchpad\mathspec\verify.js`, run with Node on 2026-12-04, plus `topo.js` in the same folder for the two topological orders. All values in the tables match its output exactly.

**Scientific honesty.**
- A dependency graph records which quantities an *equation* reads. It is not evidence of real-world causation.
- All outputs are conditional on the modelled equations, parameter values and distributions. They are not calibrated predictions.
- "Butterfly effect" is a metaphor for cascading consequences. The DSL below (piecewise-linear operators, no exponentials) is not claimed to exhibit, and the product must not claim, mathematical chaos.

---

## 0. Summary of decisions

| # | Topic | Decision |
|---|---|---|
| 1 | Time | Discrete difference equations on ticks `t = 1..H`. `t = 0` holds only state initial values. `timeStep` is metadata; the engine never multiplies by `dt`. **[CHANGE: clarified]** |
| 2 | `prev()` | Allowed **only on state variables**. `prev(x)` at `t = 1` returns `initial(x)`. Lag is always exactly 1. |
| 3 | Delays | P0 uses **delay chains of state variables** (no `prev(x, k)`). `prev(x, k)` is reserved for P1 with a defined rule. |
| 4 | Ordering | Kahn's algorithm over current-tick `ref` edges with a min-priority queue keyed by variable id (UTF-16 code-unit order). |
| 5 | Cycles | A cycle of `ref` edges is rejected with `E_CYCLE` naming the cycle, rotated to start at its smallest id. |
| 6 | Bounds | Engine **never clamps**. Parameter values (base, sampled, intervention) outside bounds are **rejected**. Computed values (state/derived) outside declared bounds produce a **diagnostic** `W_BOUND_VIOLATION`; the run continues and is flagged. Non-negativity is the modeller's job via `max`/`min`/`clamp`. |
| 7 | Numerics | Division by exactly zero → `E_DIV_ZERO`. Any non-finite node result → `E_NON_FINITE`. `if` is lazy (untaken branch not evaluated). Comparisons are exact IEEE-754. Money that is compared (costs, budget) is integer cents. |
| 8 | Interventions | Override of a parameter's value for ticks `[start, start + duration − 1]`, applied before any dependent evaluation. Two interventions on the same parameter with **overlapping windows are rejected** (`E_INTERVENTION_CONFLICT`); non-overlapping windows are allowed. |
| 9 | Determinism | Same canonical model + scenario + seed → bit-identical outputs. Fingerprint = SHA-256 of RFC 8785 canonical JSON. |
| 10 | New leaf | **[CHANGE: addition, optional]** a `time` leaf returning the current tick `t`, to allow step and pulse inputs without interventions. Can be deferred. |

---

## 1. Formal model definition and tick semantics

### 1.1 Definitions

A model is a tuple `M = (P, S, D, E, x0, H, Δ)`:

- `P` — parameter ids (exogenous). Each `p ∈ P` has a base value `θ_p`, either fixed or one draw per run from a distribution (§1.6). Parameters have no expression.
- `S` — state ids. Each `s ∈ S` has a finite initial value `x0_s` and an expression `E_s`.
- `D` — derived ids. Each `d ∈ D` has an expression `E_d` and no initial value.
- `V = P ∪ S ∪ D`, pairwise disjoint, ids unique.
- `H ∈ ℕ, 1 ≤ H ≤ H_max` — horizon (number of ticks).
- `Δ = (value > 0, unit)` — the length of one tick, e.g. `(1, "minute")`. **Metadata only.**

Let `x_v(t)` be the value of variable `v` at tick `t`. The update rule for `t = 1..H`:

```
x_p(t) = override_p(t)  if an active intervention targets p at tick t
       = θ_p            otherwise                              (p ∈ P)
x_v(t) = eval(E_v, t)   for v ∈ S ∪ D, in topological order of ref-edges
```

with the expression semantics

```
eval(ref(u), t)  = x_u(t)                       (already computed this tick)
eval(prev(s), t) = x_s(t − 1) if t ≥ 2;  x0_s if t = 1      (s ∈ S only)
```

and `x_s(0) := x0_s` for states. This is a system of first-order difference equations `X(t) = F(X(t−1), θ(t))`, where `F` is the composition of the expressions in topological order.

### 1.2 Meaning of t = 0 and of a tick

- **`t = 0`** is "the moment before the first tick". Only state variables have a value there: their initial value. Parameters and derived variables have **no** `t = 0` value.
- **State value at tick t** = level at the **end** of tick `t` (a stock).
- **Derived value at tick t** = quantity occurring **during** tick `t` (a flow, a rate per tick, or an auxiliary).
- **Units.** A flow's unit is "per tick" (e.g. `requests/tick`). Because the engine does not scale by `Δ`, changing `Δ` from 1 minute to 5 minutes does **not** rescale anything; the modeller must change the per-tick parameters. The UI should display `Δ` next to every per-tick unit. **[CHANGE: clarified]** Rationale: classical system-dynamics tools integrate `stock(t) = stock(t − dt) + dt·(inflow − outflow)`; silently mixing that convention with discrete per-tick equations is a common source of factor-of-`dt` errors. A pure difference-equation contract is simpler, exact for queues, and matches the mandatory benchmark.

### 1.3 What is reported

```ts
interface SimulationResult {
  modelFingerprint: string;          // §7
  scenario: ScenarioConfig;          // seed, run index, intervention ids, sampled parameter values
  ticks: number[];                   // [1, 2, ..., H]
  initial: Record<StateId, number>;  // t = 0 values (states only)
  series: Record<VariableId, number[]>; // length H, index i ↔ tick i+1, ALL variables incl. parameters
  diagnostics: Diagnostic[];         // §5, warnings only (errors abort and are returned instead of a result)
}
```

Charts of state variables may prepend `initial[s]` at `t = 0`; charts of flows must not.

### 1.4 Assumptions

Deterministic given the sampled parameters; parameters are constant within a run except for intervention windows; no simultaneous (algebraic) equations; one evaluation of every variable per tick.

### 1.5 Applicability and limits

Suited to queues, capacity, inventory, budgets, goal-seeking controllers, discrete delays. Not suited to stiff continuous dynamics, models needing sub-tick resolution, or implicit equations. Results depend on the tick length chosen by the modeller.

### 1.6 Parameter sampling (per run, not per tick)

One draw per sampled parameter per run, held for all ticks. With `u ~ U[0,1)` from the seeded PRNG:

- `fixed(v)`: `v`.
- `uniform(a, b)`, `a < b`: `a + u·(b − a)`.
- `triangular(a, c, b)`, `a ≤ c ≤ b`, `a < b`: let `F = (c − a)/(b − a)`;
  `u < F ⇒ a + √(u(b − a)(c − a))`, else `b − √((1 − u)(b − a)(b − c))`.

Worked example (verified): `triangular(4, 6, 10)`: `F = 0.3333…`; `u = 0.5 → 6.535898384862246`; `u = 0.2 → 5.549193338482967`; `u = 0 → 4`; `u → 1 → 10`.

Recommendation for common random numbers: derive each parameter's uniform from `(seed, runIndex, parameterId)` (e.g. hash to a per-parameter sub-seed) rather than from one shared stream in declaration order, so adding an unrelated parameter does not shift every other draw. Baseline and intervention scenarios use the same draws.

### 1.7 Acceptance criteria

- AC1.1 `series[v].length === H` for every variable; `initial` has exactly the state ids.
- AC1.2 `prev(s)` at `t = 1` equals `x0_s` (test with `x0 ≠ 0`).
- AC1.3 Changing `timeStep` metadata alone leaves `series` bit-identical.
- AC1.4 A sampled parameter is constant across all ticks of one run (absent interventions).
- AC1.5 Triangular sampler at `u ∈ {0, 0.2, 0.5}` for `(4, 6, 10)` matches the values above to `1e-12`.

---

## 2. Current-step dependency evaluation

### 2.1 Graph construction

For each `v ∈ S ∪ D`, walk `E_v`:

- `ref(u)` adds a **current edge** `u → v`.
- `prev(s)` adds a **temporal edge** `s ⇢ v` (lag 1).

Only current edges enter the sort. Both kinds are exported to the graph view with a `kind: "current" | "previous"` field (gate G6). Parameters have no expression, so they are sources. Duplicate edges are merged.

Static validation before sorting: unknown id → `E_UNKNOWN_REF`; `prev` of a parameter or derived → `E_PREV_NOT_STATE`; parameter with an expression or state without a finite initial → `E_SCHEMA`.

### 2.2 Algorithm (deterministic Kahn)

```
indeg[v] = number of distinct current edges into v, for v in V
Q = min-priority queue of {v : indeg[v] = 0}, keyed by id (code-unit string compare, NOT localeCompare)
order = []
while Q not empty:
    v = Q.popMin(); order.push(v)
    for w in successors(v) sorted by id:
        indeg[w] -= 1; if indeg[w] = 0: Q.push(w)
if |order| < |V|: raise E_CYCLE(findCycle(V \ order))
```

`findCycle(R)`: among remaining nodes `R`, start at the smallest id; follow, at each step, the smallest-id predecessor still in `R` (every node in `R` has one); stop when a node repeats; the cycle is the segment between the two occurrences, reversed into edge direction and rotated so its smallest id is first. Report as `["a", "b", "c", "a"]`. Complexity `O((|V| + |E|) log |V|)`.

Note: the numerical result does **not** depend on which valid topological order is used (each variable is a pure function of already-computed values). The id tie-break only makes `order`, logs and provenance reproducible.

### 2.3 Worked example (benchmark A)

Current edges: `demand → load`, `load → served`, `capacity → served`, `load → backlog`, `served → backlog`. Temporal: `backlog ⇢ load`.
Kahn start `Q = {capacity, demand}` → order `capacity, demand, load, served, backlog`.

Cycle example: `a = ref(b) + 1`, `b = ref(c)`, `c = ref(a)`. Current edges are `b → a`, `c → b`, `a → c`. `findCycle` walks predecessors `a, b, c, a`; reversed into edge direction and starting at the smallest id this is `["a", "c", "b", "a"]` (edges `a → c → b → a`). Tests must assert this exact array. A self-reference `x = ref(x) + 1` reports `["x", "x"]`. Replacing `ref(x)` by `prev(x)` (with `x` a state) is legal.

### 2.4 Acceptance criteria

- AC2.1 Benchmark A order is exactly `[capacity, demand, load, served, backlog]`.
- AC2.2 The three-node cycle above yields `E_CYCLE` with `cycle = ["a","c","b","a"]`; self-cycle yields `["x","x"]`.
- AC2.3 Edges in the graph view equal the set extracted from the AST (no hand-written edges).
- AC2.4 Any permutation of the `variables` array gives the same `order` and identical `series`.

---

## 3. Previous-step feedback and time delays

### 3.1 Options

- **(a) `prev(x, k)`, k ≥ 1.** Requires a history ring buffer of depth `k_max` per variable and a rule for `t − k < 1` (natural choice: return `x0`). Compact, but hides the in-transit quantity, so conservation can't be checked, and it invites "pipeline" delays whose content is invisible in charts.
- **(b) Delay chains of states.** A k-tick delay is `k` states, each `stage_i = prev(stage_{i−1})`. Every in-transit unit is a visible, reportable stock; conservation identities include it; no new operator; `prev` stays lag-1.

**P0 decision: (b).** It needs no new semantics, keeps every unit accounted for, and the delay benchmark below needs only 1–2 stages. For P1, if `prev(x, k)` is added: `prev(x, k)` at tick `t` = `x(t − k)` if `t − k ≥ 1`, else `x0`; `1 ≤ k ≤ 52`; only on states; `prev(x) ≡ prev(x, 1)`.

### 3.2 Worked example — benchmark B, delayed autoscaling (balancing loop with delay)

Parameters `demand = 10 req/tick`, `perReplica = 2 req/(replica·tick)`. States: `replicas` (x0 = 3), `order` (x0 = 0), `backlog` (x0 = 0). Derived: `capacity`, `load`, `served`.

```
capacity_t = prev(replicas) * perReplica
load_t     = prev(backlog) + demand
served_t   = min(load_t, capacity_t)
backlog_t  = load_t − served_t                         (state)
order_t    = max(0, (demand − capacity_t) / perReplica) (state: replicas requested this tick)
replicas_t = prev(replicas) + prev(order)               (state: last tick's order arrives)
```

An order placed in tick `t` raises `replicas` at the end of `t + 1` and `capacity` in tick `t + 2`. Because the controller keeps ordering while capacity is still short, it overshoots: it ends with 7 replicas although 5 suffice.

| t | capacity | load | served | backlog | order | replicas |
|---|---|---|---|---|---|---|
| 1 | 6 | 10 | 6 | 4 | 2 | 3 |
| 2 | 6 | 14 | 6 | 8 | 2 | 5 |
| 3 | 10 | 18 | 10 | 8 | 0 | 7 |
| 4 | 14 | 18 | 14 | 4 | 0 | 7 |
| 5 | 14 | 14 | 14 | 0 | 0 | 7 |
| 6–8 | 14 | 10 | 10 | 0 | 0 | 7 |

Conservation over `H = 8`: Σ demand = 80 = Σ served 80 + final backlog 0 − initial 0. ✔ (verified)

### 3.3 Acceptance criteria

- AC3.1 Benchmark B reproduces the table exactly (integers, exact equality).
- AC3.2 A k-stage chain `stage_1 = ref(in)`, `stage_i = prev(stage_{i−1})` delivers a unit pulse in tick 1 at `stage_k` in tick `k`.
- AC3.3 `prev(x, 2)` in P0 is rejected with `E_SCHEMA` (wrong arity).

---

## 4. Stock-flow conservation and non-negative stocks

### 4.1 How the modeller expresses it

A stock is a state `s_t = prev(s) + inflow_t − outflow_t`. Non-negativity is ensured by construction: limit the outflow by what is available, e.g. `served = min(load, capacity)` guarantees `backlog = load − served ≥ 0` whenever `load ≥ 0`. Use `max(0, ·)` for quantities that cannot be negative, `clamp(lo, x, hi)` for bounded levels.

### 4.2 Conservation identity (property-testable)

For any stock with `s_t = s_{t−1} + in_t − out_t`:

```
Σ_{t=1..H} in_t  =  Σ_{t=1..H} out_t  +  s_H  −  s_0
```

For benchmark A: Σ demand = Σ served + backlog_H − backlog_0. With integer inputs it holds **exactly**; with real inputs, within `|lhs − rhs| ≤ 1e-9 · max(1, Σ|in|)`.
**Backlog is not lost work.** In this model unserved requests wait; they are not dropped. `Σ_t backlog_t` is **backlog-time** in request-ticks (a waiting-cost measure), not a count of distinct lost requests. Lost work needs an explicit outflow (e.g. `dropped = max(0, load − capacity − queueLimit)`).

Worked (verified): demand 10, capacity 6, H = 3: Σ demand 30 = Σ served 18 + 12 − 0; backlog-time = 4 + 8 + 12 = 24 request-ticks. Capacity 10: 30 = 30 + 0 − 0; backlog-time 0.

### 4.3 Engine treatment of declared bounds — recommendation

| Option | Effect | Verdict |
|---|---|---|
| Reject (abort run) | Safe, but one excursion kills a Monte Carlo batch | Use for **inputs** |
| Clamp silently | Breaks conservation, hides model errors | **Never** |
| Diagnose | Run completes, violation recorded with tick and value | Use for **computed values** |

- Parameter base values, distribution supports (`[a, b]` must lie within bounds) and intervention values outside `bounds` → **reject** (`E_PARAM_OUT_OF_BOUNDS`, `E_INTERVENTION_OUT_OF_BOUNDS`).
- State/derived value outside its declared bounds at tick `t` → `W_BOUND_VIOLATION {variable, tick, value, bound}` (first occurrence per variable, plus a count). Result flagged `boundsViolated: true`; Monte Carlo reports the share of runs flagged.

### 4.4 Acceptance criteria

- AC4.1 Benchmark A: `Σ demand === Σ served + backlog[H−1] − 0` (exact).
- AC4.2 A model whose stock goes negative with `bounds.min = 0` returns a result with `W_BOUND_VIOLATION` at the first offending tick and does **not** alter the value.
- AC4.3 An intervention setting a parameter outside its bounds is rejected before simulation.

---

## 5. Numerical safety and error taxonomy

### 5.1 Rules

1. **Number type.** IEEE-754 binary64 (`number`). No `bigint` in dynamics.
2. **Division.** `div(a, b)` with `b === 0` (including `-0`) → `E_DIV_ZERO`. No epsilon test: tiny denominators produce large finite values, which rule 3 catches if they overflow. Guard with `if(gt(b, 0), div(a, b), 0)`.
3. **Lazy conditional.** `if(c, a, b)` evaluates `c`, then **only** the chosen branch, so the guard in rule 2 works.
4. **Non-finite.** After every node evaluation: `if (!Number.isFinite(v)) → E_NON_FINITE` (covers overflow to ±Infinity and NaN). Also validate every literal, initial value, bound and distribution argument as finite at load time.
5. **Magnitude.** Values with `|v| > 1e15` produce `W_LARGE_MAGNITUDE` once per variable (precision of integers is lost above 2^53 ≈ 9.007e15).
6. **Comparisons.** `lt, le, gt, ge, eq, ne` are exact IEEE comparisons and return 1 or 0. No tolerance inside the engine: tolerance would make thresholds fuzzy and non-transitive. Warn modellers that `0.1 + 0.2` evaluates to `0.30000000000000004` (verified), so `eq` on computed fractions is fragile. **Tests** compare floats with `|a − b| ≤ 1e-9 + 1e-9·|b|`; integer benchmarks use exact equality.
7. **Money.** Intervention `costCents` and `budgetCents` are non-negative safe integers (`Number.isSafeInteger`); sums are checked to stay safe. Monetary *dynamics* variables (e.g. per-tick service cost) are floats in the simulation and are rounded half-away-from-zero to cents only when displayed or exported. Never round inside the dynamics.
8. **Truthiness.** Conditions are true iff `≠ 0`. NaN cannot occur (rule 4).

### 5.2 Error and diagnostic codes (stable; UI maps codes to localized messages)

Errors (`E_*`) abort validation or the run. Diagnostics (`W_*`) never abort.

| Code | Phase | Payload | Meaning |
|---|---|---|---|
| `E_SCHEMA` | load | `path, message` | JSON fails the schema (types, arity, missing fields) |
| `E_SCHEMA_VERSION` | load | `found` | Unsupported `schemaVersion` |
| `E_DUPLICATE_ID` | load | `id` | Two variables/interventions share an id |
| `E_INVALID_ID` | load | `id` | Id fails `^[a-z][a-z0-9_]{0,63}$` |
| `E_UNKNOWN_REF` | load | `variable, ref, path` | Expression references an undefined id |
| `E_PREV_NOT_STATE` | load | `variable, ref` | `prev()` of a non-state |
| `E_CYCLE` | load | `cycle: string[]` | Instantaneous `ref` cycle |
| `E_INVALID_BOUNDS` | load | `variable` | `min > max` or non-finite bound |
| `E_INVALID_DISTRIBUTION` | load | `variable` | e.g. `a ≥ b`, `c ∉ [a, b]`, support outside bounds |
| `E_NON_FINITE_INPUT` | load | `path` | Non-finite literal, initial, bound or argument |
| `E_PARAM_OUT_OF_BOUNDS` | load/run | `variable, value` | Parameter base or sampled value outside bounds |
| `E_LIMIT_EXCEEDED` | load | `limit, value, max` | §9 limit breached |
| `E_INTERVENTION_TARGET` | load | `intervention, target` | Target missing or not a parameter |
| `E_INTERVENTION_WINDOW` | load | `intervention` | `start < 1`, `start > H`, `duration < 1`, non-integer |
| `E_INTERVENTION_OUT_OF_BOUNDS` | load | `intervention, value` | Override outside the parameter's bounds |
| `E_INTERVENTION_CONFLICT` | load | `target, interventions[]` | Overlapping windows on one parameter |
| `E_INVALID_COST` | load | `intervention` | Cost not a non-negative safe integer |
| `E_DIV_ZERO` | run | `variable, tick, path` | Division by zero |
| `E_CLAMP_RANGE` | run | `variable, tick, path` | `clamp(lo, x, hi)` evaluated with `lo > hi` |
| `E_NON_FINITE` | run | `variable, tick, path` | NaN/±Infinity produced |
| `E_CANCELLED` | run | `completedRuns` | User cancelled a batch |
| `W_BOUND_VIOLATION` | run | `variable, tick, value, bound, count` | Computed value left declared bounds |
| `W_LARGE_MAGNITUDE` | run | `variable, tick, value` | `|v| > 1e15` |
| `W_UNUSED_VARIABLE` | load | `variable` | Variable read by nothing and not an objective |

`path` is a JSON-pointer-like path into the AST (e.g. `/variables/3/expr/args/1`). Monte Carlo collects per-run errors: a run that errors is excluded from quantiles and counted in `failedRuns`, with its seed.

### 5.3 Acceptance criteria

- AC5.1 `div(1, 0)` and `div(1, -0)` → `E_DIV_ZERO` with tick and path.
- AC5.2 `if(gt(b,0), div(a,b), 0)` with `b = 0` returns 0 (lazy branch).
- AC5.3 Repeated multiplication `x = prev(x) * 1e200` from `x0 = 1` → `E_NON_FINITE` at tick 2 (`1e200 * 1e200` overflows).
- AC5.4 No result ever contains a non-finite number (property test over random models).
- AC5.5 Cost `12.5` or `-1` → `E_INVALID_COST`.

---

## 6. Nonlinear relationships and feedback loops

### 6.1 Expressible constructs

| Pattern | DSL |
|---|---|
| Saturation / capacity limit | `min(x, cap)` |
| Floor (non-negativity) | `max(0, x)` |
| Bounded level | `clamp(lo, x, hi)` |
| Threshold / regime switch | `if(gt(x, k), a, b)` |
| Piecewise-linear lookup | nested `if` + linear segments |
| Reinforcing loop | a state whose increase raises its own future increase via `prev` (positive loop gain) |
| Balancing loop | a state whose gap to a goal shrinks its own change (negative loop gain) |

Products of variables (`mul(ref(a), ref(b))`) give bilinear nonlinearity. No `exp`, `log`, `pow` in P0 (see §7 on cross-engine determinism).

Loop polarity, for the graph view: the sign of a loop is the product of the signs of its link partial derivatives. With `min/max/if` the sign can switch with the operating point, so the UI must label polarity "at the current operating point" or not at all. **[Recommendation: do not auto-label polarity in P0.]**

### 6.2 Reinforcing loop — benchmark C, retry storm (verified)

`demand = 10`, `capacity = 8`, `retryFactor = 2` (each failed request is retried twice next tick). State `failed` (x0 = 0).

```
offered_t = demand + retryFactor * prev(failed)
served_t  = min(offered_t, capacity)
failed_t  = offered_t − served_t
```

| t | offered | served | failed |
|---|---|---|---|
| 1 | 10 | 8 | 2 |
| 2 | 14 | 8 | 6 |
| 3 | 22 | 8 | 14 |
| 4 | 38 | 8 | 30 |

Once saturated, `failed_t = 2·failed_{t−1} + 2`: exponential growth (loop gain 2 > 1). With `retryFactor = 1` growth is linear (2, 4, 6, 8), the same as the queue.

### 6.3 Threshold variant — circuit breaker (verified)

Add derived `open_t = gt(prev(failed), 5)`; `offered_t = if(ref(open), demand, demand + 2·prev(failed))`.

| t | open | offered | served | failed |
|---|---|---|---|---|
| 1 | 0 | 10 | 8 | 2 |
| 2 | 0 | 14 | 8 | 6 |
| 3 | 1 | 10 | 8 | 2 |
| 4 | 0 | 14 | 8 | 6 |

A period-2 oscillation caused by a threshold with no hysteresis — a deterministic limit cycle, **not** chaos.

### 6.4 Balancing loop — benchmark D, goal-seeking autoscaler (verified)

`target = 10`, `gain = 0.5`, state `replicas` (x0 = 2): `replicas_t = prev(replicas) + gain·(target − prev(replicas))`.

| t | 1 | 2 | 3 | 4 |
|---|---|---|---|---|
| replicas | 6 | 8 | 9 | 9.5 |

Closed form: `replicas_t = target − (target − x0)(1 − gain)^t`; gap halves each tick. Stable and monotone for `0 < gain < 1`; oscillating for `1 < gain < 2`; divergent for `gain > 2` (standard result for a first-order linear difference equation).

### 6.5 Acceptance criteria

- AC6.1 Benchmarks C, D and the circuit breaker reproduce their tables exactly (all values are exactly representable in binary64).
- AC6.2 Benchmark D matches the closed form to `1e-12` for `t = 1..20`.

---

## 7. Deterministic reproducibility

Must be identical across runs, reloads, browsers and declaration orders, for the same canonical model, scenario and seed:

1. `order` (§2.2), every `series` value bit-for-bit, diagnostics (content and order: sorted by tick, then variable id, then code), Monte Carlo samples and quantiles, optimizer ranking and tie-break.
2. **No dependence on object key order or array order of `variables`/`interventions`.** Internally index variables by sorted id. Iterate interventions sorted by id.
3. **Fingerprint.** `fingerprint = "sha256:" + hex(SHA-256(UTF-8(JCS(modelForHash))))`, where JCS is RFC 8785 canonical JSON (sorted keys, ECMAScript number serialisation) and `modelForHash` is the model with `variables` and `interventions` arrays sorted by `id` and presentation-only fields (`label`, `description`, `ui`) **included** (a label change is a model version change; simpler and safer). Use `crypto.subtle.digest` (async) in the browser, `node:crypto` in tests, and test both against a fixed vector.
4. **Arithmetic.** `+ − × ÷`, `min`, `max`, comparisons and `Math.sqrt` are correctly rounded under IEEE-754, so results are reproducible across engines [UNVERIFIED - from memory: ECMAScript leaves most `Math.*` transcendental functions implementation-approximated]. Do **not** add `exp/log/pow/sin` to the DSL without accepting that cross-browser bit-identity may break. Use a fixed evaluation order of n-ary `add`/`mul` (left to right) — float addition is not associative.
5. **PRNG.** A seeded, specified, pure-JS generator (32-bit state operations only); never `Math.random`. Record `seed` (uint32) and `runIndex` in every result.
6. **Statistics.** Quantiles by one fixed definition (recommend: sort ascending, linear interpolation at `h = (n − 1)p`, "type 7"); state it in the UI.

Acceptance: AC7.1 two runs → deep-equal results; AC7.2 shuffled `variables`/keys → same fingerprint and series; AC7.3 change one literal → different fingerprint; AC7.4 fixed fingerprint test vector for benchmark A JSON committed in tests.

---

## 8. Intervention semantics

### 8.1 Definition

`I = (id, target ∈ P, value, start = 1, duration = H − start + 1, costCents ≥ 0)`. Active window `W_I = {t ∈ ℤ : start ≤ t ≤ min(H, start + duration − 1)}`.

```
x_p(t) = value_I   if t ∈ W_I for the (unique) I targeting p
       = θ_p        otherwise (fixed or sampled base value)
```

Applied at the start of each tick, before any state/derived evaluation (parameters are sources in the order, so this is automatic). Cost is a one-off charge, independent of duration. **[Assumption — confirm with product: per-tick cost would be a separate `costCentsPerTick` field.]** A windowed override that ends returns the parameter to its base value; it does not "undo" state accumulated in the window.

Combination rule: interventions targeting the same parameter must have disjoint windows; otherwise `E_INTERVENTION_CONFLICT`. Rationale: "last wins" or "sum" rules are arbitrary and hide user error; disjoint windows still allow pulses and schedules.

### 8.2 Worked examples (verified, benchmark A, demand 10, base capacity 6)

| Scenario | backlog t=1..3 |
|---|---|
| Baseline | 4, 8, 12 |
| `capacity := 10`, start 2, duration 1 | 4, 4, 8 |
| `capacity := 6` (identical value), whole horizon | 4, 8, 12 |
| `capacity := 10`, whole horizon | 0, 0, 0 |

### 8.3 Acceptance criteria

- AC8.1 The table above reproduces exactly.
- AC8.2 Identical-value intervention → series identical to baseline (property).
- AC8.3 Overlapping windows on one target → `E_INTERVENTION_CONFLICT`; disjoint windows accepted.
- AC8.4 Target state/derived → `E_INTERVENTION_TARGET`.
- AC8.5 Baseline and intervention runs share sampled parameters for the same seed/run index.

---

## 9. Limits

| Limit | P0 value | Reason |
|---|---|---|
| Variables | 200 | Readable graph; cheap evaluation |
| Horizon `H` | 1000 ticks | Fits years in days or a day in minutes |
| AST nodes per expression | 256 | Prevents pathological input |
| AST depth | 32 | Recursion safety (or evaluate iteratively) |
| Total AST nodes per model | 10 000 | Work bound |
| Interventions per model | 32 | Optimizer subsets 2^k |
| Optimizer candidates | 1024 | Exhaustive on ≤ 10 binary choices |
| Monte Carlo runs | 1000 (min 100 in UI) | Handoff §2 |
| Work budget `runs × H × totalNodes` | 5·10^7 node evals per batch | ~1–3 s in a worker [UNVERIFIED estimate]; above it, reject with `E_LIMIT_EXCEEDED` or require fewer runs |
| Model JSON size | 1 MB | Import safety |
| Id length / pattern | 64, `^[a-z][a-z0-9_]{0,63}$` | Stable, URL-safe, code-unit sortable |
| Literal magnitude | `|v| ≤ 1e15` | Integer precision |

---

## 10. Executable correctness properties (fast-check)

Generators: random acyclic models (draw a random order, allow `ref` only to earlier ids, `prev` to any state), random parameter values within bounds, random seeds.

| # | Property |
|---|---|
| P1 | **Determinism**: `simulate(m, s)` deep-equals `simulate(m, s)`; Monte Carlo with same seed deep-equal. |
| P2 | **Declaration-order independence**: shuffling `variables`, `interventions` and object key order leaves `order`, `series` and `fingerprint` unchanged. |
| P3 | **Topological validity**: for every current edge `u → v`, `index(u) < index(v)` in `order`. |
| P4 | **Cycle rejection**: inserting a `ref` back-edge into a generated acyclic model yields `E_CYCLE` whose reported cycle is a real cycle of current edges; replacing it with `prev` (on a state) is accepted. |
| P5 | **Conservation (queue)**: for random demand `d ∈ [0,1000]` integer per tick (via windowed interventions or `time`), capacity `c ∈ [0,1000]`, `b0 ∈ [0,1000]`: `Σ d = Σ served + b_H − b0` exactly; `backlog_t ≥ 0`. |
| P6 | **Closed form (queue)**: constant `d, c`: `b_t = max(0, b0 + t(d − c))`. |
| P7 | **Monotonicity**: `backlog_t` is non-decreasing in `demand` and in `b0`, non-increasing in `capacity`, for every `t` (holds because `b_t = max(0, b_{t−1} + d − c)` is monotone). Example: demand 11 → 5, 10, 15 ≥ 4, 8, 12 (verified). |
| P8 | **Identity intervention**: overriding a parameter with its current value changes nothing. |
| P9 | **Window locality**: an intervention with window starting at `s` leaves all series values for `t < s` unchanged. |
| P10 | **Finite or diagnosed**: every run returns either an error with a code from §5.2 or a result whose every value is finite. |
| P11 | **Bounds non-interference**: adding declared bounds to computed variables never changes series values (only diagnostics). |
| P12 | **Graph fidelity**: the exported edge set equals the set of `(ref|prev)` occurrences in the AST. |
| P13 | **Fingerprint sensitivity**: changing any literal, id or initial value changes the fingerprint. |
| P14 | **Sampler support**: uniform/triangular draws lie in `[a, b]`; triangular mean over 10^4 draws within 3 standard errors of `(a + b + c)/3`. |
| P15 | **Quantile order**: `p05 ≤ p50 ≤ p95` for every reported metric. |

---

## 11. Proposed JSON schema (P0)

```ts
type Id = string;                              // ^[a-z][a-z0-9_]{0,63}$

type Expr =
  | { op: "lit"; value: number }               // finite
  | { op: "ref"; id: Id }                      // current tick
  | { op: "prev"; id: Id }                     // end of previous tick; state only
  | { op: "time" }                             // optional: current tick t (1..H)
  | { op: "add" | "mul"; args: Expr[] }        // n-ary, n >= 2, left-to-right
  | { op: "sub" | "div"; args: [Expr, Expr] }
  | { op: "min" | "max"; args: Expr[] }        // n >= 2
  | { op: "clamp"; args: [Expr, Expr, Expr] }  // (lo, x, hi); lo > hi at run time -> E_CLAMP_RANGE
  | { op: "lt" | "le" | "gt" | "ge" | "eq" | "ne"; args: [Expr, Expr] } // -> 1 | 0
  | { op: "if"; args: [Expr, Expr, Expr] };    // (cond, then, else), lazy

type Distribution =
  | { kind: "fixed"; value: number }
  | { kind: "uniform"; min: number; max: number }
  | { kind: "triangular"; min: number; mode: number; max: number };

interface VariableBase {
  id: Id; label: string; unit: string;         // unit is free text, e.g. "requests/tick"
  description?: string;
  source: { kind: "assumption" | "data" | "literature" | "expert"; note: string };
  bounds?: { min?: number; max?: number };
}
interface ParameterVar extends VariableBase { type: "parameter"; distribution: Distribution }
interface StateVar     extends VariableBase { type: "state"; initial: number; expr: Expr }
interface DerivedVar   extends VariableBase { type: "derived"; expr: Expr }

interface Intervention {
  id: Id; label: string; target: Id; value: number;
  start?: number;       // integer >= 1, default 1
  duration?: number;    // integer >= 1, default to end of horizon
  costCents: number;    // non-negative safe integer
}

interface Objective {
  id: Id; variable: Id;
  aggregate: "final" | "sum" | "max" | "mean";
  direction: "minimize" | "maximize";
}
type Constraint =
  | { kind: "budget"; maxCents: number }
  | { kind: "metricBound"; variable: Id; aggregate: "final" | "sum" | "max" | "mean"; max?: number; min?: number };

interface Model {
  schemaVersion: "1.0";
  id: Id; name: string;
  timeStep: { value: number; unit: "second" | "minute" | "hour" | "day" | "week" | "month" | "tick" };
  horizon: number;      // integer, 1..1000
  variables: (ParameterVar | StateVar | DerivedVar)[];
  interventions: Intervention[];
  objectives: Objective[];
  constraints: Constraint[];
}
```

Note on `clamp`: if `lo > hi` at run time, raise `E_CLAMP_RANGE` (§5.2). Definition: `clamp(lo, x, hi) = min(max(x, lo), hi)`.

### 11.1 Benchmark A JSON (mandatory fixture)

```json
{
  "schemaVersion": "1.0",
  "id": "queue_benchmark",
  "name": "Single queue benchmark",
  "timeStep": { "value": 1, "unit": "tick" },
  "horizon": 3,
  "variables": [
    { "id": "demand", "type": "parameter", "label": "Incoming demand", "unit": "requests/tick",
      "source": { "kind": "assumption", "note": "Synthetic fixture" },
      "bounds": { "min": 0 }, "distribution": { "kind": "fixed", "value": 10 } },
    { "id": "capacity", "type": "parameter", "label": "Service capacity", "unit": "requests/tick",
      "source": { "kind": "assumption", "note": "Synthetic fixture" },
      "bounds": { "min": 0 }, "distribution": { "kind": "fixed", "value": 6 } },
    { "id": "load", "type": "derived", "label": "Available load", "unit": "requests",
      "source": { "kind": "assumption", "note": "Carry-over plus arrivals" },
      "expr": { "op": "add", "args": [ { "op": "prev", "id": "backlog" }, { "op": "ref", "id": "demand" } ] } },
    { "id": "served", "type": "derived", "label": "Served requests", "unit": "requests/tick",
      "source": { "kind": "assumption", "note": "Capacity-limited service" },
      "expr": { "op": "min", "args": [ { "op": "ref", "id": "load" }, { "op": "ref", "id": "capacity" } ] } },
    { "id": "backlog", "type": "state", "label": "End-of-tick backlog", "unit": "requests",
      "source": { "kind": "assumption", "note": "Unserved requests wait; none are dropped" },
      "bounds": { "min": 0 }, "initial": 0,
      "expr": { "op": "sub", "args": [ { "op": "ref", "id": "load" }, { "op": "ref", "id": "served" } ] } }
  ],
  "interventions": [
    { "id": "scale_to_10", "label": "Raise capacity to 10", "target": "capacity", "value": 10, "costCents": 5000 }
  ],
  "objectives": [
    { "id": "min_final_backlog", "variable": "backlog", "aggregate": "final", "direction": "minimize" }
  ],
  "constraints": [ { "kind": "budget", "maxCents": 10000 } ]
}
```

Expected (verified): baseline backlog `[4, 8, 12]`, served `[6, 6, 6]`, load `[10, 14, 18]`; with `scale_to_10`: backlog `[0, 0, 0]`, served `[10, 10, 10]`. Objective: baseline 12, intervention 0; cost 5000 ≤ 10000.

### 11.2 Benchmark B JSON (delay + balancing loop)

```json
{
  "schemaVersion": "1.0",
  "id": "delayed_autoscaling",
  "name": "Queue with delayed autoscaling",
  "timeStep": { "value": 1, "unit": "minute" },
  "horizon": 8,
  "variables": [
    { "id": "demand", "type": "parameter", "label": "Incoming demand", "unit": "requests/tick",
      "source": { "kind": "assumption", "note": "Synthetic" }, "bounds": { "min": 0 },
      "distribution": { "kind": "fixed", "value": 10 } },
    { "id": "per_replica", "type": "parameter", "label": "Capacity per replica", "unit": "requests/(replica*tick)",
      "source": { "kind": "assumption", "note": "Synthetic" }, "bounds": { "min": 0.000001 },
      "distribution": { "kind": "fixed", "value": 2 } },
    { "id": "capacity", "type": "derived", "label": "Effective capacity", "unit": "requests/tick",
      "source": { "kind": "assumption", "note": "Replicas online at start of tick" },
      "expr": { "op": "mul", "args": [ { "op": "prev", "id": "replicas" }, { "op": "ref", "id": "per_replica" } ] } },
    { "id": "load", "type": "derived", "label": "Available load", "unit": "requests",
      "source": { "kind": "assumption", "note": "" },
      "expr": { "op": "add", "args": [ { "op": "prev", "id": "backlog" }, { "op": "ref", "id": "demand" } ] } },
    { "id": "served", "type": "derived", "label": "Served requests", "unit": "requests/tick",
      "source": { "kind": "assumption", "note": "" },
      "expr": { "op": "min", "args": [ { "op": "ref", "id": "load" }, { "op": "ref", "id": "capacity" } ] } },
    { "id": "backlog", "type": "state", "label": "Backlog", "unit": "requests", "initial": 0,
      "source": { "kind": "assumption", "note": "" }, "bounds": { "min": 0 },
      "expr": { "op": "sub", "args": [ { "op": "ref", "id": "load" }, { "op": "ref", "id": "served" } ] } },
    { "id": "order", "type": "state", "label": "Replicas ordered this tick", "unit": "replicas", "initial": 0,
      "source": { "kind": "assumption", "note": "Orders the capacity shortfall" },
      "expr": { "op": "max", "args": [ { "op": "lit", "value": 0 },
        { "op": "div", "args": [ { "op": "sub", "args": [ { "op": "ref", "id": "demand" }, { "op": "ref", "id": "capacity" } ] },
                                 { "op": "ref", "id": "per_replica" } ] } ] } },
    { "id": "replicas", "type": "state", "label": "Replicas online", "unit": "replicas", "initial": 3,
      "source": { "kind": "assumption", "note": "Orders arrive one tick later" },
      "expr": { "op": "add", "args": [ { "op": "prev", "id": "replicas" }, { "op": "prev", "id": "order" } ] } }
  ],
  "interventions": [],
  "objectives": [ { "id": "backlog_time", "variable": "backlog", "aggregate": "sum", "direction": "minimize" } ],
  "constraints": []
}
```

Expected (verified): backlog `[4, 8, 8, 4, 0, 0, 0, 0]`, replicas `[3, 5, 7, 7, 7, 7, 7, 7]`, capacity `[6, 6, 10, 14, 14, 14, 14, 14]`, order `[2, 2, 0, 0, 0, 0, 0, 0]`; objective (backlog-time) = 24 request-ticks; Σ demand 80 = Σ served 80 + 0 − 0. Order derivation (verified with a scratch Kahn implementation): in-degree-0 set = `{demand, per_replica, replicas}` (replicas reads only `prev`). Pop `demand` → `load` now 0; pop `load`; pop `per_replica` → `capacity` 0; pop `capacity`; `order` (needs demand, capacity, per_replica) 0, `served` (load, capacity) 0; pop `order`; pop `replicas`; pop `served` → `backlog` 0; pop `backlog`. Final: **`[demand, load, per_replica, capacity, order, replicas, served, backlog]`**. (Code-unit order: `"order" < "replicas" < "served"`.)

AC11.1 Both fixtures validate, simulate to the expected arrays exactly, and Benchmark B's order equals the array above.

---

## 12. Disagreements with the baseline and open questions

Disagreements / refinements:
1. `prev()` restricted to **state** variables (baseline: "variables that have an initial value", which is the same set only if derived variables never get initials — make it explicit).
2. `timeStep` is metadata; no implicit `dt` scaling (baseline was silent; leaving it ambiguous risks factor-of-`dt` bugs).
3. Bounds: never clamp; inputs rejected, computed values diagnosed (baseline left it open).
4. `if` must be lazy, otherwise guarded division is impossible.
5. Proposed `time` leaf and `E_CLAMP_RANGE` code (additions).

Open questions for the product owner:
- Q1 Intervention cost: one-off (assumed) or per active tick?
- Q2 Should a label-only change alter the fingerprint (assumed yes)?
- Q3 Do we accept the optional `time` leaf in P0, or model time-varying demand only through windowed interventions?
- Q4 Monte Carlo: exclude errored runs from quantiles (assumed) or abort the batch?

---

## References

Primary scientific source
- Kahn, A. B. (1962). "Topological sorting of large networks." *Communications of the ACM* 5(11). DOI 10.1145/368996.369025. https://dl.acm.org/doi/10.1145/368996.369025 — [VERIFIED - opened 2026-12-04] abstract page; supports the topological-sorting method underlying §2.2 (the min-id priority tie-break is this document's addition).

Official technical documentation / standards
- Rundgren, A., Jordan, B., Erdtman, S. (2020). RFC 8785, "JSON Canonicalization Scheme (JCS)." DOI 10.17487/RFC8785. https://www.rfc-editor.org/rfc/rfc8785 — [VERIFIED - opened 2026-12-04]; supports canonical JSON with deterministic property sorting and ECMAScript number serialisation for hashing (§7).
- PySD documentation (v3.15.0). https://pysd.readthedocs.io/en/master/ — [VERIFIED - opened 2026-12-04]; supports that established system-dynamics tooling represents models as an abstract syntax tree translated from Vensim/XMILE rather than evaluating code strings (context for §1, §11).

Textbooks and other sources cited from memory
- Sterman, J. D. (2000). *Business Dynamics: Systems Thinking and Modeling for a Complex World.* McGraw-Hill. — [UNVERIFIED - from memory]; stock-flow structure, reinforcing/balancing loops, delay-induced overshoot (§3, §4, §6).
- Forrester, J. W. (1961). *Industrial Dynamics.* MIT Press. — [UNVERIFIED - from memory]; origin of the stock-flow/feedback modelling tradition.
- IEEE 754-2019, *Standard for Floating-Point Arithmetic*; ECMA-262 (ECMAScript) `Number` and `Math` semantics. — [UNVERIFIED - from memory]; correctly rounded basic operations and square root; implementation-approximated transcendental `Math` functions (§5, §7).
- Hyndman, R. J., Fan, Y. (1996). "Sample quantiles in statistical packages." *The American Statistician* 50(4). — [UNVERIFIED - from memory]; quantile definition "type 7" (§7).
