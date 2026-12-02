import { cloneTree } from "../dom/node.js";
import { captureFingerprint } from "../fingerprint/model.js";
import { findByTruth } from "../dom/node.js";
import { generatePage } from "../gen/pages.js";
import { MUTATIONS, MutationOp, availableMutations, mutate } from "../gen/mutate.js";
import { Matcher } from "../match/types.js";
import { Rng } from "../util/rng.js";

/**
 * Accuracy runner (SPEC §7). For each page: generate it, capture
 * fingerprints for a sample of targets, apply mutations to a copy, ask the
 * matcher to re-find each target on the copy, and score the answer against
 * ground truth.
 *
 *   correct   - the matcher returned the element with the same truth id
 *   wrong     - the matcher returned some other element
 *   not found - the matcher abstained
 *
 * The pass mark is correct >= 95% and wrong <= 1%, measured on one million
 * pages with every mutation operator enabled.
 */
export const BARS = { minCorrect: 0.95, maxWrong: 0.01, certifyPages: 1_000_000 } as const;

export interface AccuracyConfig {
  seed: number;
  pages: number;
  targetsPerPage: number;
  minOps: number;
  maxOps: number;
  /** Restrict to these operator ids; default is every implemented one. */
  ops?: string[];
}

export interface Tally {
  total: number;
  correct: number;
  wrong: number;
  notFound: number;
}

export interface AccuracyReport {
  matcher: string;
  config: AccuracyConfig;
  overall: Tally;
  byOperator: Record<string, Tally>;
  byArchetype: Record<string, Tally>;
  operatorsAvailable: number;
  operatorsTotal: number;
  pagesPerSecond: number;
  elapsedMs: number;
  passesBars: boolean;
  certifiable: boolean;
  blockers: string[];
}

const emptyTally = (): Tally => ({ total: 0, correct: 0, wrong: 0, notFound: 0 });

export function rate(n: number, d: number): number {
  return d === 0 ? 0 : n / d;
}

export function runAccuracy(matcher: Matcher, config: AccuracyConfig): AccuracyReport {
  const pool: MutationOp[] = config.ops
    ? config.ops.map((id) => {
        const op = MUTATIONS.find((m) => m.id === id);
        if (!op) throw new Error(`unknown mutation operator ${id}`);
        return op;
      })
    : availableMutations();
  if (pool.length === 0) throw new Error("no mutation operators selected");

  const overall = emptyTally();
  const byOperator: Record<string, Tally> = {};
  const byArchetype: Record<string, Tally> = {};
  const mutationRng = new Rng(config.seed ^ 0x5bd1e995);
  const started = performance.now();

  for (let p = 0; p < config.pages; p++) {
    const page = generatePage(config.seed, p);
    const pageRng = mutationRng.fork(p);
    const picked = pageRng.shuffle(page.targets).slice(0, config.targetsPerPage);
    const fps = picked.map((truth) => {
      const el = findByTruth(page.root, truth);
      if (!el) throw new Error(`generator lost target ${truth}`);
      return { truth, fp: captureFingerprint(el) };
    });

    const mutated = cloneTree(page.root);
    const count = pageRng.int(config.minOps, config.maxOps);
    const applied = mutate(mutated, pageRng, pool, count);

    const arch = (byArchetype[page.archetype] ??= emptyTally());
    for (const { truth, fp } of fps) {
      const result = matcher.match(fp, mutated);
      const outcome: keyof Omit<Tally, "total"> =
        result.status === "not-found" || !result.element ? "notFound" : result.element.truth === truth ? "correct" : "wrong";
      for (const t of [overall, arch, ...applied.map((id) => (byOperator[id] ??= emptyTally()))]) {
        t.total++;
        t[outcome]++;
      }
    }
  }

  const elapsedMs = performance.now() - started;
  const available = availableMutations().length;
  const blockers: string[] = [];
  const pendingOps = MUTATIONS.filter((m) => !m.implemented);
  if (pendingOps.length > 0) blockers.push(`${pendingOps.length} mutation operators pending (${[...new Set(pendingOps.map((m) => m.task))].join(", ")})`);
  if (config.pages < BARS.certifyPages) blockers.push(`run covers ${config.pages} pages; the bar is measured on ${BARS.certifyPages}`);
  const passesBars = rate(overall.correct, overall.total) >= BARS.minCorrect && rate(overall.wrong, overall.total) <= BARS.maxWrong;

  return {
    matcher: matcher.name,
    config,
    overall,
    byOperator,
    byArchetype,
    operatorsAvailable: available,
    operatorsTotal: MUTATIONS.length,
    pagesPerSecond: config.pages / (elapsedMs / 1000),
    elapsedMs,
    passesBars,
    certifiable: passesBars && blockers.length === 0,
    blockers,
  };
}

export function formatReport(r: AccuracyReport): string {
  const pct = (t: Tally, k: keyof Omit<Tally, "total">): string => `${(rate(t[k], t.total) * 100).toFixed(2)}%`;
  const lines: string[] = [];
  lines.push(`matcher: ${r.matcher}   pages: ${r.config.pages}   targets: ${r.overall.total}   seed: ${r.config.seed}`);
  lines.push(`operators: ${r.operatorsAvailable}/${r.operatorsTotal} implemented`);
  lines.push("");
  lines.push(`correct   ${pct(r.overall, "correct").padStart(8)}   (bar >= ${BARS.minCorrect * 100}%)`);
  lines.push(`wrong     ${pct(r.overall, "wrong").padStart(8)}   (bar <= ${BARS.maxWrong * 100}%)`);
  lines.push(`not found ${pct(r.overall, "notFound").padStart(8)}`);
  lines.push("");
  lines.push("by operator (a target counts once for every operator applied to its page):");
  for (const [id, t] of Object.entries(r.byOperator).sort()) {
    lines.push(`  ${id}  n=${String(t.total).padStart(7)}  correct ${pct(t, "correct").padStart(8)}  wrong ${pct(t, "wrong").padStart(7)}`);
  }
  lines.push("by archetype:");
  for (const [a, t] of Object.entries(r.byArchetype).sort()) {
    lines.push(`  ${a.padEnd(9)} n=${String(t.total).padStart(7)}  correct ${pct(t, "correct").padStart(8)}  wrong ${pct(t, "wrong").padStart(7)}`);
  }
  lines.push("");
  lines.push(`throughput: ${r.pagesPerSecond.toFixed(0)} pages/s (${(r.elapsedMs / 1000).toFixed(1)} s)`);
  lines.push(`result: ${r.passesBars ? "PASS" : "FAIL"} on this run; ${r.certifiable ? "certified" : "not certifiable"}`);
  for (const b of r.blockers) lines.push(`  - ${b}`);
  return lines.join("\n");
}
