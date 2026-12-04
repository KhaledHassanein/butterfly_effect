# Kiro prompt K2 (after S1 reconciliation)

Replaces prompt K2 in `BUILD_HANDOFF.md` section 4. Use it only after the S1 reconciliation pull
request has been merged into `main`.

## Before pasting (operator checklist)

1. In the Kiro terminal: `git checkout main`, then `git pull --ff-only origin main`.
2. Confirm the research is present: `git ls-files docs/research .kiro/specs/computational-core`
   must list `SCIENTIFIC_FOUNDATION.md`, `requirements.md`, `design.md` and `tasks.md`.
   **If any is missing, stop: Kiro is not on the reconciled `main`.**
3. Note the Kiro credit balance.
4. Make sure no Claude Code session is editing the repository.

## Prompt

```
Implement the first task group of the spec .kiro/specs/computational-core (requirements.md,
design.md, tasks.md). Read those three files and .kiro/steering/ first.

BINDING CONTRACT: docs/research/SCIENTIFIC_FOUNDATION.md (32 resolutions in section 3) overrides
everything else. Expected values are in docs/research/VERIFICATION_BENCHMARKS.md. The normative
schema, error codes and benchmark JSON are in docs/research/MATHEMATICAL_SPECIFICATION.md
(sections 11, 11.1, 11.2; error codes: design.md section 6, which extends MS 5.2). If the spec and the foundation disagree, follow the foundation and
report the disagreement; do not guess and do not invent a third option.

SCOPE OF THIS SESSION: tasks 1 to 7 only (the deterministic engine), then the checkpoint task.
 1. Error-code registry and schema validation.
 2. Expression evaluator.
 3. Ordering and cycle detection.
 4. Deterministic simulation.
 5. Interventions and baseline-versus-intervention comparison.
 6. Dependency graph derivation.
 7. Model fingerprint.
Work one task at a time, in order. After each task run `npm test` and fix failures before moving
on. Do not use Run All Tasks.

RULES
- Code only in src/core, tests only in tests/core. Touch nothing else except marking tasks done
  in tasks.md.
- TypeScript strict. No eval, no Function constructor, no Math.random, no I/O, no network.
- No domain-specific mathematics, variable names or scenario logic in src/core: all behaviour
  comes from the model JSON.
- Schema spelling exactly as MATHEMATICAL_SPECIFICATION section 11: op-based AST, `expr`,
  clamp(lo, x, hi), comparisons lt le gt ge eq ne, no aliases.
- Ticks t = 1..H. prev only on state variables, returning initial at t = 1. Lazy if. Exact
  comparisons returning 1 or 0. Kahn ordering with smallest-id tie-break; E_CYCLE names the cycle.
- Interventions override parameters only, for start <= t <= min(H, start + duration - 1).
  Overlapping selections on one parameter are rejected; the model declaration is not.
- Nominal values in a deterministic run: fixed value, uniform midpoint, triangular mode.
- Fingerprint: "sha256:" + hex SHA-256 of RFC 8785 canonical JSON of the model with variables and
  interventions sorted by id, labels included; synchronous pure TypeScript, no crypto import in
  src/core (design section 8).
- Every file starts with a header comment; every exported function has a docstring.

TESTS REQUIRED IN THIS SESSION (example-based, exact expected values from
VERIFICATION_BENCHMARKS section 1): A1 (backlog 4, 8, 12), A2 (0, 0, 0), A3 (4, 4, 8), A4, A5, A6,
B, C, CB, D, CY. Plus fast-check properties: determinism; independence from declaration order;
queue conservation; an intervention equal to the existing value changes nothing.
Never write an expected value by running your own implementation and pasting its output: expected
values come from the benchmark document.

DONE WHEN: `npm run check` passes (typecheck, lint, tests, build). Then STOP. Do not start task 8.

REPORT: files created; exact exports of src/core/index.ts; test count and the command output
summary; every place you deviated from the spec and why; open questions. Do not claim anything
you did not run.
```

## After Kiro stops (operator checklist)

1. Run `npm run check` yourself and read the test count.
2. Record the credits used in `docs/KIRO_USAGE.md` and say whether the figure is read from Kiro's
   interface or estimated.
3. Commit and push. Then decide, from the credits left, whether Kiro continues with tasks 8 to 11
   (random streams, statistics, Monte Carlo, optimiser) using the same prompt with the scope line
   changed, or whether Claude Code completes them with the fact recorded in `docs/KIRO_USAGE.md`.
