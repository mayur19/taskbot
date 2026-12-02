import { test } from "node:test";
import assert from "node:assert/strict";
import { MemoryQueue } from "../src/queue/memory.js";
import { JournalQueue } from "../src/queue/journal.js";
import { SCENARIOS } from "../src/crash/scenarios.js";
import { runScenario } from "../src/crash/sim.js";

const byId = (id: string) => {
  const s = SCENARIOS.find((x) => x.id === id);
  assert.ok(s, id);
  return s;
};

test("fault-free scenarios pass on the naive queue", () => {
  assert.equal(runScenario(byId("C01"), () => new MemoryQueue()).outcome, "pass");
  assert.equal(runScenario(byId("C02"), () => new MemoryQueue()).outcome, "pass");
});

test("the naive queue loses jobs when a robot dies", () => {
  const r = runScenario(byId("C03"), () => new MemoryQueue());
  assert.equal(r.outcome, "fail");
  assert.ok(r.lost > 0);
});

test("the naive queue loses everything in a crash", () => {
  const r = runScenario(byId("C06"), () => new MemoryQueue());
  assert.equal(r.outcome, "fail");
});

test("unsupported faults are reported as blocked, not passed", () => {
  assert.equal(runScenario(byId("C11"), () => new MemoryQueue()).outcome, "blocked");
});

test("journal queue is not built yet", () => {
  const r = runScenario(byId("C01"), () => new JournalQueue({ dir: "unused", groupCommitMs: 1, snapshotEvery: 10 }));
  assert.equal(r.outcome, "blocked");
  assert.match(r.violations[0] ?? "", /TB-401/);
});

test("scenario ids are unique and every scenario names a task", () => {
  assert.equal(new Set(SCENARIOS.map((s) => s.id)).size, SCENARIOS.length);
  for (const s of SCENARIOS) assert.match(s.task, /^TB-\d{3}$/);
});
