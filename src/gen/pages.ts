import { Element, Text, walk } from "../dom/node.js";
import { isInteractive } from "../dom/query.js";
import { Rng } from "../util/rng.js";
import { ACTION_SYNONYMS, ADJECTIVES, CLASS_WORDS, FIELD_LABELS, NOUNS, SECTION_TITLES } from "./vocab.js";

/**
 * Seeded page generator (SPEC §5.2). A page is a function of (seed, index):
 * the same pair always produces the same tree, so a million-page corpus never
 * needs to be stored. Interactive elements are tagged with ground-truth
 * identities that mutations carry along.
 *
 * Implemented archetypes: login, table, catalog, settings. The remaining
 * archetypes (checkout, dashboard, wizard, inbox, calendar, kanban, report,
 * admin list with bulk actions) are TB-201.
 */
export type Archetype = "login" | "table" | "catalog" | "settings";
export const ARCHETYPES: readonly Archetype[] = ["login", "table", "catalog", "settings"];

export interface GeneratedPage {
  seed: number;
  index: number;
  archetype: Archetype;
  root: Element;
  /** Ground-truth identities of every tagged interactive element. */
  targets: string[];
}

type Child = Element | string;

function h(tag: string, attrs: Record<string, string | null | undefined> = {}, ...children: Child[]): Element {
  const el = new Element(tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined) el.setAttr(k, v);
  for (const c of children) el.append(typeof c === "string" ? new Text(c) : c);
  return el;
}

class Ctx {
  constructor(readonly rng: Rng) {}

  classes(n?: number): string {
    const count = n ?? this.rng.int(0, 3);
    const out = new Set<string>();
    for (let i = 0; i < count; i++) out.add(this.rng.pick(CLASS_WORDS));
    return [...out].join(" ");
  }

  maybeId(prefix: string, p = 0.4): string | null {
    if (!this.rng.bool(p)) return null;
    // a third of ids look machine-generated, as many frameworks emit
    return this.rng.bool(0.33) ? `${prefix}-${this.rng.u32().toString(36).slice(0, 5)}` : prefix;
  }

  action(): string {
    return this.rng.pick(this.rng.pick(ACTION_SYNONYMS));
  }

  field(): string {
    return (this.rng.pick(FIELD_LABELS) as string[])[0] as string;
  }

  noun(): string {
    return this.rng.pick(NOUNS);
  }
}

export function generatePage(seed: number, index: number): GeneratedPage {
  const rng = new Rng(seed).fork(index);
  const ctx = new Ctx(rng);
  const archetype = rng.pick(ARCHETYPES);

  const main = h("main", { class: ctx.classes(), id: ctx.maybeId("main", 0.5) });
  switch (archetype) {
    case "login":
      buildLogin(ctx, main);
      break;
    case "table":
      buildTable(ctx, main);
      break;
    case "catalog":
      buildCatalog(ctx, main);
      break;
    case "settings":
      buildSettings(ctx, main);
      break;
  }

  const body = h("body", { class: ctx.classes() }, buildHeader(ctx), main, buildFooter(ctx));
  const html = h("html", { lang: "en" }, h("head", {}, h("title", {}, `${ctx.noun()} ${archetype}`)), body);
  const root = new Element("#document");
  root.append(html);

  const targets: string[] = [];
  let n = 0;
  for (const el of walk(root)) {
    if (isInteractive(el) && el.tag !== "option") {
      el.truth = `p${index}:t${n++}`;
      targets.push(el.truth);
    }
  }
  return { seed, index, archetype, root, targets };
}

function buildHeader(ctx: Ctx): Element {
  const { rng } = ctx;
  const links: Element[] = [];
  const count = rng.int(3, 7);
  for (let i = 0; i < count; i++) {
    links.push(h("li", { class: ctx.classes(1) }, h("a", { href: `/${ctx.noun().toLowerCase()}s`, class: ctx.classes() }, `${ctx.noun()}s`)));
  }
  const search = h(
    "form",
    { role: "search", class: ctx.classes() },
    h("input", { type: "search", name: "q", placeholder: "Search", id: ctx.maybeId("q") }),
    h("button", { type: "submit", class: ctx.classes(2) }, "Search"),
  );
  return h("header", { class: ctx.classes() }, h("nav", { class: ctx.classes() }, h("ul", { class: ctx.classes() }, ...links)), search);
}

function buildFooter(ctx: Ctx): Element {
  const items: Child[] = [];
  for (let i = 0; i < ctx.rng.int(2, 5); i++) {
    items.push(h("a", { href: `/page/${i}`, class: ctx.classes() }, ctx.rng.pick(["Help", "Terms", "Contact", "About", "Status"])));
  }
  return h("footer", { class: ctx.classes() }, ...items);
}

