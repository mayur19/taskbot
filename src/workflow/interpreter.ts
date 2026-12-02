import { notImplemented } from "../util/notimpl.js";
import { Workflow } from "./format.js";

/**
 * Workflow interpreter (SPEC §8.5): evaluates steps against a page driver,
 * resolves targets through the selector engine, records a run log with a
 * screenshot per step, and checkpoints variables so a re-leased job can
 * resume after the last completed effect (SPEC §10.7).
 */
export interface PageDriver {
  goto(url: string): Promise<void>;
  snapshot(): Promise<string>;
  click(path: string): Promise<void>;
  type(path: string, text: string): Promise<void>;
  screenshot(): Promise<Uint8Array>;
}

export interface RunOptions {
  inputs: Record<string, unknown>;
  idempotencyKey: string;
  checkpoint?: unknown;
}

export async function runWorkflow(_wf: Workflow, _driver: PageDriver, _opts: RunOptions): Promise<never> {
  notImplemented("TB-501", "workflow interpreter");
}
