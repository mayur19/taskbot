import { Scenario } from "./sim.js";

/**
 * The crash suite (SPEC §11.3). Each scenario names the task whose
 * completion should make it pass. Heavy scenarios run only with --heavy.
 */
const base = { workTicks: 5, leaseMs: 200, maxTicks: 20_000 };

export const SCENARIOS: Scenario[] = [
  { ...base, id: "C01", title: "one robot, ten jobs, no faults", robots: 1, jobs: 10, faults: [], task: "TB-404" },
  { ...base, id: "C02", title: "ten robots, a thousand jobs, no faults", robots: 10, jobs: 1000, faults: [], task: "TB-404" },
  { ...base, id: "C03", title: "robot killed mid-job, lease must expire and job be re-run", robots: 3, jobs: 50, faults: [{ tick: 7, kind: "kill-robot", robot: 0 }], task: "TB-405" },
  { ...base, id: "C04", title: "robot dies after effect, before ack: no second effect", robots: 3, jobs: 50, faults: [{ tick: 2, kind: "kill-robot-after-effect", robot: 1 }], task: "TB-421" },
  { ...base, id: "C05", title: "ack lost in transit: job not re-run", robots: 4, jobs: 100, faults: [{ tick: 3, kind: "drop-ack", robot: 2 }], task: "TB-421" },
  { ...base, id: "C06", title: "queue crashes with jobs pending", robots: 4, jobs: 200, faults: [{ tick: 20, kind: "crash-queue", down: 15 }], task: "TB-403" },
  { ...base, id: "C07", title: "queue crashes while robots hold leases", robots: 8, jobs: 200, faults: [{ tick: 4, kind: "crash-queue", down: 5 }], task: "TB-403" },
  { ...base, id: "C08", title: "queue crashes repeatedly during the run", robots: 8, jobs: 500, faults: [{ tick: 10, kind: "crash-queue", down: 5, every: 60 }], task: "TB-403" },
  { ...base, id: "C09", title: "robots killed at random every 25 ticks", robots: 20, jobs: 2000, faults: [{ tick: 5, kind: "kill-robot", every: 25 }], task: "TB-405" },
  { ...base, id: "C10", title: "kill after effect, repeatedly", robots: 10, jobs: 1000, faults: [{ tick: 3, kind: "kill-robot-after-effect", every: 17 }], task: "TB-421" },
  { ...base, id: "C11", title: "torn journal record at crash", robots: 4, jobs: 200, faults: [{ tick: 30, kind: "torn-write" }], task: "TB-412" },
  { ...base, id: "C12", title: "fsync acknowledged but data lost", robots: 4, jobs: 200, faults: [{ tick: 30, kind: "lost-fsync" }], task: "TB-412" },
  { ...base, id: "C13", title: "disk fills during group commit", robots: 4, jobs: 200, faults: [{ tick: 40, kind: "disk-full" }], task: "TB-413" },
  { ...base, id: "C14", title: "robot clock runs 5 seconds ahead", robots: 4, jobs: 200, faults: [{ tick: 0, kind: "clock-skew", robot: 0 }], task: "TB-414" },
  { ...base, id: "C15", title: "robot partitioned from queue, keeps working", robots: 6, jobs: 300, faults: [{ tick: 12, kind: "partition", robot: 3, down: 80 }], task: "TB-415" },
  { ...base, id: "C16", title: "robot slower than its lease, heartbeats late", robots: 6, jobs: 300, faults: [{ tick: 0, kind: "slow-robot", robot: 2 }], task: "TB-416" },
  { ...base, id: "C17", title: "a hundred robots, ten thousand jobs, random kills and queue crashes", robots: 100, jobs: 10_000, maxTicks: 50_000, faults: [{ tick: 5, kind: "kill-robot", every: 7 }, { tick: 50, kind: "crash-queue", down: 8, every: 400 }, { tick: 9, kind: "drop-ack", every: 31 }], task: "TB-430" },
  { ...base, id: "C18", title: "a hundred robots, a million jobs, every fault kind", robots: 100, jobs: 1_000_000, maxTicks: 200_000, faults: [{ tick: 5, kind: "kill-robot", every: 11 }, { tick: 100, kind: "crash-queue", down: 10, every: 5000 }, { tick: 13, kind: "kill-robot-after-effect", every: 23 }, { tick: 500, kind: "torn-write", every: 10_000 }], task: "TB-431", heavy: true },
  { ...base, id: "C19", title: "a hundred robots, a million jobs, no faults (throughput)", robots: 100, jobs: 1_000_000, maxTicks: 200_000, faults: [], task: "TB-432", heavy: true },
];
