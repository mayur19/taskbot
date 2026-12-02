import { Element, ancestors, textContent, walk } from "../dom/node.js";
import { cssPath } from "../dom/query.js";
import { notImplemented } from "../util/notimpl.js";

/**
 * Element fingerprint (SPEC §3). A fingerprint is captured when a step is
 * recorded and is everything the engine knows about the element later on.
 * It is versioned so that stored workflows keep working as signals are
 * added.
 */
export const FINGERPRINT_VERSION = 1;

export interface AncestorSig {
  tag: string;
  id: string | null;
  classes: string[];
  role: string | null;
}

export interface Fingerprint {
  version: number;
  tag: string;
  id: string | null;
  name: string | null;
  type: string | null;
  role: string | null;
  classes: string[];
  /** Own visible text, whitespace-collapsed, max 200 chars. */
  text: string;
  /** Text of an associated <label>, aria-label, or aria-labelledby target. */
  label: string | null;
  placeholder: string | null;
  title: string | null;
  href: string | null;
  /** Other attributes considered stable (data-*, value for buttons, alt). */
  attrs: Record<string, string>;
  /** Structural path at capture time. */
  cssPath: string;
  /** Up to five ancestors, nearest first. */
  ancestors: AncestorSig[];
  /** Index among element siblings with the same tag. */
  sameTagIndex: number;
  /** Text of nearest preceding and following element siblings. */
  prevSiblingText: string | null;
  nextSiblingText: string | null;
  /** Nearest heading text before the element in document order. */
  nearestHeading: string | null;
  /** Geometry and style signals need a real layout; filled by the recorder. */
  box: { x: number; y: number; w: number; h: number } | null;
  /** Hash of the subtree shape (tags only); see SPEC §3.6. */
  shapeHash: string;
}

const STABLE_ATTRS = ["alt", "value", "for", "data-testid", "data-test", "data-qa", "data-action", "data-field", "aria-controls"];

export function captureFingerprint(el: Element): Fingerprint {
  const root = rootOf(el);
  const attrs: Record<string, string> = {};
  for (const a of el.attrs) {
    if (STABLE_ATTRS.includes(a.name) || (a.name.startsWith("data-") && a.value.length <= 64)) {
      attrs[a.name] = a.value;
    }
  }
  const parent = el.parent;
  let sameTagIndex = 0;
  let prev: Element | null = null;
  let next: Element | null = null;
  if (parent) {
    const sibs = parent.elementChildren;
    const i = sibs.indexOf(el);
    for (let k = 0; k < i; k++) if ((sibs[k] as Element).tag === el.tag) sameTagIndex++;
    prev = i > 0 ? (sibs[i - 1] as Element) : null;
    next = i >= 0 && i + 1 < sibs.length ? (sibs[i + 1] as Element) : null;
  }
  return {
    version: FINGERPRINT_VERSION,
    tag: el.tag,
    id: el.getAttr("id"),
    name: el.getAttr("name"),
    type: el.getAttr("type"),
    role: el.getAttr("role"),
    classes: el.classList,
    text: clip(textContent(el), 200),
    label: findLabel(root, el),
    placeholder: el.getAttr("placeholder"),
    title: el.getAttr("title"),
    href: el.getAttr("href"),
    attrs,
    cssPath: cssPath(el),
    ancestors: ancestors(el)
      .filter((a) => a.tag !== "#document")
      .slice(0, 5)
      .map((a) => ({ tag: a.tag, id: a.getAttr("id"), classes: a.classList, role: a.getAttr("role") })),
    sameTagIndex,
    prevSiblingText: prev ? clip(textContent(prev), 80) || null : null,
    nextSiblingText: next ? clip(textContent(next), 80) || null : null,
    nearestHeading: findNearestHeading(root, el),
    box: null,
    shapeHash: shapeHash(el),
  };
}

function rootOf(el: Element): Element {
  let cur = el;
  while (cur.parent) cur = cur.parent;
  return cur;
}

function clip(s: string, max: number): string {
  return s.length <= max ? s : s.slice(0, max);
}

function findLabel(root: Element, el: Element): string | null {
  const aria = el.getAttr("aria-label");
  if (aria) return aria;
  const labelledBy = el.getAttr("aria-labelledby");
  if (labelledBy) {
    for (const cand of walk(root)) if (cand.getAttr("id") === labelledBy) return textContent(cand) || null;
  }
  const id = el.getAttr("id");
  if (id) {
    for (const cand of walk(root)) {
      if (cand.tag === "label" && cand.getAttr("for") === id) return textContent(cand) || null;
    }
  }
  for (const a of ancestors(el)) if (a.tag === "label") return textContent(a) || null;
  return null;
}

function findNearestHeading(root: Element, el: Element): string | null {
  let last: string | null = null;
  for (const cand of walk(root)) {
    if (cand === el) return last;
    if (/^h[1-6]$/.test(cand.tag)) last = clip(textContent(cand), 80);
  }
  return last;
}

export function shapeHash(el: Element): string {
  let h = 0x811c9dc5;
  const visit = (e: Element, d: number): void => {
    if (d > 3) return;
    const s = `${d}:${e.tag};`;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    for (const c of e.elementChildren) visit(c, d + 1);
  };
  visit(el, 0);
  return (h >>> 0).toString(16).padStart(8, "0");
}

/** Visual signals (box, colour, font) captured from a live page. */
export function captureVisualSignals(): never {
  notImplemented("TB-306", "visual signal capture from a live page");
}
