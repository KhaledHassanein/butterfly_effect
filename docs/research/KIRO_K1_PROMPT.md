# Kiro prompt K1 (revised after R1) — SUPERSEDED, DO NOT USE

> **Status, 4 Dec 2026:** not used. Kiro ran its own K1 before this file reached `main`. The two
> results were reconciled in milestone S1 (`SPEC_RECONCILIATION.md`). The next prompt is
> `KIRO_K2_PROMPT.md`. This file is kept as a record only.

Replaces prompt K1 in `BUILD_HANDOFF.md` section 4. Paste the block below into Kiro, on `main`,
after the R1 pull request has been merged and `git pull --ff-only origin main` has been run.

Before pasting: note the Kiro credit balance. After Kiro stops: note the balance again and record
both in `docs/KIRO_USAGE.md`.

```
You are creating the specification for the computational core of Butterfly Effect. Do not write
implementation code in this session.

READ FIRST, in this order (later items are overridden by earlier ones where they differ):
1. docs/research/SCIENTIFIC_FOUNDATION.md   - binding contract; section 3 lists 32 resolutions.
2. docs/research/VERIFICATION_BENCHMARKS.md - expected values the tests must reproduce.
3. docs/research/MATHEMATICAL_SPECIFICATION.md - schema (section 11), tick semantics, evaluation
   order, error codes (section 5.2), benchmark JSON.
4. docs/research/STATISTICAL_METHODS.md     - random streams (section 1, normative code and
   known-answer vectors), distributions, quantiles, Monte Carlo, breach probability.
5. docs/research/OPTIMIZATION_METHODS.md    - enumeration, feasibility, tie-break, Pareto frontier,
   benchmarks BM-A to BM-D.
6. BUILD_HANDOFF.md sections 1-3 and 5, and CLAUDE.md (ownership and rules).
Do not treat ECOMMERCE_MODEL.md or HEALTHCARE_MODEL.md as fixtures: their JSON is not yet in the
normative schema.

CREATE a Requirements-First feature spec named "computational-core" in .kiro/specs/ (requirements,
design, tasks) and project steering in .kiro/steering/ (product, tech, structure). Steering must
state: code only in src/core, tests only in tests/core; TypeScript strict; Vitest and fast-check
are installed (run with `npm test`); no eval or Function constructor; no Math.random; no UI, no
network, no cloud; every file has a header comment and every public function a docstring.

THE SPEC MUST COVER, as numbered requirements with testable acceptance criteria in EARS form:
R1  Model schema and validation with Zod, exactly the spelling of MATHEMATICAL_SPECIFICATION
    section 11 (no aliases; clamp is (lo, x, hi)); every rejection returns a stable error code;
    limits on model size, horizon and expression depth.
R2  Safe expression evaluation over the AST: lit, ref, prev, time, add, sub, mul, div, min, max,
    clamp, lt, le, gt, ge, eq, ne, if. Lazy if; exact comparisons returning 1 or 0; E_DIV_ZERO and
    E_NON_FINITE.
R3  Tick semantics: t = 1..H; prev only on state variables, returning initial at t = 1; Kahn
    topological order over current-tick references with smallest-id tie-break; E_CYCLE naming the
    cycle; results independent of declaration order.
R4  Interventions: one-parameter override for start <= t <= min(H, start + duration - 1), applied
    before dependants; integer costCents counted once against the budget only; a selection with
    overlapping windows on one parameter is rejected, the model is not.
R5  Deterministic run: nominal parameter values (fixed value, uniform midpoint, triangular mode);
    output of per-tick values, diagnostics, scenario configuration and a model fingerprint
    (SHA-256 of RFC 8785 canonical JSON, independent of key order).
R6  Dependency graph derived only from AST references, each edge marked current-tick or
    previous-tick.
R7  Baseline versus intervention comparison on identical inputs.
R8  Random streams "fmix32-chain-v1" exactly as in STATISTICAL_METHODS section 1; uniform and
    triangular inverse-CDF sampling once per run; every random parameter always drawn.
R9  Monte Carlo study: N runs from one integer seed, common random numbers across scenarios,
    chunked and cancellable with identical results for any chunk size; mean, type 7 p05/p50/p95,
    breach probability k/N_valid with a stated operator, Wilson interval with exact edge cases;
    failed runs excluded and counted.
R10 Budget-constrained optimiser: exhaustive subset enumeration in a fixed order, empty set always
    candidate 0, rejection reasons returned, the tie-break of SCIENTIFIC_FOUNDATION item 28, Pareto
    frontier, caps of 4096 candidates and 5e7 work units with refusal above them, one named
    objective per call.
R11 One error-code registry shared by all modules.

CORRECTNESS: include a "Correctness Properties" section whose properties map to fast-check tests,
at minimum the ten in VERIFICATION_BENCHMARKS section 5. Include as example-based tests every row
of VERIFICATION_BENCHMARKS sections 1, 2 and 3, starting with the mandatory fixture: demand 10,
capacity 6, initial backlog 0 gives end-of-tick backlog 4, 8, 12; capacity 10 gives 0, 0, 0.

TASKS: small, ordered, each naming its files and the benchmark ids it must pass. Order:
(1) error registry and schema; (2) expression evaluator; (3) ordering and cycle detection;
(4) deterministic simulation with benchmarks A1-A6, B, C, CB, D, CY; (5) interventions and
comparison; (6) graph derivation; (7) fingerprint; then as a SEPARATE later group:
(8) random streams with vectors S1-S6; (9) distributions and quantiles S7-S11; (10) Monte Carlo;
(11) optimiser with BM-A to BM-D. Sensitivity analysis is P1: list it as optional, last.
Design a small public API in src/core/index.ts that a UI and a CLI can both call; list its exports
in the design document.

If you find a contradiction or a gap in the research documents, do not guess: list it under
"Open questions" in the requirements document.

STOP after generating the spec and steering. Do not run tasks. Do not use Run All Tasks. The total
Kiro budget for the whole project is about 50 credits; aim to use 4 to 6 here. Report the files
created and the open questions.
```

## After Kiro stops (operator checklist)

1. Read `.kiro/specs/computational-core/requirements.md`, `design.md` and `tasks.md`. Check them
   against `SCIENTIFIC_FOUNDATION.md` section 3 and that the 4/8/12 fixture is present.
2. Record credits used in `docs/KIRO_USAGE.md` (real figures only).
3. Commit the `.kiro/` folder and push. Confirm with `git ls-files .kiro`.
4. Only then authorise K2 (implementation), deterministic tasks 1 to 7 first.
