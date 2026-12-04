/**
 * Random valid-model generator shared by the property suites in this folder.
 *
 * Why: the engine properties (determinism, order independence, window causality, fingerprint
 * invariance) must hold for every model, not only the hand-built fixtures. This generator always
 * yields VALID models, so a failing property is an engine finding and never a bad input:
 * - variable i may `ref` only earlier variables (acyclic by construction);
 * - `prev` names only state variables (any of them; the previous tick breaks cycles);
 * - no division, no clamp (so no run-time E_DIV_ZERO / E_CLAMP_RANGE), literals in [-3, 3];
 * - horizon 1..6 and at most 4 computed variables keep values finite and the suite fast.
 *
 * Synthetic models only; nothing here is a prediction.
 */

import fc from "fast-check";

/** A plain, JSON-shaped model document (what a user would import). */
export type ModelJson = Record<string, any>;

type ExprJson = Record<string, unknown>;

const lit = fc.integer({ min: -3, max: 3 }).map((value): ExprJson => ({ op: "lit", value }));

/** Random expression over the given ids; depth bounded so the AST stays tiny. */
function exprArb(depth: number, refs: readonly string[], prevs: readonly string[]): fc.Arbitrary<ExprJson> {
  const leaves: fc.Arbitrary<ExprJson>[] = [lit, fc.constant({ op: "time" })];
  if (refs.length > 0) leaves.push(fc.constantFrom(...refs).map((id): ExprJson => ({ op: "ref", id })));
  if (prevs.length > 0) leaves.push(fc.constantFrom(...prevs).map((id): ExprJson => ({ op: "prev", id })));
  const leaf = fc.oneof(...leaves);
  if (depth <= 0) return leaf;
  const sub = exprArb(depth - 1, refs, prevs);
  const nary = fc
    .tuple(fc.constantFrom("add", "mul", "min", "max"), fc.array(sub, { minLength: 2, maxLength: 3 }))
    .map(([op, args]): ExprJson => ({ op, args }));
  const sub2 = fc.tuple(sub, sub).map(([a, b]): ExprJson => ({ op: "sub", args: [a, b] }));
  return fc.oneof(leaf, leaf, nary, sub2);
}

const parameterDistribution = fc.oneof(
  fc.integer({ min: -3, max: 3 }).map((value) => ({ kind: "fixed", value })),
  fc
    .tuple(fc.integer({ min: -3, max: 3 }), fc.integer({ min: 1, max: 4 }))
    .map(([min, width]) => ({ kind: "uniform", min, max: min + width })),
  fc
    .tuple(fc.integer({ min: -3, max: 3 }), fc.integer({ min: 1, max: 4 }), fc.double({ min: 0, max: 1, noNaN: true }))
    .map(([min, width, f]) => ({
      kind: "triangular",
      min,
      mode: min + Math.round(f * width * 4) / 4,
      max: min + width,
    })),
);

const source = { kind: "assumption", note: "synthetic" };

/**
 * A valid model with 1..3 parameters, 1..4 state or derived variables and 0..3 interventions.
 * Parameters are `p0..`, computed variables `n0..`, interventions `i0..`.
 */
export const modelArb: fc.Arbitrary<ModelJson> = fc
  .tuple(fc.integer({ min: 1, max: 6 }), fc.integer({ min: 1, max: 3 }), fc.array(fc.boolean(), { minLength: 1, maxLength: 4 }))
  .chain(([horizon, nParams, isState]) => {
    const paramIds = Array.from({ length: nParams }, (_, k) => `p${k}`);
    const nodeIds = isState.map((_, k) => `n${k}`);
    const stateIds = nodeIds.filter((_, k) => isState[k]);
    const exprs = nodeIds.map((_, k) => exprArb(2, [...paramIds, ...nodeIds.slice(0, k)], stateIds));
    const interventions = fc.array(
      fc
        .tuple(
          fc.constantFrom(...paramIds),
          fc.integer({ min: -3, max: 3 }),
          fc.integer({ min: 1, max: horizon }),
          fc.nat({ max: horizon }),
          fc.nat({ max: 500 }),
        )
        .map(([target, value, start, extra, costCents]) => ({
          target,
          value,
          start,
          duration: 1 + (extra % (horizon - start + 1)),
          costCents,
        })),
      { maxLength: 3 },
    );
    return fc
      .tuple(
        fc.array(parameterDistribution, { minLength: nParams, maxLength: nParams }),
        fc.tuple(...exprs),
        fc.array(fc.integer({ min: -5, max: 5 }), { minLength: nodeIds.length, maxLength: nodeIds.length }),
        interventions,
      )
      .map(([dists, nodeExprs, initials, ivs]): ModelJson => {
        const variables: ModelJson[] = [
          ...paramIds.map((id, k) => ({
            id,
            type: "parameter",
            label: "Parameter " + id,
            unit: "u",
            source,
            distribution: dists[k],
          })),
          ...nodeIds.map((id, k) =>
            isState[k]
              ? { id, type: "state", label: "State " + id, unit: "u", source, initial: initials[k], expr: nodeExprs[k] }
              : { id, type: "derived", label: "Derived " + id, unit: "u", source, expr: nodeExprs[k] },
          ),
        ];
        return {
          schemaVersion: "1.0",
          id: "random_model",
          name: "Random model",
          timeStep: { value: 1, unit: "tick" },
          horizon,
          variables,
          interventions: ivs.map((iv, k) => ({ id: `i${k}`, label: `Intervention ${k}`, ...iv })),
          objectives: [
            { id: "goal", variable: nodeIds[nodeIds.length - 1], aggregate: "sum", direction: "minimize" },
          ],
          constraints: [],
        };
      });
  });

/** Sort keys for a deterministic shuffle: generate one nat per element, then `shuffle`. */
export const shuffleKeys = fc.array(fc.nat(), { minLength: 32, maxLength: 32 });

/** Return a copy of `items` reordered by `keys` (ties broken by original position). */
export function shuffle<T>(items: readonly T[], keys: readonly number[]): T[] {
  return items
    .map((item, index) => ({ item, index, key: keys[index % keys.length] }))
    .sort((a, b) => a.key - b.key || a.index - b.index)
    .map((entry) => entry.item);
}
