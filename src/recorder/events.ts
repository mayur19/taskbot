import { notImplemented } from "../util/notimpl.js";

/**
 * Recorder event stream (SPEC §12). An injected page script reports raw
 * input events with a fingerprint of the element involved; the recorder
 * coalesces them into workflow steps (keystrokes into one `type`, a click
 * that triggers navigation into `click` + implicit wait).
 */
export type RecordedEvent =
  | { kind: "click"; t: number; fingerprint: unknown; button: number }
  | { kind: "input"; t: number; fingerprint: unknown; value: string }
  | { kind: "change"; t: number; fingerprint: unknown; value: string }
  | { kind: "key"; t: number; key: string }
  | { kind: "navigate"; t: number; url: string };

export function coalesce(_events: RecordedEvent[]): never {
  notImplemented("TB-702", "coalescing recorded events into steps");
}
