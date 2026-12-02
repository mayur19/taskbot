/**
 * A deliberately small DOM: elements, text and comments, with attribute order
 * preserved. It is just enough for the page generator, the mutation operators
 * and the selector engine to work without a browser (SPEC §2).
 *
 * `truth` is the ground-truth identity used only by the accuracy runner. The
 * matcher never reads it; it sees pages through `ElementView` (see view.ts).
 */
export type Node = Element | Text | Comment;

export interface Attr {
  name: string;
  value: string;
}

export class Element {
  readonly kind = "element" as const;
  tag: string;
  attrs: Attr[];
  children: Node[] = [];
  parent: Element | null = null;
  /** Ground-truth identity; survives mutation, invisible to matchers. */
  truth: string | null = null;

  constructor(tag: string, attrs: Attr[] = []) {
    this.tag = tag.toLowerCase();
    this.attrs = attrs;
  }

  getAttr(name: string): string | null {
    for (const a of this.attrs) if (a.name === name) return a.value;
    return null;
  }

  hasAttr(name: string): boolean {
    return this.attrs.some((a) => a.name === name);
  }

  setAttr(name: string, value: string): void {
    for (const a of this.attrs) {
      if (a.name === name) {
        a.value = value;
        return;
      }
    }
    this.attrs.push({ name, value });
  }

  removeAttr(name: string): void {
    this.attrs = this.attrs.filter((a) => a.name !== name);
  }

  get classList(): string[] {
    const v = this.getAttr("class");
    return v ? v.split(/\s+/).filter(Boolean) : [];
  }

  append(child: Node): void {
    detach(child);
    child.parent = this;
    this.children.push(child);
  }

  insertAt(index: number, child: Node): void {
    detach(child);
    child.parent = this;
    this.children.splice(index, 0, child);
  }

  get elementChildren(): Element[] {
    return this.children.filter((c): c is Element => c.kind === "element");
  }
}

export class Text {
  readonly kind = "text" as const;
  data: string;
  parent: Element | null = null;

  constructor(data: string) {
    this.data = data;
  }
}

export class Comment {
  readonly kind = "comment" as const;
  data: string;
  parent: Element | null = null;

  constructor(data: string) {
    this.data = data;
  }
}

export function detach(node: Node): void {
  const p = node.parent;
  if (!p) return;
  const i = p.children.indexOf(node);
  if (i >= 0) p.children.splice(i, 1);
  node.parent = null;
}

export function indexInParent(node: Node): number {
  return node.parent ? node.parent.children.indexOf(node) : -1;
}

/** Depth-first, document-order walk over elements (including root). */
export function* walk(root: Element): Generator<Element> {
  const stack: Element[] = [root];
  while (stack.length > 0) {
    const el = stack.pop() as Element;
    yield el;
    const kids = el.elementChildren;
    for (let i = kids.length - 1; i >= 0; i--) stack.push(kids[i] as Element);
  }
}

/** Concatenated text of all descendant text nodes, whitespace-collapsed. */
export function textContent(el: Element): string {
  const parts: string[] = [];
  const visit = (n: Node): void => {
    if (n.kind === "text") parts.push(n.data);
    else if (n.kind === "element") {
      if (n.tag === "script" || n.tag === "style") return;
      for (const c of n.children) visit(c);
    }
  };
  visit(el);
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

export function ancestors(el: Element): Element[] {
  const out: Element[] = [];
  let p = el.parent;
  while (p) {
    out.push(p);
    p = p.parent;
  }
  return out;
}

export function depth(el: Element): number {
  let d = 0;
  let p = el.parent;
  while (p) {
    d++;
    p = p.parent;
  }
  return d;
}

/** Deep clone. Ground-truth identities are copied. */
export function cloneTree(el: Element): Element {
  const copy = new Element(el.tag, el.attrs.map((a) => ({ ...a })));
  copy.truth = el.truth;
  for (const c of el.children) {
    if (c.kind === "element") copy.append(cloneTree(c));
    else if (c.kind === "text") copy.append(new Text(c.data));
    else copy.append(new Comment(c.data));
  }
  return copy;
}

export function findByTruth(root: Element, truth: string): Element | null {
  for (const el of walk(root)) if (el.truth === truth) return el;
  return null;
}
