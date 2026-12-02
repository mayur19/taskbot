import { notImplemented } from "../util/notimpl.js";
import { CompleteResult, JobQueue, JobSpec, JobState, Lease } from "./types.js";

/**
 * The durable queue (SPEC §10.4 to §10.9): an append-only write-ahead journal
 * of length-prefixed, checksummed records, periodic snapshots, group commit,
 * lease expiry with fencing tokens, retry with backoff, a dead-letter state,
 * and an in-memory index rebuilt on recovery.
 *
 * We chose our own journal over a database so that the crash harness can
 * inject a fault at every write and fsync boundary deterministically. A
 * PostgreSQL-backed implementation of the same interface is TB-419, kept
 * as a second backend once the journal passes the crash suite.
 */
export interface JournalOptions {
  dir: string;
  groupCommitMs: number;
  snapshotEvery: number;
}

export class JournalQueue implements JobQueue {
  readonly name = "journal";

  constructor(readonly options: JournalOptions) {}

  enqueue(_job: JobSpec, _now: number): void {
    notImplemented("TB-401", "journal record format and append path");
  }
  lease(_robotId: string, _now: number, _leaseMs: number): Lease | null {
    notImplemented("TB-404", "leasing with fencing tokens");
  }
  heartbeat(_jobId: string, _token: number, _now: number, _leaseMs: number): boolean {
    notImplemented("TB-405", "lease heartbeats and expiry");
  }
  complete(_jobId: string, _token: number, _now: number): CompleteResult {
    notImplemented("TB-406", "fenced completion");
  }
  fail(_jobId: string, _token: number, _now: number, _reason: string): CompleteResult {
    notImplemented("TB-407", "retry, backoff and dead-letter");
  }
  stats(): Record<JobState, number> {
    notImplemented("TB-409", "queue statistics");
  }
  state(_jobId: string): JobState | undefined {
    notImplemented("TB-409", "job state lookup");
  }
  crash(): void {
    notImplemented("TB-411", "crash hook for the simulated filesystem");
  }
  recover(_now: number): void {
    notImplemented("TB-403", "journal replay and snapshot recovery");
  }
}
