import { test } from "node:test";
import assert from "node:assert/strict";
import { generatePage } from "../src/gen/pages.js";
import { MUTATIONS, availableMutations, mutate } from "../src/gen/mutate.js";
import { cloneTree, findByTruth } from "../src/dom/node.js";
import { serializeDocument } from "../src/dom/serialize.js";
import { Rng } from "../src/util/rng.js";
import { isNotImplemented } from "../src/util/notimpl.js";

test("rng is deterministic per seed", () => {
  const a = new Rng(42);
  const b = new Rng(42);
  for (let i = 0; i < 100; i++) assert.equal(a.u32(), b.u32());
  assert.notEqual(new Rng(1).u32(), new Rng(2).u32());
});

test("pages are a pure function of seed and index", () => {
  for (let i = 0; i < 20; i++) {
    assert.equal(serializeDocument(generatePage(9, i).root), serializeDocument(generatePage(9, i).root));
  }
  assert.notEqual(serializeDocument(generatePage(9, 0).root), serializeDocument(generatePage(10, 0).root));
});

test("every page has targets with unique truth ids", () => {
  for (let i = 0; i < 200; i++) {
    const page = generatePage(3, i);
    assert.ok(page.targets.length >= 3, `page ${i} has ${page.targets.length} targets`);
    assert.equal(new Set(page.targets).size, page.targets.length);
  }
});

test("implemented mutations keep every target alive", () => {
  for (const op of availableMutations()) {
    for (let i = 0; i < 100; i++) {
      const page = generatePage(5, i);
      const copy = cloneTree(page.root);
      op.apply(copy, new Rng(i + 1));
      for (const t of page.targets) assert.ok(findByTruth(copy, t), `${op.id} lost ${t} on page ${i}`);
    }
  }
});

test("mutations actually change the page", () => {
  let changed = 0;
  for (let i = 0; i < 50; i++) {
    const page = generatePage(6, i);
    const copy = cloneTree(page.root);
    mutate(copy, new Rng(i), availableMutations(), 2);
    if (serializeDocument(copy) !== serializeDocument(page.root)) changed++;
  }
  assert.ok(changed >= 45, `only ${changed}/50 pages changed`);
});

test("pending operators report their task", () => {
  const pending = MUTATIONS.filter((m) => !m.implemented);
  assert.ok(pending.length >= 15);
  for (const op of pending) {
    assert.throws(() => op.apply(generatePage(1, 0).root, new Rng(1)), (e: unknown) => isNotImplemented(e) && e.taskId === op.task);
  }
});
