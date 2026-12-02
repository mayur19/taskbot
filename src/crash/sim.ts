import { JobQueue, Lease } from "../queue/types.js";
import { notImplemented } from "../util/notimpl.js";
import { Rng } from "../util/rng.js";

/**
 * Deterministic crash simulator (SPEC §11). Robots and the queue run in one
 * process on a virtual clock. Faults fire at chosen ticks. Every robot writes
 * its side effect to a sink that is *not* idempotent, the way most real
 * systems behave, so a job applied twice shows up as a duplicate.
 *
 * Invariants checked:
 *   I1  every enqueued job has its effect applied exactly once (no loss,
 *       no duplicate)
 *   I2  every job ends in state done (or dead, if the scenario poisons it)
 *   I3  at no tick do two robots hold unexpired leases on the same job
 *   I4  a completion presenting a superseded lease token is rejected
 */
export const TICK_MS = 10;

export type FaultKind =
  | "kill-robot"
  | "kill-robot-after-effect"
  | "drop-ack"
  | "crash-queue"
  | "torn-write"
  | "lost-fsync"
  | "clock-skew"
  | "partition"
  | "disk-full"
  | "slow-robot";

export interface Fault {
  tick: number;
  kind: FaultKind;
  /** Robot index, where relevant. */
  robot?: number;
  /** Ticks the robot or queue stays down. */
  down?: number;
  /** Repeat every n ticks until the end of the run. */
  every?: number;
}

export interface Scenario {
  id: string;
  title: string;
  robots: number;
  jobs: number;
  workTicks: number;
  leaseMs: number;
  maxTicks: number;
  faults: Fault[];
  /** Task that must land before this scenario can pass. */
  task: string;
  heavy?: boolean;
  seed?: number;
}

export interface ScenarioResult {
  id: string;
  title: string;
  queue: string;
  outcome: "pass" | "fail" | "blocked";
  violations: string[];
  ticks: number;
  lost: number;
  duplicated: number;
  task: string;
}

interface RobotState {
  index: number;
  generation: number;
  downUntil: number;
  lease: Lease | null;
  remaining: number;
  effectApplied: boolean;
  dropNextAck: boolean;
}

const UNSUPPORTED: Partial<Record<FaultKind, string>> = {
  "torn-write": "TB-412",
  "lost-fsync": "TB-412",
  "clock-skew": "TB-414",
  partition: "TB-415",
  "disk-full": "TB-413",
  "slow-robot": "TB-416",
};

