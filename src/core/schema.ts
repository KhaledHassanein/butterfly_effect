/**
 * Model schema validation with Zod, returning ValidatedModel.
 *
 * Maps Zod structural errors to E_SCHEMA with JSON paths. Semantic checks follow: id pattern,
 * duplicates, unknown references, prev-only-on-states, distribution validity, bounds, intervention
 * targets, overlapping same-parameter interventions in a model (accepted — conflicts are checked
 * per selection), stream collisions, unused variables. Fingerprint computed after semantic checks.
 */

import { z } from "zod";
import type { Model, Expr, Variable, Distribution, Intervention, Objective, Constraint } from "./types.ts";
import type { Result, Diagnostic } from "./errors.ts";
import { err, ok } from "./errors.ts";
import { LIMITS } from "./limits.ts";
import { topologicalOrder } from "./order.ts";
import { computeFingerprint } from "./fingerprint.ts";

/** Finite number within literal magnitude limit. */
const finiteNumber = z
  .number()
  .refine((n) => Number.isFinite(n), { message: "must be finite" })
  .refine((n) => Math.abs(n) <= LIMITS.LITERAL_MAX_MAGNITUDE, { message: "magnitude exceeds 1e15" });

/** Id pattern. */
const idPattern = /^[a-z][a-z0-9_]{0,63}$/;
const idSchema = z
  .string()
  .min(1)
  .max(LIMITS.ID_MAX_LENGTH)
  .refine((s) => idPattern.test(s), { message: "id must match ^[a-z][a-z0-9_]{0,63}$" });

/** Expression AST (recursive, op-based). */
const exprSchema: z.ZodType<Expr> = z.lazy(() =>
  z.discriminatedUnion("op", [
    z.object({ op: z.literal("lit"), value: finiteNumber }),
    z.object({ op: z.literal("ref"), id: idSchema }),
    z.object({ op: z.literal("prev"), id: idSchema }),
    z.object({ op: z.literal("time") }),
    z.object({ op: z.enum(["add", "mul"]), args: z.array(exprSchema).min(2) }),
    z.object({ op: z.enum(["sub", "div"]), args: z.tuple([exprSchema, exprSchema]) }),
    z.object({ op: z.enum(["min", "max"]), args: z.array(exprSchema).min(2) }),
    z.object({ op: z.literal("clamp"), args: z.tuple([exprSchema, exprSchema, exprSchema]) }),
    z.object({ op: z.enum(["lt", "le", "gt", "ge", "eq", "ne"]), args: z.tuple([exprSchema, exprSchema]) }),
    z.object({ op: z.literal("if"), args: z.tuple([exprSchema, exprSchema, exprSchema]) }),
  ]),
);

/** Distribution. */
const distributionSchema: z.ZodType<Distribution> = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("fixed"), value: finiteNumber }),
  z.object({ kind: z.literal("uniform"), min: finiteNumber, max: finiteNumber }),
  z.object({ kind: z.literal("triangular"), min: finiteNumber, mode: finiteNumber, max: finiteNumber }),
]);

/** Source metadata. */
const sourceSchema = z.object({
  kind: z.enum(["assumption", "data", "literature", "expert"]),
  note: z.string(),
});

/** Bounds. */
const boundsSchema = z.object({ min: z.number().optional(), max: z.number().optional() });

/** Variables: parameter, state, derived. */
const variableSchema: z.ZodType<Variable> = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("parameter"),
    id: idSchema,
    label: z.string(),
    unit: z.string(),
    description: z.string().optional(),
    source: sourceSchema,
    bounds: boundsSchema.optional(),
    distribution: distributionSchema,
  }),
  z.object({
    type: z.literal("state"),
    id: idSchema,
    label: z.string(),
    unit: z.string(),
    description: z.string().optional(),
    source: sourceSchema,
    bounds: boundsSchema.optional(),
    initial: finiteNumber,
    expr: exprSchema,
  }),
  z.object({
    type: z.literal("derived"),
    id: idSchema,
    label: z.string(),
    unit: z.string(),
    description: z.string().optional(),
    source: sourceSchema,
    bounds: boundsSchema.optional(),
    expr: exprSchema,
  }),
]);

/** Intervention. */
const interventionSchema: z.ZodType<Intervention> = z.object({
  id: idSchema,
  label: z.string(),
  target: idSchema,
  value: finiteNumber,
  start: z.number().int().min(1).optional(),
  duration: z.number().int().min(1).optional(),
  costCents: z.number().int().nonnegative(),
});

/** Objective. */
const objectiveSchema: z.ZodType<Objective> = z.object({
  id: idSchema,
  variable: idSchema,
  aggregate: z.enum(["final", "sum", "max", "mean"]),
  direction: z.enum(["minimize", "maximize"]),
});

