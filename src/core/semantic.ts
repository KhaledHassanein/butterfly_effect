/**
 * Semantic validation of a structurally valid model: the value rules of MS §5.2.
 *
 * What: every check here returns one stable error code with a structured payload. The checks run
 * in a fixed order (document, variables, expressions, interventions, objectives and constraints,
 * streams, evaluation order), so the same bad model always reports the same first error.
 *
 * Why separate from the structural schema: shape errors are all `E_SCHEMA`, while value errors
 * each have their own code that the interface translates into a specific message.
 *
 * Path convention: semantic errors name things by id (`/variables/backlog/expr/args/1`), because
 * ids are what the person sees; structural errors use array positions because an id may not
 * exist yet.
 */

import type { Model, Variable, Objective, Constraint } from "./types.ts";
import type { StructuredModel } from "./structure.ts";
import type { Result, Diagnostic } from "./errors.ts";
import { err, ok } from "./errors.ts";
import { LIMITS } from "./limits.ts";
import { controlCharacterIndex, directionalControlIndex } from "./text.ts";
import { nominalValue } from "./distributions.ts";
import { fnv1a32 } from "./rng.ts";
import { topologicalOrder } from "./order.ts";
import { walkRefs } from "./expr.ts";
import { checkExpressions } from "./semantic-expr.ts";
import { checkInterventions } from "./semantic-interventions.ts";

/** Id pattern shared by variables, interventions, objectives and the model itself. */
const ID_PATTERN = /^[a-z][a-z0-9_]{0,63}$/;

/** What the semantic pass derives besides accepting the model. */
export interface SemanticFacts {
  readonly model: Model;
  readonly order: readonly string[];
  readonly totalAstNodes: number;
  readonly streamIds: Readonly<Record<string, number>>;
  readonly diagnostics: readonly Diagnostic[];
}

/** Return `E_INVALID_ID` unless the id matches the pattern. */
export function checkId(id: string, path: string): Result<void> {
  return ID_PATTERN.test(id) ? ok(undefined) : err("E_INVALID_ID", { id, path });
}

/** Return `E_LIMIT_EXCEEDED` when a model number is larger than the literal magnitude limit. */
export function checkMagnitude(value: number, path: string): Result<void> {
  return Math.abs(value) <= LIMITS.LITERAL_MAX_MAGNITUDE
    ? ok(undefined)
    : err("E_LIMIT_EXCEEDED", { limit: "literalMagnitude", path, value, max: LIMITS.LITERAL_MAX_MAGNITUDE });
}

/** Screen one piece of display text for length and control characters. */
function checkText(text: string, path: string, multiLine: boolean): Result<void> {
  const max = multiLine ? LIMITS.NOTE_MAX_LENGTH : LIMITS.LABEL_MAX_LENGTH;
  if (text.length > max) return err("E_LIMIT_EXCEEDED", { limit: "textLength", path, value: text.length, max });
  if (controlCharacterIndex(text, multiLine) !== -1) return err("E_SCHEMA", { path, reason: "controlCharacter" });
  if (directionalControlIndex(text) !== -1) return err("E_SCHEMA", { path, reason: "directionalControl" });
  return ok(undefined);
}

/** Document-level rules: version, id, name, time step, horizon and count limits. */
function checkDocument(model: StructuredModel): Result<void> {
  if (model.schemaVersion !== "1.0") return err("E_SCHEMA_VERSION", { found: model.schemaVersion });

  const idCheck = checkId(model.id, "/id");
  if (!idCheck.ok) return idCheck;
  const nameCheck = checkText(model.name, "/name", false);
  if (!nameCheck.ok) return nameCheck;

  if (!(model.timeStep.value > 0)) return err("E_SCHEMA", { path: "/timeStep/value", reason: "notPositive" });

  if (!Number.isInteger(model.horizon) || model.horizon < LIMITS.HORIZON_MIN) {
    return err("E_SCHEMA", { path: "/horizon", reason: "notPositiveInteger" });
  }
  if (model.horizon > LIMITS.HORIZON_MAX) {
    return err("E_LIMIT_EXCEEDED", { limit: "horizon", value: model.horizon, max: LIMITS.HORIZON_MAX });
  }
  if (model.variables.length > LIMITS.VARIABLES) {
    return err("E_LIMIT_EXCEEDED", { limit: "variables", value: model.variables.length, max: LIMITS.VARIABLES });
  }
  if (model.interventions.length > LIMITS.INTERVENTIONS) {
    return err("E_LIMIT_EXCEEDED", {
      limit: "interventions",
      value: model.interventions.length,
      max: LIMITS.INTERVENTIONS,
    });
  }
  if (model.objectives.length > LIMITS.OBJECTIVES) {
    return err("E_LIMIT_EXCEEDED", { limit: "objectives", value: model.objectives.length, max: LIMITS.OBJECTIVES });
  }
  if (model.constraints.length > LIMITS.CONSTRAINTS) {
    return err("E_LIMIT_EXCEEDED", { limit: "constraints", value: model.constraints.length, max: LIMITS.CONSTRAINTS });
  }
  return ok(undefined);
}

