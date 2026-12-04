/**
 * Structural schema of a model document (MS §11), expressed with Zod.
 *
 * What: checks shape only: which keys exist, which are required, and the JSON type of each. Every
 * object is strict, so a misspelt optional key (for example `duraton`) is refused instead of being
 * silently dropped and changing the results (integration audit D5).
 *
 * Why shape only: value rules (id pattern, cost, window, magnitude, version) have their own stable
 * error codes in MS §5.2. They are checked afterwards in `semantic.ts`, so a bad cost is reported
 * as `E_INVALID_COST` and not as a generic `E_SCHEMA` (audit D7). No prose leaves this module: a
 * failure carries a `reason` key and structured fields, never an English sentence (audit D8).
 */

import { z } from "zod";
import type { Model, Expr, Variable, Distribution, Intervention, Objective, Constraint } from "./types.ts";
import type { Result } from "./errors.ts";
import { err, ok } from "./errors.ts";

const aggregate = z.enum(["final", "sum", "max", "mean"]);

/** Expression AST (recursive, `op`-tagged). Recursion depth is bounded by `scanInput`. */
const exprSchema: z.ZodType<Expr> = z.lazy(() =>
  z.discriminatedUnion("op", [
    z.strictObject({ op: z.literal("lit"), value: z.number() }),
    z.strictObject({ op: z.literal("ref"), id: z.string() }),
    z.strictObject({ op: z.literal("prev"), id: z.string() }),
    z.strictObject({ op: z.literal("time") }),
    z.strictObject({ op: z.enum(["add", "mul"]), args: z.array(exprSchema).min(2) }),
    z.strictObject({ op: z.enum(["sub", "div"]), args: z.tuple([exprSchema, exprSchema]) }),
    z.strictObject({ op: z.enum(["min", "max"]), args: z.array(exprSchema).min(2) }),
    z.strictObject({ op: z.literal("clamp"), args: z.tuple([exprSchema, exprSchema, exprSchema]) }),
    z.strictObject({
      op: z.enum(["lt", "le", "gt", "ge", "eq", "ne"]),
      args: z.tuple([exprSchema, exprSchema]),
    }),
    z.strictObject({ op: z.literal("if"), args: z.tuple([exprSchema, exprSchema, exprSchema]) }),
  ]),
);

const distributionSchema: z.ZodType<Distribution> = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("fixed"), value: z.number() }),
  z.strictObject({ kind: z.literal("uniform"), min: z.number(), max: z.number() }),
  z.strictObject({ kind: z.literal("triangular"), min: z.number(), mode: z.number(), max: z.number() }),
]);

/** Fields every variable carries. */
const variableBase = {
  id: z.string(),
  label: z.string(),
  unit: z.string(),
  description: z.string().optional(),
  source: z.strictObject({
    kind: z.enum(["assumption", "data", "literature", "expert"]),
    note: z.string(),
  }),
  bounds: z.strictObject({ min: z.number().optional(), max: z.number().optional() }).optional(),
};

const variableSchema: z.ZodType<Variable> = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("parameter"), ...variableBase, distribution: distributionSchema }),
  z.strictObject({ type: z.literal("state"), ...variableBase, initial: z.number(), expr: exprSchema }),
  z.strictObject({ type: z.literal("derived"), ...variableBase, expr: exprSchema }),
]);

const interventionSchema: z.ZodType<Intervention> = z.strictObject({
  id: z.string(),
  label: z.string(),
  target: z.string(),
  value: z.number(),
  start: z.number().optional(),
  duration: z.number().optional(),
  costCents: z.number(),
});

const objectiveSchema: z.ZodType<Objective> = z.strictObject({
  id: z.string(),
  variable: z.string(),
  aggregate,
  direction: z.enum(["minimize", "maximize"]),
});

const constraintSchema: z.ZodType<Constraint> = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("budget"), maxCents: z.number() }),
  z.strictObject({
    kind: z.literal("metricBound"),
    variable: z.string(),
    aggregate,
    max: z.number().optional(),
    min: z.number().optional(),
  }),
]);

/** Shape of the document before the version value is checked. */
const modelSchema = z.strictObject({
  schemaVersion: z.string(),
  id: z.string(),
  name: z.string(),
  timeStep: z.strictObject({
    value: z.number(),
    unit: z.enum(["second", "minute", "hour", "day", "week", "month", "tick"]),
  }),
  horizon: z.number(),
  variables: z.array(variableSchema),
  interventions: z.array(interventionSchema),
  objectives: z.array(objectiveSchema),
  constraints: z.array(constraintSchema),
});

/** A model whose shape is right but whose values (including the version) are not yet checked. */
export type StructuredModel = Omit<Model, "schemaVersion"> & { readonly schemaVersion: string };

/**
 * Check the shape of a model document.
 *
 * @param input - A value already accepted by `scanInput` (bounded depth, plain JSON data).
 * @returns The typed document, or `E_SCHEMA` with `path` (array positions as indices, e.g.
 *   `/variables/3/expr/args/1`), a machine-readable `reason` (the Zod issue code, e.g.
 *   `invalid_type`, `unrecognized_keys`, `invalid_union`) and, when known, `expected` and `keys`.
 */
export function parseStructure(input: unknown): Result<StructuredModel> {
  const parsed = modelSchema.safeParse(input);
  if (parsed.success) return ok(parsed.data as StructuredModel);

  const issue = parsed.error.issues[0] as unknown as Record<string, unknown>;
  const details: Record<string, unknown> = {
    path: "/" + (issue.path as readonly PropertyKey[]).map(String).join("/"),
    reason: typeof issue.code === "string" ? issue.code : "invalid",
  };
  if (typeof issue.expected === "string") details.expected = issue.expected;
  if (Array.isArray(issue.keys)) details.keys = issue.keys.map(String);
  return err("E_SCHEMA", details);
}