/** Constraint. */
const constraintSchema: z.ZodType<Constraint> = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("budget"), maxCents: z.number().int().nonnegative() }),
  z.object({
    kind: z.literal("metricBound"),
    variable: idSchema,
    aggregate: z.enum(["final", "sum", "max", "mean"]),
    max: z.number().optional(),
    min: z.number().optional(),
  }),
]);

/** Top-level model. */
const modelSchema: z.ZodType<Model> = z.object({
  schemaVersion: z.literal("1.0"),
  id: idSchema,
  name: z.string(),
  timeStep: z.object({
    value: z.number().positive(),
    unit: z.enum(["second", "minute", "hour", "day", "week", "month", "tick"]),
  }),
  horizon: z.number().int().min(LIMITS.HORIZON_MIN).max(LIMITS.HORIZON_MAX),
  variables: z.array(variableSchema),
  interventions: z.array(interventionSchema),
  objectives: z.array(objectiveSchema),
  constraints: z.array(constraintSchema),
});

/** Opaque validated model with derived metadata. */
export interface ValidatedModel {
  readonly model: Readonly<Model>;
  readonly fingerprint: string;
  readonly order: readonly string[];
  readonly parameterIds: readonly string[];
  readonly stateIds: readonly string[];
  readonly interventionIds: readonly string[];
  readonly streamIds: Readonly<Record<string, number>>;
  readonly totalAstNodes: number;
  readonly diagnostics: readonly Diagnostic[];
  readonly __brand: "ValidatedModel";
}

/**
 * Parse model JSON text with size limit.
 * @throws On malformed JSON or size > 1 MB.
 */
export function parseModel(jsonText: string): Result<ValidatedModel> {
  if (jsonText.length > LIMITS.MODEL_JSON_BYTES) {
    return err("E_LIMIT_EXCEEDED", { limit: "modelJsonBytes", value: jsonText.length, max: LIMITS.MODEL_JSON_BYTES });
  }
  try {
    const parsed = JSON.parse(jsonText);
    return validateModel(parsed);
  } catch (e: unknown) {
    if (e instanceof SyntaxError) {
      return err("E_SCHEMA", { path: "/", message: "Invalid JSON: " + e.message });
    }
    throw e;
  }
}

/**
 * Validate model structure and semantics.
 * @param input - Arbitrary input (from JSON.parse or test fixture).
 * @returns ValidatedModel or error.
 */
export function validateModel(input: unknown): Result<ValidatedModel> {
  // 1. Structural schema
  const parseResult = modelSchema.safeParse(input);
  if (!parseResult.success) {
    const issue = parseResult.error.issues[0];
    return err("E_SCHEMA", {
      path: "/" + issue.path.join("/"),
      message: issue.message,
    });
  }
  const model = parseResult.data;

  // 2. Semantic checks
  const semanticResult = runSemanticChecks(model);
  if (!semanticResult.ok) {
    return semanticResult;
  }
  const { order, totalAstNodes, diagnostics } = semanticResult.value;

  // 3. Collect sorted id lists
  const parameterIds = model.variables.filter((v) => v.type === "parameter").map((v) => v.id).sort();
  const stateIds = model.variables.filter((v) => v.type === "state").map((v) => v.id).sort();
  const interventionIds = model.interventions.map((i) => i.id).sort();

  // 4. Stream ids (fnv1a32 of parameter id, checked in rng module)
  const streamIds: Record<string, number> = {};
  for (const v of model.variables) {
    if (v.type === "parameter") {
      streamIds[v.id] = fnv1a32(v.id);
    }
  }

  // Deep freeze the model (defensive copy happens below)
  const frozenModel = deepFreeze(structuredClone(model));

  // 5. Fingerprint
  const fingerprint = computeFingerprint(frozenModel);

  return ok({
    model: frozenModel,
    fingerprint,
    order,
    parameterIds,
    stateIds,
    interventionIds,
    streamIds,
    totalAstNodes,
    diagnostics,
    __brand: "ValidatedModel" as const,
  });
}

/**
 * Run semantic validation checks.
 */
