import { Element } from "../dom/node.js";
import { Fingerprint } from "../fingerprint/model.js";
import { notImplemented } from "../util/notimpl.js";
import { Matcher, MatchResult } from "./types.js";

/**
 * The scoring engine (SPEC §4.3 to §4.9). Pipeline, in order:
 *
 *   1. candidate generation  - cheap filters over an index of the page (TB-301)
 *   2. per-signal similarity - text, label, attributes, classes, structure,
 *                              neighbourhood, geometry (TB-302 to TB-310)
 *   3. structural alignment  - tree edit distance between the recorded
 *                              neighbourhood and each candidate's (TB-311)
 *   4. combination           - weighted log-odds with per-signal
 *                              reliability learned from the corpus (TB-320)
 *   5. calibration           - map raw scores to probabilities (TB-321)
 *   6. abstention            - refuse unless the best candidate is both
 *                              likely and well separated (TB-322)
 *
 * None of it exists yet; `match` throws so the accuracy runner can report
 * the engine as unavailable instead of silently falling back.
 */
export interface EngineOptions {
  /** Minimum calibrated probability to answer at all. */
  minConfidence: number;
  /** Minimum gap between the best and second-best candidate. */
  minMargin: number;
}

export const DEFAULT_ENGINE_OPTIONS: EngineOptions = {
  minConfidence: 0.9,
  minMargin: 0.15,
};

export class ScoringEngine implements Matcher {
  readonly name = "engine";
  readonly options: EngineOptions;

  constructor(options: Partial<EngineOptions> = {}) {
    this.options = { ...DEFAULT_ENGINE_OPTIONS, ...options };
  }

  match(_fp: Fingerprint, _root: Element): MatchResult {
    notImplemented("TB-301", "candidate generation for the scoring engine");
  }
}
