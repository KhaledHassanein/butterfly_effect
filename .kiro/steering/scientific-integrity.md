# Steering: Scientific Integrity

**Applies to:** All agents, all milestones.  
**Purpose:** Prevent overclaims, misleading statistics, and fabricated results throughout the project.

## Mandatory Disclaimers

Every user-facing output from the simulation or Monte Carlo engine must include the disclaimer:
> "Results are conditional on modeled assumptions. This is a scenario explorer, not a validated real-world predictor."

This text lives in `src/app/strings.ts` as a keyed string. No component is permitted to suppress it.

## Monte Carlo Statistical Contracts

### Zero-Valid-Runs Rule
If a Monte Carlo study produces 0 valid runs (all runs failed or were excluded), the result MUST:
1. Return a `MonteCarloError` (not a result object with empty quantiles).
2. Include a failure summary: how many runs were attempted, the breakdown of failure reasons.
3. Never compute or display p05/p50/p95 from invalid data.
4. Surface an explicit user-facing message: "Simulation could not complete: all N runs failed. See diagnostics."

### Failed Run Reporting
Every Monte Carlo result includes:
- `runsAttempted`: total runs started.
- `runsSucceeded`: runs that produced finite, valid results.
- `runsFailed`: runs that ended with an error (arithmetic, timeout, nonfinite).
- `runsExcluded`: runs removed by user-defined exclusion criteria.
- `failureReasons`: map from reason string to count.

Runs are never silently dropped. If a run fails, it is counted and categorized.

### Expected-Value vs Feasibility Distinction
Outputs that are averages or expected values must be labeled as such.
Outputs conditional on a specific scenario (e.g., optimal intervention performing well) must not be presented as guaranteed outcomes.
The UI must distinguish:
- "Expected cost under intervention X: $500" (expected value, uncertain)
- "Feasibility: This budget is sufficient for intervention X" (deterministic constraint check)

These are different claims and may not be conflated.

## Optimizer Honesty

The optimizer report must state:
> "Best result among [N] enumerated candidates. Global optimality is not guaranteed beyond this set."

The optimizer must report:
- How many candidates were enumerated.
- Whether the enumeration cap was reached.
- Rejected candidates and why they were rejected.

It may not state "optimal solution" without the qualifying "within enumerated search space."

## Causation vs Correlation

The dependency graph shows expression dependencies (which variables are inputs to which expressions).
It does not show causal relationships.
No UI copy, documentation, or tooltip may claim the graph shows "causes" or "determines" relationships.
Acceptable: "depends on", "uses", "computed from", "feeds into".
Unacceptable: "causes", "drives", "is responsible for", "determines".

## Synthetic Data Only

No real customer data, real transaction data, real patient records, or real infrastructure metrics
are permitted in any part of the project, including examples and fixtures.
All models are explicitly synthetic and labeled as such in their `description` field.

## Kiro Usage Honesty

`docs/KIRO_USAGE.md` records only:
- Sessions that actually happened.
- Credits actually consumed (read from Kiro's interface).
- Files actually created or modified by Kiro.
- Tests actually run and their outcomes.

Nothing is estimated, projected, or retroactively filled in. If a session's credit count is unknown,
write "credit count not recorded" rather than estimating.