function runSemanticChecks(
  model: Model,
): Result<{ order: readonly string[]; totalAstNodes: number; diagnostics: readonly Diagnostic[] }> {
  const diagnostics: Diagnostic[] = [];

  // Check limits
  if (model.variables.length > LIMITS.VARIABLES) {
    return err("E_LIMIT_EXCEEDED", { limit: "variables", value: model.variables.length, max: LIMITS.VARIABLES });
  }
  if (model.interventions.length > LIMITS.INTERVENTIONS) {
    return err("E_LIMIT_EXCEEDED", { limit: "interventions", value: model.interventions.length, max: LIMITS.INTERVENTIONS });
  }

  // Build id sets
  const variableIds = new Set<string>();
  const duplicateCheck = new Set<string>();
  for (const v of model.variables) {
    if (duplicateCheck.has(v.id)) {
      return err("E_DUPLICATE_ID", { id: v.id });
    }
    duplicateCheck.add(v.id);
    variableIds.add(v.id);
  }

  for (const i of model.interventions) {
    if (duplicateCheck.has(i.id)) {
      return err("E_DUPLICATE_ID", { id: i.id });
    }
    duplicateCheck.add(i.id);
  }

  // Build type maps
  const varTypeMap = new Map<string, "parameter" | "state" | "derived">();
  for (const v of model.variables) {
    varTypeMap.set(v.id, v.type);
  }

  // Check bounds consistency (must come before nominal value check)
  for (const v of model.variables) {
    if (v.bounds) {
      if (v.bounds.min !== undefined && !Number.isFinite(v.bounds.min)) {
        return err("E_INVALID_BOUNDS", { variable: v.id, bound: "min" });
      }
      if (v.bounds.max !== undefined && !Number.isFinite(v.bounds.max)) {
        return err("E_INVALID_BOUNDS", { variable: v.id, bound: "max" });
      }
      if (v.bounds.min !== undefined && v.bounds.max !== undefined && v.bounds.min > v.bounds.max) {
        return err("E_INVALID_BOUNDS", { variable: v.id });
      }
    }
  }

  // Check parameter bounds and distribution
  for (const v of model.variables) {
    if (v.type === "parameter") {
      const dist = v.distribution;
      if (dist.kind === "uniform") {
        if (dist.min >= dist.max) {
          return err("E_INVALID_DISTRIBUTION", { variable: v.id, reason: "uniform min >= max" });
        }
      } else if (dist.kind === "triangular") {
        if (dist.min >= dist.max) {
          return err("E_INVALID_DISTRIBUTION", { variable: v.id, reason: "triangular min >= max" });
        }
        if (dist.mode < dist.min || dist.mode > dist.max) {
          return err("E_INVALID_DISTRIBUTION", { variable: v.id, reason: "triangular mode outside [min, max]" });
        }
      }

      // Check if nominal value is in bounds
      const nominalValue = nominalOf(dist);
      if (v.bounds) {
        if (v.bounds.min !== undefined && nominalValue < v.bounds.min) {
          return err("E_PARAM_OUT_OF_BOUNDS", { variable: v.id, value: nominalValue, bound: "min" });
        }
        if (v.bounds.max !== undefined && nominalValue > v.bounds.max) {
          return err("E_PARAM_OUT_OF_BOUNDS", { variable: v.id, value: nominalValue, bound: "max" });
        }
      }

      // Check if distribution support is in bounds
      if (v.bounds) {
        if (dist.kind === "uniform" || dist.kind === "triangular") {
          if (v.bounds.min !== undefined && dist.min < v.bounds.min) {
            return err("E_INVALID_DISTRIBUTION", { variable: v.id, reason: "distribution min < bounds.min" });
          }
          if (v.bounds.max !== undefined && dist.max > v.bounds.max) {
            return err("E_INVALID_DISTRIBUTION", { variable: v.id, reason: "distribution max > bounds.max" });
          }
        }
      }
    }
  }

  // Walk all expressions and collect AST metadata
  let totalAstNodes = 0;
  for (const v of model.variables) {
    if (v.type === "state" || v.type === "derived") {
      const exprCheck = checkExpression(v.expr, v.id, variableIds, varTypeMap);
      if (!exprCheck.ok) {
        return exprCheck;
      }
      totalAstNodes += exprCheck.value.nodeCount;
      if (exprCheck.value.nodeCount > LIMITS.AST_NODES_PER_EXPR) {
        return err("E_LIMIT_EXCEEDED", {
          limit: "astNodesPerExpr",
          variable: v.id,
          value: exprCheck.value.nodeCount,
          max: LIMITS.AST_NODES_PER_EXPR,
        });
      }
      if (exprCheck.value.depth > LIMITS.AST_DEPTH) {
        return err("E_LIMIT_EXCEEDED", {
          limit: "astDepth",
          variable: v.id,
          value: exprCheck.value.depth,
          max: LIMITS.AST_DEPTH,
        });
      }
    }
  }

  if (totalAstNodes > LIMITS.TOTAL_AST_NODES) {
    return err("E_LIMIT_EXCEEDED", { limit: "totalAstNodes", value: totalAstNodes, max: LIMITS.TOTAL_AST_NODES });
  }

  // Check interventions
  for (const intervention of model.interventions) {
    if (!variableIds.has(intervention.target)) {
      return err("E_INTERVENTION_TARGET", { intervention: intervention.id, target: intervention.target, reason: "not found" });
    }
    const targetType = varTypeMap.get(intervention.target);
    if (targetType !== "parameter") {
      return err("E_INTERVENTION_TARGET", { intervention: intervention.id, target: intervention.target, reason: "not a parameter" });
    }

    // Window validation
    if (intervention.start !== undefined && (intervention.start < 1 || intervention.start > model.horizon)) {
      return err("E_INTERVENTION_WINDOW", { intervention: intervention.id, reason: "start out of range" });
    }
    if (intervention.duration !== undefined && intervention.duration < 1) {
      return err("E_INTERVENTION_WINDOW", { intervention: intervention.id, reason: "duration < 1" });
    }

    // Cost validation
    if (!Number.isSafeInteger(intervention.costCents) || intervention.costCents < 0) {
      return err("E_INVALID_COST", { intervention: intervention.id, cost: intervention.costCents });
    }

    // Value within bounds
    const targetVar = model.variables.find((v) => v.id === intervention.target);
    if (targetVar && targetVar.bounds) {
      if (targetVar.bounds.min !== undefined && intervention.value < targetVar.bounds.min) {
        return err("E_INTERVENTION_OUT_OF_BOUNDS", { intervention: intervention.id, value: intervention.value, bound: "min" });
      }
      if (targetVar.bounds.max !== undefined && intervention.value > targetVar.bounds.max) {
        return err("E_INTERVENTION_OUT_OF_BOUNDS", { intervention: intervention.id, value: intervention.value, bound: "max" });
      }
    }
  }

  // Stream collision check
  const streams = new Map<number, string>();
  for (const v of model.variables) {
    if (v.type === "parameter") {
      const hash = fnv1a32(v.id);
      if (streams.has(hash)) {
        return err("E_STREAM_COLLISION", { variable1: streams.get(hash)!, variable2: v.id });
      }
      streams.set(hash, v.id);
    }
  }

  // Build dependency graph and topological order
  const orderResult = topologicalOrder(model.variables);
  if (!orderResult.ok) {
    return orderResult;
  }
  const order = orderResult.value;

  // Unused variable check
  const usedVars = new Set<string>();
  for (const obj of model.objectives) {
    usedVars.add(obj.variable);
  }
  for (const v of model.variables) {
    if (v.type === "state" || v.type === "derived") {
      walkExpr(v.expr, (e) => {
        if ((e.op === "ref" || e.op === "prev") && "id" in e) {
          usedVars.add(e.id);
        }
      });
    }
  }
  for (const v of model.variables) {
    if (!usedVars.has(v.id)) {
      diagnostics.push({ code: "W_UNUSED_VARIABLE", variable: v.id, details: {} });
    }
  }

  return ok({ order, totalAstNodes, diagnostics });
}