function labelledInput(ctx: Ctx, label: string, type: string): Element {
  const id = ctx.maybeId(label.toLowerCase().replace(/\s+/g, "-"), 0.7);
  const input = h("input", { type, name: label.toLowerCase().replace(/\s+/g, "_"), id, class: ctx.classes() });
  if (id && ctx.rng.bool(0.7)) {
    return h("div", { class: ctx.classes() }, h("label", { for: id }, label), input);
  }
  return h("label", { class: ctx.classes() }, label, input);
}

function buildLogin(ctx: Ctx, main: Element): void {
  const form = h(
    "form",
    { class: ctx.classes(), id: ctx.maybeId("login-form") },
    h("h1", {}, ctx.rng.pick(["Welcome back", "Sign in to continue", "Account access"])),
    labelledInput(ctx, "Email", "email"),
    labelledInput(ctx, "Password", "password"),
    h("label", { class: ctx.classes() }, h("input", { type: "checkbox", name: "remember" }), "Remember me"),
    h("button", { type: "submit", class: ctx.classes(2), id: ctx.maybeId("submit") }, "Sign in"),
    h("a", { href: "/reset", class: ctx.classes() }, "Forgot password?"),
  );
  main.append(form);
}

function buildTable(ctx: Ctx, main: Element): void {
  const { rng } = ctx;
  const noun = ctx.noun();
  const cols = ["Name", "Status", "Owner", "Updated"].slice(0, rng.int(2, 4));
  const head = h("thead", {}, h("tr", {}, ...cols.map((c) => h("th", {}, c)), h("th", {}, "Actions")));
  const rows: Element[] = [];
  const rowCount = rng.int(5, 25);
  for (let r = 0; r < rowCount; r++) {
    const cells = cols.map((c) =>
      h("td", { class: ctx.classes(1) }, c === "Status" ? rng.pick(ADJECTIVES) : `${noun} ${rng.int(100, 99999)}`),
    );
    const actions = h(
      "td",
      { class: ctx.classes(1) },
      h("button", { type: "button", class: ctx.classes(), "data-action": "edit" }, "Edit"),
      h("button", { type: "button", class: ctx.classes(), "data-action": "delete" }, "Delete"),
    );
    rows.push(h("tr", { class: ctx.classes(1) }, ...cells, actions));
  }
  main.append(h("h1", {}, `${noun}s`));
  main.append(
    h(
      "div",
      { class: ctx.classes(), role: "toolbar" },
      h("button", { type: "button", class: ctx.classes(2) }, `New ${noun.toLowerCase()}`),
      h("button", { type: "button", class: ctx.classes(1) }, ctx.action()),
    ),
  );
  main.append(h("table", { class: ctx.classes() }, head, h("tbody", {}, ...rows)));
  main.append(
    h(
      "nav",
      { class: ctx.classes(), "aria-label": "Pagination" },
      h("a", { href: "?page=1" }, "Previous"),
      h("a", { href: "?page=3" }, "Next"),
    ),
  );
}

function buildCatalog(ctx: Ctx, main: Element): void {
  const { rng } = ctx;
  const cards: Element[] = [];
  const count = rng.int(6, 24);
  for (let i = 0; i < count; i++) {
    const name = `${rng.pick(ADJECTIVES)} ${ctx.noun()}`;
    cards.push(
      h(
        "article",
        { class: ctx.classes(2) },
        h("h3", {}, name),
        h("p", { class: ctx.classes(1) }, `${rng.int(1, 999)}.${rng.int(10, 99)}`),
        h("a", { href: `/item/${i}`, class: ctx.classes() }, "View"),
        h("button", { type: "button", class: ctx.classes(2), "data-field": `item-${i}` }, "Add to cart"),
      ),
    );
  }
  const filters = h(
    "aside",
    { class: ctx.classes() },
    h("h2", {}, "Filter"),
    h("select", { name: "sort" }, h("option", { value: "new" }, "Newest"), h("option", { value: "price" }, "Price")),
    h("button", { type: "button", class: ctx.classes() }, "Apply"),
  );
  main.append(filters);
  main.append(h("section", { class: ctx.classes() }, h("h1", {}, rng.pick(SECTION_TITLES)), ...cards));
}

function buildSettings(ctx: Ctx, main: Element): void {
  const { rng } = ctx;
  const sections: Element[] = [];
  const count = rng.int(2, 5);
  for (let s = 0; s < count; s++) {
    const fields: Element[] = [];
    for (let f = 0; f < rng.int(2, 6); f++) fields.push(labelledInput(ctx, ctx.field(), rng.pick(["text", "email", "tel", "text"])));
    sections.push(
      h(
        "fieldset",
        { class: ctx.classes() },
        h("legend", {}, rng.pick(SECTION_TITLES)),
        ...fields,
        h("button", { type: "button", class: ctx.classes(2) }, "Save"),
      ),
    );
  }
  main.append(h("h1", {}, "Settings"));
  main.append(h("form", { class: ctx.classes() }, ...sections, h("button", { type: "submit" }, "Save changes"), h("button", { type: "reset" }, "Cancel")));
}
