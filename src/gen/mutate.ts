import { Element, Text, detach, walk } from "../dom/node.js";
import { notImplemented } from "../util/notimpl.js";
import { Rng, hash32 } from "../util/rng.js";
import { ACTION_SYNONYMS, FIELD_LABELS, synonymGroup } from "./vocab.js";

/**
 * Mutation operators (SPEC §6). Each operator changes a page the way real
 * sites change between releases. Operators must keep every ground-truth
 * element alive unless the operator's contract says otherwise (M21), so the
 * accuracy runner can tell a correct re-find from a wrong one.
 */
export type MutationId =
  | "M01" | "M02" | "M03" | "M04" | "M05" | "M06" | "M07" | "M08"
  | "M09" | "M10" | "M11" | "M12" | "M13" | "M14" | "M15" | "M16"
  | "M17" | "M18" | "M19" | "M20" | "M21" | "M22" | "M23" | "M24";

export interface MutationOp {
  id: MutationId;
  name: string;
  /** Rough severity used when composing levels (SPEC §6.3). */
  severity: 1 | 2 | 3;
  task: string;
  implemented: boolean;
  apply(root: Element, rng: Rng): void;
}

const pending = (id: MutationId, name: string, severity: 1 | 2 | 3, task: string): MutationOp => ({
  id,
  name,
  severity,
  task,
  implemented: false,
  apply: () => notImplemented(task, `mutation ${id} ${name}`),
});

function elements(root: Element): Element[] {
  return [...walk(root)].filter((e) => e.tag !== "#document");
}

/** M01: every class name replaced by a stable hash, as CSS-module builds do. */
function hashClasses(root: Element, rng: Rng): void {
  const salt = rng.u32().toString(36);
  for (const el of elements(root)) {
    const cls = el.classList;
    if (cls.length === 0) continue;
    el.setAttr("class", cls.map((c) => `_${hash32(salt + c).toString(36).slice(0, 6)}`).join(" "));
  }
}

/** M02: wrap random elements (often target ancestors) in extra containers. */
function insertWrappers(root: Element, rng: Rng): void {
  const all = elements(root).filter((e) => e.parent && e.parent.tag !== "#document" && !["html", "head", "body", "tr", "td", "th", "thead", "tbody", "li", "option"].includes(e.tag));
  const count = Math.max(1, Math.floor(all.length * 0.08));
  for (let i = 0; i < count; i++) {
    const el = rng.pick(all);
    const parent = el.parent;
    if (!parent) continue;
    const idx = parent.children.indexOf(el);
    const wrap = new Element(rng.pick(["div", "span", "div", "section"]));
    if (rng.bool(0.5)) wrap.setAttr("class", `w${rng.int(0, 999)}`);
    parent.insertAt(idx, wrap);
    wrap.append(el);
  }
}

/** M03: reorder children of list-like containers. */
function reorderSiblings(root: Element, rng: Rng): void {
  const containers = elements(root).filter((e) => ["ul", "ol", "tbody", "section", "nav", "footer", "fieldset", "aside"].includes(e.tag));
  for (const c of containers) {
    if (!rng.bool(0.5)) continue;
    const kids = c.children.slice();
    const els = kids.filter((k): k is Element => k.kind === "element" && k.tag !== "legend" && !/^h[1-6]$/.test(k.tag));
    if (els.length < 2) continue;
    const shuffled = rng.shuffle(els);
    let j = 0;
    c.children = kids.map((k) => (k.kind === "element" && els.includes(k) ? (shuffled[j++] as Element) : k));
    for (const k of c.children) k.parent = c;
  }
}

/** M04: reword button, link and label text using synonym groups. */
function reword(root: Element, rng: Rng): void {
  for (const el of elements(root)) {
    if (!["button", "a", "label", "legend"].includes(el.tag)) continue;
    for (const child of el.children) {
      if (child.kind !== "text") continue;
      const t = child.data.trim();
      const group = synonymGroup(t, ACTION_SYNONYMS) ?? synonymGroup(t, FIELD_LABELS);
      if (!group || !rng.bool(0.6)) continue;
      const choices = group.filter((g) => g !== t);
      if (choices.length > 0) child.data = rng.pick(choices);
    }
  }
}

