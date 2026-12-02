import { CompleteResult, JobQueue, JobSpec, JobState, Lease } from "./types.js";

/**
 * Naive in-memory queue. It hands out jobs in order and never expires a
 * lease, keeps nothing on disk and has no fencing. It exists to give the
 * crash harness something to run against and to show which scenarios a
 * real queue must survive. It is not used by the robot runtime.
 */
export class MemoryQueue implements JobQueue {
  readonly name = "memory";
  private order: string[] = [];
  private jobs = new Map<string, { spec: JobSpec; state: JobState; robot: string | null }>();
  private cursor = 0;

  enqueue(job: JobSpec): void {
    if (this.jobs.has(job.id)) return;
    this.jobs.set(job.id, { spec: job, state: "pending", robot: null });
    this.order.push(job.id);
  }

  lease(robotId: string, now: number, leaseMs: number): Lease | null {
    while (this.cursor < this.order.length) {
      const id = this.order[this.cursor++] as string;
      const rec = this.jobs.get(id);
      if (rec && rec.state === "pending") {
        rec.state = "leased";
        rec.robot = robotId;
        return { jobId: id, robotId, token: 1, expiresAt: now + leaseMs, job: rec.spec };
      }
    }
    return null;
  }

  heartbeat(jobId: string): boolean {
    return this.jobs.get(jobId)?.state === "leased";
  }

  complete(jobId: string): CompleteResult {
    const rec = this.jobs.get(jobId);
    if (!rec) return "unknown-job";
    if (rec.state === "done") return "already-done";
    rec.state = "done";
    return "ok";
  }

  fail(jobId: string): CompleteResult {
    const rec = this.jobs.get(jobId);
    if (!rec) return "unknown-job";
    rec.state = "dead";
    return "ok";
  }

  stats(): Record<JobState, number> {
    const out: Record<JobState, number> = { pending: 0, leased: 0, done: 0, dead: 0 };
    for (const r of this.jobs.values()) out[r.state]++;
    return out;
  }

  state(jobId: string): JobState | undefined {
    return this.jobs.get(jobId)?.state;
  }

  crash(): void {
    this.jobs.clear();
    this.order = [];
    this.cursor = 0;
  }

  recover(): void {
    // nothing durable to recover from
  }
}
