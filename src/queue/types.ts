/**
 * Job queue contract (SPEC §10). The goal is exactly-once *effect*: a job may
 * be delivered more than once, but its side effect is applied once, because
 * every effect carries the job's idempotency key and every completion must
 * present the current lease token.
 *
 * Time is passed in explicitly (`now`, milliseconds) so the crash simulator
 * can drive the queue with a virtual clock.
 */
export type JobState = "pending" | "leased" | "done" | "dead";

export interface JobSpec {
  id: string;
  workflow: string;
  input: Record<string, unknown>;
  /** Key the robot attaches to every external effect of this job. */
  idempotencyKey: string;
  maxAttempts: number;
}

export interface Lease {
  jobId: string;
  robotId: string;
  /** Monotonic fencing token; a completion with an older token is rejected. */
  token: number;
  expiresAt: number;
  job: JobSpec;
}

export type CompleteResult = "ok" | "stale-lease" | "unknown-job" | "already-done";

export interface JobQueue {
  readonly name: string;
  enqueue(job: JobSpec, now: number): void;
  /** Lease the next runnable job, or null if none. */
  lease(robotId: string, now: number, leaseMs: number): Lease | null;
  /** Extend a lease; false if it has expired or been superseded. */
  heartbeat(jobId: string, token: number, now: number, leaseMs: number): boolean;
  complete(jobId: string, token: number, now: number): CompleteResult;
  fail(jobId: string, token: number, now: number, reason: string): CompleteResult;
  /** Counts by state, for invariants and dashboards. */
  stats(): Record<JobState, number>;
  state(jobId: string): JobState | undefined;
  /** Simulate a process crash: drop everything not durably recorded. */
  crash(): void;
  /** Rebuild state after a crash from durable storage. */
  recover(now: number): void;
}
