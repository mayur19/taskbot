import { Element } from "../dom/node.js";
import { Fingerprint } from "../fingerprint/model.js";

/**
 * Matcher contract (SPEC §4.1). A matcher either returns exactly one element
 * or abstains. Abstaining is always allowed and is scored as "not found";
 * returning the wrong element is the expensive failure, capped at 1%.
 */
export type MatchStatus = "found" | "not-found";

export interface MatchResult {
  status: MatchStatus;
  element: Element | null;
  /** Calibrated confidence in [0, 1]; baseline matchers report 1 or 0. */
  confidence: number;
  /** Which rule or signal decided, for run logs and debugging. */
  reason: string;
}

export interface Matcher {
  readonly name: string;
  match(fp: Fingerprint, root: Element): MatchResult;
}

export const NOT_FOUND = (reason: string): MatchResult => ({
  status: "not-found",
  element: null,
  confidence: 0,
  reason,
});
