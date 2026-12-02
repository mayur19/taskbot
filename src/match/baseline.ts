import { Element } from "../dom/node.js";
import { getElementsById, resolveCssPath } from "../dom/query.js";
import { Fingerprint } from "../fingerprint/model.js";
import { Matcher, MatchResult, NOT_FOUND } from "./types.js";

/**
 * The naive matcher: exact unique id, then exact structural path with the
 * same tag. It is kept permanently as the floor that every engine change is
 * compared against (SPEC §4.2). It is intentionally brittle.
 */
export class BaselineMatcher implements Matcher {
  readonly name = "baseline";

  match(fp: Fingerprint, root: Element): MatchResult {
    if (fp.id) {
      const byId = getElementsById(root, fp.id);
      if (byId.length === 1 && (byId[0] as Element).tag === fp.tag) {
        return { status: "found", element: byId[0] as Element, confidence: 1, reason: "id" };
      }
    }
    const byPath = resolveCssPath(root, fp.cssPath);
    if (byPath && byPath.tag === fp.tag) {
      return { status: "found", element: byPath, confidence: 1, reason: "css-path" };
    }
    return NOT_FOUND("no exact id or path");
  }
}