/** Bounds must be ordered (finiteness was established by the input scan). */
function checkBounds(v: Variable): Result<void> {
  const { min, max } = v.bounds ?? {};
  if (min !== undefined && max !== undefined && min > max) return err("E_INVALID_BOUNDS", { variable: v.id });
  return ok(undefined);
}

/** Distribution shape (F17), magnitude, nominal value and support inside the declared bounds. */
function checkParameter(v: Variable & { type: "parameter" }): Result<void> {
  const dist = v.distribution;
  const base = `/variables/${v.id}/distribution`;
  const numbers: readonly (readonly [string, number])[] =
    dist.kind === "fixed"
      ? [["value", dist.value]]
      : dist.kind === "uniform"
        ? [["min", dist.min], ["max", dist.max]]
        : [["min", dist.min], ["mode", dist.mode], ["max", dist.max]];
  for (const [key, value] of numbers) {
    const magnitude = checkMagnitude(value, `${base}/${key}`);
    if (!magnitude.ok) return magnitude;
  }

  if (dist.kind !== "fixed" && dist.min >= dist.max) {
    return err("E_INVALID_DISTRIBUTION", { variable: v.id, reason: "minNotBelowMax" });
  }
  if (dist.kind === "triangular" && (dist.mode < dist.min || dist.mode > dist.max)) {
    return err("E_INVALID_DISTRIBUTION", { variable: v.id, reason: "modeOutsideRange" });
  }

  const { min, max } = v.bounds ?? {};
  const nominal = nominalValue(dist);
  if (min !== undefined && nominal < min) {
    return err("E_PARAM_OUT_OF_BOUNDS", { variable: v.id, value: nominal, bound: "min" });
  }
  if (max !== undefined && nominal > max) {
    return err("E_PARAM_OUT_OF_BOUNDS", { variable: v.id, value: nominal, bound: "max" });
  }
  if (dist.kind !== "fixed") {
    if (min !== undefined && dist.min < min) {
      return err("E_INVALID_DISTRIBUTION", { variable: v.id, reason: "supportBelowBounds" });
    }
    if (max !== undefined && dist.max > max) {
      return err("E_INVALID_DISTRIBUTION", { variable: v.id, reason: "supportAboveBounds" });
    }
  }
  return ok(undefined);
}

/** Ids, text, uniqueness, bounds and parameter rules for every variable. */
function checkVariables(model: Model, declared: Set<string>): Result<void> {
  for (const v of model.variables) {
    const base = `/variables/${v.id}`;
    const checks = [
      checkId(v.id, base + "/id"),
      checkText(v.label, base + "/label", false),
      checkText(v.unit, base + "/unit", false),
      checkText(v.description ?? "", base + "/description", true),
      checkText(v.source.note, base + "/source/note", true),
    ];
    for (const check of checks) if (!check.ok) return check;

    if (declared.has(v.id)) return err("E_DUPLICATE_ID", { id: v.id });
    declared.add(v.id);

    const bounds = checkBounds(v);
    if (!bounds.ok) return bounds;
    if (v.type === "parameter") {
      const parameter = checkParameter(v);
      if (!parameter.ok) return parameter;
    } else if (v.type === "state") {
      const magnitude = checkMagnitude(v.initial, base + "/initial");
      if (!magnitude.ok) return magnitude;
    }
  }
  return ok(undefined);
}

/**
 * Objectives and constraints must point at real variables. Without this an objective on a
 * misspelt variable used to load and report 0, a number computed from nothing (audit D4).
 */
