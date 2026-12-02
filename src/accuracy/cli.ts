import { readFileSync, writeFileSync } from "node:fs";
import { BaselineMatcher } from "../match/baseline.js";
import { ScoringEngine } from "../match/engine.js";
import { Matcher } from "../match/types.js";
import { isNotImplemented, notImplemented } from "../util/notimpl.js";
import { formatReport, runAccuracy } from "./runner.js";

/**
 *   npm run accuracy -- --pages 20000 --seed 1 [--matcher baseline|engine]
 *                       [--ops M01,M03] [--json out.json] [--workers 4]
 *
 * Exit status is 0 whatever the score; the bars are reported, not enforced,
 * until the engine exists (TB-330 turns this into a gate).
 */
function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const budgets = JSON.parse(readFileSync(new URL("../../../fixtures/budgets.json", import.meta.url), "utf8")) as {
  accuracy: { pagesPerSecondPerCore: number };
};

const workers = parseInt(arg("workers") ?? "1", 10);
const matcherName = arg("matcher") ?? "baseline";
const matcher: Matcher = matcherName === "engine" ? new ScoringEngine() : new BaselineMatcher();

try {
  if (workers > 1) notImplemented("TB-340", "parallel accuracy runs on worker threads");
  const report = runAccuracy(matcher, {
    seed: parseInt(arg("seed") ?? "1", 10),
    pages: parseInt(arg("pages") ?? "20000", 10),
    targetsPerPage: parseInt(arg("targets") ?? "5", 10),
    minOps: 1,
    maxOps: 3,
    ops: arg("ops")?.split(","),
  });
  console.log(formatReport(report));
  const budget = budgets.accuracy.pagesPerSecondPerCore;
  console.log(`throughput budget: ${budget} pages/s per core -> ${report.pagesPerSecond >= budget ? "met" : "missed"}`);
  const out = arg("json");
  if (out) writeFileSync(out, JSON.stringify(report, null, 2));
} catch (err) {
  if (isNotImplemented(err)) {
    console.error(`unavailable: ${err.message}`);
    process.exitCode = 2;
  } else {
    throw err;
  }
}
