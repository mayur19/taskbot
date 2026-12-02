import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateWorkflow } from "../src/workflow/format.js";

const sample = JSON.parse(readFileSync(new URL("../../fixtures/workflows/sign-in-and-export.json", import.meta.url), "utf8"));

test("sample workflow is valid", () => {
  assert.deepEqual(validateWorkflow(sample), []);
});

test("unknown targets, kinds and unbounded loops are rejected", () => {
  const bad = structuredClone(sample);
  bad.steps.push({ kind: "click", at: { target: "nope" } });
  bad.steps.push({ kind: "teleport" });
  bad.steps.push({ kind: "while", condition: "true", body: [] });
  bad.steps.push({ kind: "call", workflow: "missing" });
  const issues = validateWorkflow(bad).map((i) => i.message);
  assert.ok(issues.some((m) => m.includes("unknown target nope")));
  assert.ok(issues.some((m) => m.includes("unknown step kind teleport")));
  assert.ok(issues.some((m) => m.includes("maxIterations")));
  assert.ok(issues.some((m) => m.includes("unknown sub-workflow missing")));
});

test("duplicate variables are rejected", () => {
  const bad = structuredClone(sample);
  bad.variables.push({ name: "email", type: "string" });
  assert.ok(validateWorkflow(bad).some((i) => i.message.includes("duplicate variable email")));
});
