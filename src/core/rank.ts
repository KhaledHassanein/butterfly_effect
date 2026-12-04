/**
 * Ranking and Pareto frontier for the optimiser (F28, F30; OPT §3, §4).
 *
 * What: turns an objective value into an integer score key, orders candidates by an explicit total
 * order, and extracts the cost/objective frontier.
 *
 * Why quantise: "equal within a tolerance" is not transitive, so sorting with it can depend on the
 * sort algorithm. Rounding each objective once to an integer key `round(J / 1e-6)` gives a genuine
 * total order (OPT §3.2), so 0.1 + 0.2 and 0.3 tie and the ranking is reproducible everywhere.
 * Ids are compared by code unit, never by locale.
 */

import type { Result } from "./errors.ts";
import { err, ok } from "./errors.ts";
import { codeUnitCompare } from "./text.ts";

/** Objective resolution used by the score key, in objective units (F28, OPT §3.1). */
export const OBJECTIVE_RESOLUTION = 1e-6;

/** One cost/objective frontier point (design §3.6, verbatim). */
export interface ParetoPoint {
  index: number;
  costCents: number;
  objective: number;
  equivalents: readonly number[];
}

/** The fields the total order reads. */
export interface RankKey {
  readonly scoreKey: number;
  readonly costCents: number;
  readonly interventionIds: readonly string[];
}

/** A ranked candidate: its order key plus its index and unrounded objective. */
export interface RankedItem extends RankKey {
  readonly index: number;
  readonly objective: number;
}

/**
 * Quantise an objective to its sign-normalised integer key (lower is always better).
 *
 * @param objective - J (finite).
 * @param direction - "minimize" keeps the sign; "maximize" negates the rounded value.
 * @returns `round(J / 1e-6)`, negated for maximise, never -0. Fails with `E_OBJECTIVE_SCALE`
 *   (`objective`, `resolution`) when the rounded value is not a safe integer, because comparing
 *   such keys would be imprecise (OPT §3.2).
 */
export function quantizeObjective(objective: number, direction: "minimize" | "maximize"): Result<number> {
  const q = Math.round(objective / OBJECTIVE_RESOLUTION);
  if (!Number.isSafeInteger(q)) return err("E_OBJECTIVE_SCALE", { objective, resolution: OBJECTIVE_RESOLUTION });
  // Adding 0 turns -0 into 0 so deep equality never sees a signed zero.
  return ok((direction === "maximize" ? -q : q) + 0);
}

/**
 * The total order of F28: smaller score key, then lower cost, then fewer interventions, then the
 * sorted id list by code units with a shorter prefix first.
 *
 * @param a - First candidate (its ids sorted). @param b - Second candidate.
 * @returns Negative when `a` ranks first, positive when `b` does, 0 only for identical keys and
 *   id lists (never for two distinct candidates).
 */
export function compareCandidates(a: RankKey, b: RankKey): number {
  if (a.scoreKey !== b.scoreKey) return a.scoreKey < b.scoreKey ? -1 : 1;
  if (a.costCents !== b.costCents) return a.costCents < b.costCents ? -1 : 1;
  const la = a.interventionIds.length;
  const lb = b.interventionIds.length;
  if (la !== lb) return la - lb;
  for (let k = 0; k < la; k++) {
    const c = codeUnitCompare(a.interventionIds[k], b.interventionIds[k]);
    if (c !== 0) return c;
  }
  return 0;
}

/**
 * Rank feasible candidates.
 *
 * @param items - Feasible candidates in any order.
 * @returns Their indices, best first, by `compareCandidates`.
 */
export function rankCandidates(items: readonly RankedItem[]): number[] {
  return [...items].sort(compareCandidates).map((item) => item.index);
}

/**
 * Cost/objective Pareto frontier by sort then sweep (OPT §4.2).
 *
 * @param items - Feasible candidates in any order.
 * @returns Points with cost strictly increasing and score strictly improving. Candidates with the
 *   same cost and score key as a point are listed in its `equivalents`, in total order; the point
 *   itself is the total-order winner among them.
 */
export function paretoFrontier(items: readonly RankedItem[]): ParetoPoint[] {
  const sorted = [...items].sort((a, b) => a.costCents - b.costCents || compareCandidates(a, b));
  const frontier: { point: ParetoPoint; scoreKey: number; equivalents: number[] }[] = [];
  let best = Number.POSITIVE_INFINITY;
  for (const c of sorted) {
    if (c.scoreKey < best) {
      const equivalents: number[] = [];
      frontier.push({
        point: { index: c.index, costCents: c.costCents, objective: c.objective, equivalents },
        scoreKey: c.scoreKey,
        equivalents,
      });
      best = c.scoreKey;
    } else {
      const last = frontier[frontier.length - 1];
      if (last !== undefined && c.costCents === last.point.costCents && c.scoreKey === last.scoreKey) {
        last.equivalents.push(c.index);
      }
    }
  }
  return frontier.map((f) => f.point);
}