function checkObjectives(
  objectives: readonly Objective[],
  constraints: readonly Constraint[],
  variableIds: ReadonlySet<string>,
): Result<void> {
  const seen = new Set<string>();
  for (const objective of objectives) {
    const base = `/objectives/${objective.id}`;
    const idCheck = checkId(objective.id, base + "/id");
    if (!idCheck.ok) return idCheck;
    if (seen.has(objective.id)) return err("E_DUPLICATE_ID", { id: objective.id });
    seen.add(objective.id);
    if (!variableIds.has(objective.variable)) {
      return err("E_UNKNOWN_REF", { objective: objective.id, ref: objective.variable, path: base + "/variable" });
    }
  }

  for (let i = 0; i < constraints.length; i++) {
    const constraint = constraints[i];
    const base = `/constraints/${i}`;
    if (constraint.kind === "budget") {
      if (!Number.isSafeInteger(constraint.maxCents) || constraint.maxCents < 0) {
        return err("E_INVALID_BUDGET", { path: base + "/maxCents", value: constraint.maxCents });
      }
      continue;
    }
    if (!variableIds.has(constraint.variable)) {
      return err("E_UNKNOWN_REF", { constraint: i, ref: constraint.variable, path: base + "/variable" });
    }
    if (constraint.min !== undefined && constraint.max !== undefined && constraint.min > constraint.max) {
      return err("E_INVALID_BOUNDS", { constraint: i, path: base });
    }
  }
  return ok(undefined);
}

/** Stream ids for the random streams; two parameters must never share one (ST §1.4). */
function deriveStreams(model: Model): Result<Readonly<Record<string, number>>> {
  const owners = new Map<number, string>();
  const streamIds: Record<string, number> = {};
  for (const v of model.variables) {
    if (v.type !== "parameter") continue;
    const stream = fnv1a32(v.id);
    const other = owners.get(stream);
    if (other !== undefined) return err("E_STREAM_COLLISION", { variable1: other, variable2: v.id });
    owners.set(stream, v.id);
    streamIds[v.id] = stream;
  }
  return ok(streamIds);
}

/** Variables read by nothing and named by no objective or constraint get a warning. */
function unusedVariables(model: Model): Diagnostic[] {
  const used = new Set<string>();
  for (const objective of model.objectives) used.add(objective.variable);
  for (const constraint of model.constraints) {
    if (constraint.kind === "metricBound") used.add(constraint.variable);
  }
  for (const v of model.variables) {
    if (v.type === "parameter") continue;
    for (const ref of walkRefs(v.expr)) used.add(ref.id);
  }
  return model.variables
    .filter((v) => !used.has(v.id))
    .map((v) => ({ code: "W_UNUSED_VARIABLE" as const, variable: v.id, details: {} }));
}

/**
 * Run every semantic check on a structurally valid model.
 *
 * @param structured - Output of `parseStructure`.
 * @returns The typed model with its evaluation order, node count, stream ids and load warnings.
 *   Fails with the first applicable MS §5.2 load code: `E_SCHEMA_VERSION`, `E_INVALID_ID`,
 *   `E_DUPLICATE_ID`, `E_UNKNOWN_REF`, `E_PREV_NOT_STATE`, `E_CYCLE`, `E_INVALID_BOUNDS`,
 *   `E_INVALID_DISTRIBUTION`, `E_PARAM_OUT_OF_BOUNDS`, `E_LIMIT_EXCEEDED`, `E_INTERVENTION_TARGET`,
 *   `E_INTERVENTION_WINDOW`, `E_INTERVENTION_OUT_OF_BOUNDS`, `E_INVALID_COST`, `E_INVALID_BUDGET`,
 *   `E_STREAM_COLLISION`, or `E_SCHEMA` for a value with no dedicated code. Never throws.
 */
export function checkSemantics(structured: StructuredModel): Result<SemanticFacts> {
  const header = checkDocument(structured);
  if (!header.ok) return header;
  const model = structured as Model;

  const declared = new Set<string>();
  const variables = checkVariables(model, declared);
  if (!variables.ok) return variables;
  const variableIds: ReadonlySet<string> = new Set(declared);

  const expressions = checkExpressions(model);
  if (!expressions.ok) return expressions;

  // Interventions share the id namespace with variables, so `declared` carries on.
  const interventions = checkInterventions(model, declared, checkId, checkText, checkMagnitude);
  if (!interventions.ok) return interventions;

  const objectives = checkObjectives(model.objectives, model.constraints, variableIds);
  if (!objectives.ok) return objectives;

  const streams = deriveStreams(model);
  if (!streams.ok) return streams;

  const order = topologicalOrder(model.variables);
  if (!order.ok) return order;

  return ok({
    model,
    order: order.value,
    totalAstNodes: expressions.value,
    streamIds: streams.value,
    diagnostics: unusedVariables(model),
  });
}
