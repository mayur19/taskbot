import { Element, walk } from "./node.js";

/**
 * Structural addressing helpers. The baseline matcher uses these directly;
 * the scoring engine (TB-3xx) uses them only as one signal among many.
 */

/** `html > body:nth-of-type(1) > div:nth-of-type(2) > button:nth-of-type(1)` */
export function cssPath(el: Element): string {
  const parts: string[] = [];
  let cur: Element | null = el;
  while (cur && cur.tag !== "#document") {
    const parent: Element | null = cur.parent;
    if (!parent) {
      parts.push(cur.tag);
      break;
    }
    let nth = 0;
    for (const sib of parent.elementChildren) {
      if (sib.tag === cur.tag) nth++;
      if (sib === cur) break;
    }
    parts.push(`${cur.tag}:nth-of-type(${nth})`);
    cur = parent;
  }
  return parts.reverse().join(" > ");
}

/** Resolve a path produced by `cssPath`. Returns null if any step fails. */
export function resolveCssPath(root: Element, path: string): Element | null {
  const steps = path.split(" > ");
  let cur: Element = root;
  for (const step of steps) {
    const m = /^([a-z0-9:-]+)(?::nth-of-type\((\d+)\))?$/.exec(step);
    if (!m) return null;
    const tag = m[1] as string;
    const nth = m[2] ? parseInt(m[2], 10) : 1;
    let count = 0;
    let next: Element | null = null;
    for (const c of cur.elementChildren) {
      if (c.tag === tag) {
        count++;
        if (count === nth) {
          next = c;
          break;
        }
      }
    }
    if (!next) return null;
    cur = next;
  }
  return cur;
}

export function getElementById(root: Element, id: string): Element | null {
  for (const el of walk(root)) if (el.getAttr("id") === id) return el;
  return null;
}

/** All elements with the given id. Pages in the wild repeat ids. */
export function getElementsById(root: Element, id: string): Element[] {
  const out: Element[] = [];
  for (const el of walk(root)) if (el.getAttr("id") === id) out.push(el);
  return out;
}

export function countElements(root: Element): number {
  let n = 0;
  for (const _ of walk(root)) n++;
  return n;
}

const INTERACTIVE = new Set(["a", "button", "input", "select", "textarea", "summary", "option"]);

export function isInteractive(el: Element): boolean {
  if (INTERACTIVE.has(el.tag)) return true;
  const role = el.getAttr("role");
  return role === "button" || role === "link" || role === "tab" || role === "menuitem" || role === "checkbox";
}
