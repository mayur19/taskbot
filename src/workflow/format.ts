import { Fingerprint } from "../fingerprint/model.js";

/**
 * Workflow document format, version 1 (SPEC §8). A workflow is JSON: a list
 * of steps, a set of named targets (each a recorded fingerprint), declared
 * variables, and optional sub-workflows. Expressions use the small language
 * in SPEC §8.4, written as strings and parsed by the interpreter (TB-503).
 */
export const WORKFLOW_VERSION = 1;

export type Expr = string;

export interface TargetRef {
  target: string;
}

export type Step =
  | { kind: "open"; url: Expr }
  | { kind: "click"; at: TargetRef; button?: "left" | "right" | "middle"; count?: number }
  | { kind: "type"; at: TargetRef; text: Expr; clear?: boolean }
  | { kind: "select"; at: TargetRef; value: Expr }
  | { kind: "press"; key: string }
  | { kind: "waitFor"; at?: TargetRef; condition?: Expr; timeoutMs?: number }
  | { kind: "extract"; at: TargetRef; into: string; what: "text" | "value" | "attribute" | "table"; attribute?: string }
  | { kind: "set"; name: string; value: Expr }
  | { kind: "if"; condition: Expr; then: Step[]; else?: Step[] }
  | { kind: "forEach"; items: Expr; as: string; body: Step[]; maxIterations?: number }
  | { kind: "while"; condition: Expr; body: Step[]; maxIterations: number }
  | { kind: "assert"; condition: Expr; message?: string }
  | { kind: "call"; workflow: string; args?: Record<string, Expr>; into?: string }
  | { kind: "try"; body: Step[]; catch: Step[]; retries?: number }
  | { kind: "screenshot"; name: Expr };

export interface VariableDecl {
  name: string;
  type: "string" | "number" | "boolean" | "list" | "record" | "table";
  input?: boolean;
  default?: unknown;
}

export interface Workflow {
  version: number;
  name: string;
  description?: string;
  variables: VariableDecl[];
  targets: Record<string, Fingerprint>;
  steps: Step[];
  subWorkflows?: Record<string, Workflow>;
}

export interface ValidationIssue {
  path: string;
  message: string;
}

const STEP_KINDS = new Set(["open", "click", "type", "select", "press", "waitFor", "extract", "set", "if", "forEach", "while", "assert", "call", "try", "screenshot"]);
const NAME_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

/**
 * Structural validation: shapes, names, target references, declared
 * variables. Expression type checking is TB-504.
 */
export function validateWorkflow(input: unknown): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (typeof input !== "object" || input === null) return [{ path: "$", message: "workflow must be an object" }];
  const wf = input as Partial<Workflow>;
  if (wf.version !== WORKFLOW_VERSION) issues.push({ path: "$.version", message: `expected version ${WORKFLOW_VERSION}` });
  if (typeof wf.name !== "string" || wf.name.length === 0) issues.push({ path: "$.name", message: "name is required" });
  const targets = wf.targets && typeof wf.targets === "object" ? wf.targets : {};
  if (!wf.targets) issues.push({ path: "$.targets", message: "targets object is required" });
  const declared = new Set<string>();
  if (!Array.isArray(wf.variables)) issues.push({ path: "$.variables", message: "variables must be a list" });
  else {
    wf.variables.forEach((v, i) => {
      if (!v || typeof v.name !== "string" || !NAME_RE.test(v.name)) issues.push({ path: `$.variables[${i}]`, message: "invalid variable name" });
      else if (declared.has(v.name)) issues.push({ path: `$.variables[${i}]`, message: `duplicate variable ${v.name}` });
      else declared.add(v.name);
    });
  }
  const subs = new Set(Object.keys(wf.subWorkflows ?? {}));
  if (!Array.isArray(wf.steps)) issues.push({ path: "$.steps", message: "steps must be a list" });
  else checkSteps(wf.steps, "$.steps", new Set(declared), targets, subs, issues);
  return issues;
}

function checkSteps(steps: unknown[], path: string, scope: Set<string>, targets: Record<string, unknown>, subs: Set<string>, issues: ValidationIssue[]): void {
  steps.forEach((raw, i) => {
    const p = `${path}[${i}]`;
    if (typeof raw !== "object" || raw === null) {
      issues.push({ path: p, message: "step must be an object" });
      return;
    }
    const step = raw as Record<string, unknown>;
    const kind = step.kind;
    if (typeof kind !== "string" || !STEP_KINDS.has(kind)) {
      issues.push({ path: p, message: `unknown step kind ${String(kind)}` });
      return;
    }
    const at = step.at as TargetRef | undefined;
    if (["click", "type", "select", "extract"].includes(kind) && (!at || typeof at.target !== "string")) {
      issues.push({ path: `${p}.at`, message: "target reference required" });
    }
    if (at && typeof at.target === "string" && !(at.target in targets)) {
      issues.push({ path: `${p}.at`, message: `unknown target ${at.target}` });
    }
    if (kind === "extract" || kind === "set") {
      const name = (kind === "extract" ? step.into : step.name) as unknown;
      if (typeof name !== "string" || !NAME_RE.test(name)) issues.push({ path: p, message: "invalid variable name" });
      else scope.add(name);
    }
    if (kind === "while" && (typeof step.maxIterations !== "number" || step.maxIterations < 1)) {
      issues.push({ path: `${p}.maxIterations`, message: "while loops need a positive maxIterations" });
    }
    if (kind === "call" && (typeof step.workflow !== "string" || !subs.has(step.workflow))) {
      issues.push({ path: `${p}.workflow`, message: `unknown sub-workflow ${String(step.workflow)}` });
    }
    for (const key of ["then", "else", "body", "catch"]) {
      const block = step[key];
      if (block === undefined) continue;
      if (!Array.isArray(block)) {
        issues.push({ path: `${p}.${key}`, message: "must be a list of steps" });
        continue;
      }
      const inner = new Set(scope);
      if (kind === "forEach" && typeof step.as === "string") inner.add(step.as);
      checkSteps(block, `${p}.${key}`, inner, targets, subs, issues);
    }
  });
}
