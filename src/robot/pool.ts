import { notImplemented } from "../util/notimpl.js";

/**
 * Robot pool (SPEC §9): up to 100 isolated browser contexts across a small
 * number of browser processes, each running one leased job at a time, with
 * heartbeats, per-step timeouts, memory caps and context recycling.
 *
 * The browser library is loaded lazily so the selector engine, generator and
 * crash suite build and run without it.
 */
export interface PoolOptions {
  contexts: number;
  browsers: number;
  stepTimeoutMs: number;
  recycleAfterJobs: number;
}

export async function loadBrowserLibrary(): Promise<unknown> {
  const name = "playwright";
  return import(name);
}

export class RobotPool {
  constructor(readonly options: PoolOptions) {}

  async start(): Promise<void> {
    notImplemented("TB-601", "robot pool start-up and context allocation");
  }

  async stop(): Promise<void> {
    notImplemented("TB-601", "robot pool shutdown");
  }
}