/** Compute nominal value of a distribution. */
function nominalOf(dist: Distribution): number {
  if (dist.kind === "fixed") return dist.value;
  if (dist.kind === "uniform") return (dist.min + dist.max) / 2;
  return dist.mode; // triangular
}

/** Check expression validity: unknown refs, prev on non-states. */
function checkExpression(
  expr: Expr,
  variableId: string,
  variableIds: Set<string>,
  varTypeMap: Map<string, "parameter" | "state" | "derived">,
): Result<{ nodeCount: number; depth: number }> {
  let nodeCount = 0;
  let maxDepth = 0;

  function walk(e: Expr, depth: number): Result<void> {
    nodeCount++;
    maxDepth = Math.max(maxDepth, depth);

    if (e.op === "ref") {
      if (!variableIds.has(e.id)) {
        return err("E_UNKNOWN_REF", { variable: variableId, ref: e.id, path: "/" });
      }
    } else if (e.op === "prev") {
      if (!variableIds.has(e.id)) {
        return err("E_UNKNOWN_REF", { variable: variableId, ref: e.id, path: "/" });
      }
      const targetType = varTypeMap.get(e.id);
      if (targetType !== "state") {
        return err("E_PREV_NOT_STATE", { variable: variableId, ref: e.id });
      }
    } else if ("args" in e) {
      for (const arg of e.args) {
        const result = walk(arg, depth + 1);
        if (!result.ok) return result;
      }
    }

    return ok(undefined);
  }

  const result = walk(expr, 1);
  if (!result.ok) return result;

  return ok({ nodeCount, depth: maxDepth });
}

/** Walk expression tree and call visitor on each node. */
function walkExpr(expr: Expr, visitor: (e: Expr) => void): void {
  visitor(expr);
  if ("args" in expr) {
    for (const arg of expr.args) {
      walkExpr(arg, visitor);
    }
  }
}

/** FNV-1a 32-bit hash (from ST §1.3). */
function fnv1a32(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Deep freeze an object recursively (defensive immutability). */
function deepFreeze<T>(obj: T): T {
  if (obj === null || typeof obj !== "object") return obj;
  Object.freeze(obj);
  for (const value of Object.values(obj)) {
    deepFreeze(value);
  }
  return obj;
}
