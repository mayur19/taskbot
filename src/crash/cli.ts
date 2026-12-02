import { JournalQueue } from "../queue/journal.js";
import { MemoryQueue } from "../queue/memory.js";
import { JobQueue } from "../queue/types.js";
import { SCENARIOS } from "./scenarios.js";
import { runScenario } from "./sim.js";

/**
 *   npm run crash -- [--queue memory|journal] [--heavy] [--only C03,C04]
 *
 * Reports pass / fail / blocked per scenario. Exit status is always 0 for
 * now; TB-433 turns the suite into a gate once the journal queue exists.
 */
function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const queueName = arg("queue") ?? "memory";
const heavy = process.argv.includes("--heavy");
const only = arg("only")?.split(",");
const makeQueue = (): JobQueue =>
  queueName === "journal" ? new JournalQueue({ dir: ".tb-data/queue", groupCommitMs: 2, snapshotEvery: 100_000 }) : new MemoryQueue();

let pass = 0;
let total = 0;
for (const s of SCENARIOS) {
  if (only && !only.includes(s.id)) continue;
  if (s.heavy && !heavy) {
    console.log(`${s.id}  skip     ${s.title}  (heavy; use --heavy)`);
    continue;
  }
  total++;
  const r = runScenario(s, makeQueue);
  if (r.outcome === "pass") pass++;
  console.log(`${r.id}  ${r.outcome.padEnd(7)}  ${r.title}  [${r.task}]`);
  for (const v of r.violations.slice(0, 3)) console.log(`        ${v}`);
}
console.log(`\n${pass}/${total} scenarios pass against the ${queueName} queue`);
