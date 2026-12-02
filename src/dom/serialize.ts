import { Element, Node } from "./node.js";
import { VOID_ELEMENTS } from "./parser.js";
import { escapeAttr, escapeText } from "./entities.js";

const RAW = new Set(["script", "style"]);

/** Serialise a subtree to HTML. Ground-truth identities are not written. */
export function serialize(node: Node): string {
  const out: string[] = [];
  write(node, out);
  return out.join("");
}

function write(node: Node, out: string[]): void {
  if (node.kind === "text") {
    const p = node.parent;
    out.push(p && RAW.has(p.tag) ? node.data : escapeText(node.data));
    return;
  }
  if (node.kind === "comment") {
    out.push(`<!--${node.data}-->`);
    return;
  }
  const el: Element = node;
  if (el.tag === "#document") {
    for (const c of el.children) write(c, out);
    return;
  }
  out.push("<", el.tag);
  for (const a of el.attrs) {
    out.push(" ", a.name);
    if (a.value !== "") out.push('="', escapeAttr(a.value), '"');
  }
  out.push(">");
  if (VOID_ELEMENTS.has(el.tag)) return;
  for (const c of el.children) write(c, out);
  out.push("</", el.tag, ">");
}

export function serializeDocument(root: Element): string {
  return "<!doctype html>" + serialize(root);
}