/** M05: ids regenerated in machine style, some dropped entirely. */
function churnIds(root: Element, rng: Rng): void {
  const renames = new Map<string, string>();
  for (const el of elements(root)) {
    const id = el.getAttr("id");
    if (id === null) continue;
    if (rng.bool(0.3)) {
      el.removeAttr("id");
      renames.set(id, "");
      continue;
    }
    const next = `${id.split("-")[0]}-${rng.u32().toString(36).slice(0, 5)}`;
    el.setAttr("id", next);
    renames.set(id, next);
  }
  // keep label[for] pointing at the right control where the id survived
  for (const el of elements(root)) {
    const f = el.getAttr("for");
    if (f === null) continue;
    const to = renames.get(f);
    if (to === undefined) continue;
    if (to === "") el.removeAttr("for");
    else el.setAttr("for", to);
  }
}

export const MUTATIONS: readonly MutationOp[] = [
  { id: "M01", name: "class-hash", severity: 1, task: "TB-210", implemented: true, apply: hashClasses },
  { id: "M02", name: "wrapper-insert", severity: 1, task: "TB-210", implemented: true, apply: insertWrappers },
  { id: "M03", name: "sibling-reorder", severity: 2, task: "TB-210", implemented: true, apply: reorderSiblings },
  { id: "M04", name: "reword", severity: 2, task: "TB-210", implemented: true, apply: reword },
  { id: "M05", name: "id-churn", severity: 1, task: "TB-210", implemented: true, apply: churnIds },
  pending("M06", "lookalike-duplicate", 3, "TB-211"),
  pending("M07", "shadow-nest", 2, "TB-212"),
  pending("M08", "language-swap", 3, "TB-215"),
  pending("M09", "layout-shift", 2, "TB-216"),
  pending("M10", "attribute-churn", 1, "TB-213"),
  pending("M11", "table-column-reorder", 2, "TB-214"),
  pending("M12", "text-split", 1, "TB-217"),
  pending("M13", "icon-only", 3, "TB-218"),
  pending("M14", "element-retag", 2, "TB-219"),
  pending("M15", "modal-overlay", 2, "TB-220"),
  pending("M16", "pagination-shift", 3, "TB-221"),
  pending("M17", "list-virtualisation", 3, "TB-222"),
  pending("M18", "framework-rerender", 1, "TB-223"),
  pending("M19", "form-restructure", 2, "TB-224"),
  pending("M20", "content-insertion", 1, "TB-225"),
  pending("M21", "target-removed", 3, "TB-226"),
  pending("M22", "near-duplicate-row", 3, "TB-227"),
  pending("M23", "responsive-collapse", 2, "TB-228"),
  pending("M24", "compound-release", 3, "TB-229"),
];

export function availableMutations(): MutationOp[] {
  return MUTATIONS.filter((m) => m.implemented);
}

export function getMutation(id: string): MutationOp | undefined {
  return MUTATIONS.find((m) => m.id === id);
}

/**
 * Apply `count` distinct operators chosen from `pool`. Returns the ids
 * applied, in order. Throws for pending operators.
 */
export function mutate(root: Element, rng: Rng, pool: readonly MutationOp[], count: number): MutationId[] {
  const chosen = rng.shuffle(pool).slice(0, Math.min(count, pool.length));
  for (const op of chosen) op.apply(root, rng);
  return chosen.map((op) => op.id);
}

/** Used by tests: remove a subtree without touching truth tags elsewhere. */
export function removeElement(el: Element): void {
  detach(el);
}

export function insertBanner(root: Element, text: string): void {
  const body = [...walk(root)].find((e) => e.tag === "body");
  if (!body) return;
  const banner = new Element("div");
  banner.setAttr("role", "status");
  banner.append(new Text(text));
  body.insertAt(0, banner);
}
