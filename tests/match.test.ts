import { test } from "node:test";
import assert from "node:assert/strict";
import { generatePage } from "../src/gen/pages.js";
import { findByTruth } from "../src/dom/node.js";
import { captureFingerprint } from "../src/fingerprint/model.js";
import { BaselineMatcher } from "../src/match/baseline.js";
import { ScoringEngine } from "../src/match/engine.js";
import { runAccuracy } from "../src/accuracy/runner.js";
import { isNotImplemented } from "../src/util/notimpl.js";

test("fingerprint captures label, text and structure", () => {
  const page = generatePage(11, 0);
  for (const t of page.targets) {
    const el = findByTruth(page.root, t);
    assert.ok(el);
    const fp = captureFingerprint(el);
    assert.equal(fp.tag, el.tag);
    assert.ok(fp.cssPath.startsWith("html:nth-of-type(1)"));
    assert.ok(fp.ancestors.length > 0);
  }
});

test("baseline matcher is exact on an unchanged page", () => {
  const m = new BaselineMatcher();
  for (let i = 0; i < 50; i++) {
    const page = generatePage(12, i);
    for (const t of page.targets) {
      const el = findByTruth(page.root, t);
      assert.ok(el);
      const r = m.match(captureFingerprint(el), page.root);
      assert.equal(r.status, "found");
      assert.equal(r.element?.truth, t);
    }
  }
});

test("accuracy runner produces a full report with the baseline", () => {
  const r = runAccuracy(new BaselineMatcher(), { seed: 1, pages: 200, targetsPerPage: 5, minOps: 1, maxOps: 3 });
  assert.equal(r.overall.total, r.overall.correct + r.overall.wrong + r.overall.notFound);
  assert.ok(r.overall.total > 500);
  assert.equal(r.certifiable, false);
  assert.ok(r.blockers.length > 0);
});

test("scoring engine is not built yet", () => {
  const page = generatePage(1, 0);
  const el = findByTruth(page.root, page.targets[0] as string);
  assert.ok(el);
  assert.throws(() => new ScoringEngine().match(captureFingerprint(el), page.root), (e: unknown) => isNotImplemented(e) && e.taskId === "TB-301");
});