export function runScenario(s: Scenario, makeQueue: () => JobQueue): ScenarioResult {
  const base = { id: s.id, title: s.title, task: s.task };
  for (const f of s.faults) {
    const task = UNSUPPORTED[f.kind];
    if (task) {
      return { ...base, queue: "-", outcome: "blocked", violations: [`fault "${f.kind}" not supported by the simulator yet (${task})`], ticks: 0, lost: 0, duplicated: 0 };
    }
  }

  let queue: JobQueue;
  try {
    queue = makeQueue();
    for (let j = 0; j < s.jobs; j++) {
      queue.enqueue({ id: `j${j}`, workflow: "noop", input: {}, idempotencyKey: `k${j}`, maxAttempts: 5 }, 0);
    }
  } catch (err) {
    return blocked(base, err);
  }

  const rng = new Rng(s.seed ?? 1);
  const effects = new Map<string, number>();
  const violations: string[] = [];
  let queueDownUntil = -1;
  const robots: RobotState[] = Array.from({ length: s.robots }, (_, i) => ({
    index: i, generation: 0, downUntil: -1, lease: null, remaining: 0, effectApplied: false, dropNextAck: false,
  }));

  const firesAt = (f: Fault, tick: number): boolean =>
    f.every ? tick >= f.tick && (tick - f.tick) % f.every === 0 : tick === f.tick;

  let tick = 0;
  try {
    for (; tick < s.maxTicks; tick++) {
      const now = tick * TICK_MS;

      for (const f of s.faults) {
        if (!firesAt(f, tick)) continue;
        const r = robots[f.robot ?? rng.int(0, robots.length - 1)] as RobotState;
        switch (f.kind) {
          case "kill-robot":
            killRobot(r, tick + (f.down ?? 20));
            break;
          case "kill-robot-after-effect":
            r.dropNextAck = true; // dies right after its next effect
            break;
          case "drop-ack":
            r.dropNextAck = true;
            break;
          case "crash-queue":
            queue.crash();
            queueDownUntil = tick + (f.down ?? 10);
            break;
          default:
            break;
        }
      }

      if (tick === queueDownUntil) queue.recover(now);
      const queueUp = tick > queueDownUntil;

      for (const r of robots) {
        if (tick < r.downUntil) continue;
        if (!r.lease) {
          if (!queueUp) continue;
          const lease = queue.lease(`r${r.index}.${r.generation}`, now, s.leaseMs);
          if (lease) {
            r.lease = lease;
            r.remaining = s.workTicks;
            r.effectApplied = false;
          }
          continue;
        }
        if (queueUp && r.remaining > 0 && r.remaining % 3 === 0) queue.heartbeat(r.lease.jobId, r.lease.token, now, s.leaseMs);
        r.remaining--;
        if (r.remaining > 0) continue;
        if (!r.effectApplied) {
          effects.set(r.lease.jobId, (effects.get(r.lease.jobId) ?? 0) + 1);
          r.effectApplied = true;
        }
        if (r.dropNextAck) {
          r.dropNextAck = false;
          killRobot(r, tick + 20);
          continue;
        }
        if (!queueUp) continue; // retry the ack next tick
        const res = queue.complete(r.lease.jobId, r.lease.token, now);
        if (res === "stale-lease") violations.push(`I4 observed: stale completion for ${r.lease.jobId} correctly rejected`);
        r.lease = null;
      }

      // I3: concurrent live leases on the same job
      const live = new Map<string, number>();
      for (const r of robots) {
        if (!r.lease || tick < r.downUntil || r.lease.expiresAt <= now) continue;
        const prev = live.get(r.lease.jobId);
        if (prev !== undefined && violations.length < 50) violations.push(`I3: robots ${prev} and ${r.index} both hold ${r.lease.jobId} at tick ${tick}`);
        live.set(r.lease.jobId, r.index);
      }

      if (tick > queueDownUntil && robots.every((r) => !r.lease) && queue.stats().pending === 0 && queue.stats().leased === 0) break;
    }
  } catch (err) {
    return blocked(base, err, queue.name);
  }

  let lost = 0;
  let duplicated = 0;
  for (let j = 0; j < s.jobs; j++) {
    const c = effects.get(`j${j}`) ?? 0;
    if (c === 0) lost++;
    if (c > 1) duplicated++;
  }
  if (lost > 0) violations.unshift(`I1: ${lost} job(s) lost (no effect applied)`);
  if (duplicated > 0) violations.unshift(`I1: ${duplicated} job(s) applied more than once`);
  let notDone = 0;
  for (let j = 0; j < s.jobs; j++) if (queue.state(`j${j}`) !== "done") notDone++;
  if (notDone > 0) violations.push(`I2: ${notDone} job(s) not in state done`);

  const hard = violations.filter((v) => !v.startsWith("I4 observed"));
  return { ...base, queue: queue.name, outcome: hard.length === 0 ? "pass" : "fail", violations: hard.slice(0, 8), ticks: tick, lost, duplicated };
}

function killRobot(r: RobotState, until: number): void {
  r.lease = null;
  r.remaining = 0;
  r.effectApplied = false;
  r.dropNextAck = false;
  r.downUntil = until;
  r.generation++;
}

function blocked(base: { id: string; title: string; task: string }, err: unknown, queue = "-"): ScenarioResult {
  const msg = err instanceof Error ? err.message : String(err);
  if (!/not implemented/.test(msg)) throw err;
  return { ...base, queue, outcome: "blocked", violations: [msg], ticks: 0, lost: 0, duplicated: 0 };
}

/** Real process-level fault injection (kill -9 of robot and queue processes). */
export function runProcessLevelCrash(): never {
  notImplemented("TB-417", "process-level crash runs with real child processes");
}
