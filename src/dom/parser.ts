import { Attr, Comment, Element, Text } from "./node.js";
import { decodeEntities } from "./entities.js";

/**
 * A forgiving HTML parser covering the subset described in SPEC §2.2:
 * start/end tags, quoted, unquoted and boolean attributes, void elements,
 * raw-text elements, comments, doctype, character references, and the most
 * common implied end tags (p, li, option, tr, td, th, dt, dd).
 *
 * It is not a full HTML5 tree builder. Table foster-parenting, the adoption
 * agency algorithm, template contents and foreign content are tracked as
 * TB-104 and TB-105.
 */

export const VOID_ELEMENTS = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input",
  "link", "meta", "source", "track", "wbr",
]);

const RAW_TEXT = new Set(["script", "style", "textarea", "title"]);

/** Tags that implicitly close an open element of the given name. */
const IMPLIED_CLOSE: Record<string, Set<string>> = {
  p: new Set(["p", "div", "ul", "ol", "table", "form", "section", "header", "footer", "nav", "h1", "h2", "h3", "h4", "h5", "h6"]),
  li: new Set(["li"]),
  option: new Set(["option", "optgroup"]),
  tr: new Set(["tr"]),
  td: new Set(["td", "th", "tr"]),
  th: new Set(["td", "th", "tr"]),
  dt: new Set(["dt", "dd"]),
  dd: new Set(["dt", "dd"]),
};

export interface ParseResult {
  root: Element;
  doctype: string | null;
}

export function parseHTML(html: string): ParseResult {
  const root = new Element("#document");
  const stack: Element[] = [root];
  let doctype: string | null = null;
  let i = 0;
  const n = html.length;

  const current = (): Element => stack[stack.length - 1] as Element;

  const appendText = (data: string): void => {
    if (data.length === 0) return;
    const cur = current();
    const last = cur.children[cur.children.length - 1];
    if (last && last.kind === "text") last.data += data;
    else cur.append(new Text(data));
  };

  while (i < n) {
    const lt = html.indexOf("<", i);
    if (lt < 0) {
      appendText(decodeEntities(html.slice(i)));
      break;
    }
    if (lt > i) appendText(decodeEntities(html.slice(i, lt)));
    i = lt;

    if (html.startsWith("<!--", i)) {
      const end = html.indexOf("-->", i + 4);
      const stop = end < 0 ? n : end;
      current().append(new Comment(html.slice(i + 4, stop)));
      i = end < 0 ? n : end + 3;
      continue;
    }
    if (html.startsWith("<!", i) || html.startsWith("<?", i)) {
      const end = html.indexOf(">", i);
      const body = html.slice(i + 2, end < 0 ? n : end);
      if (/^doctype/i.test(body)) doctype = body.slice(7).trim();
      i = end < 0 ? n : end + 1;
      continue;
    }
    if (html.startsWith("</", i)) {
      const m = /^<\/\s*([A-Za-z][A-Za-z0-9:-]*)\s*>/.exec(html.slice(i, i + 256));
      if (!m) {
        appendText("<");
        i += 1;
        continue;
      }
      closeTag(stack, (m[1] as string).toLowerCase());
      i += m[0].length;
      continue;
    }

    const tag = readStartTag(html, i);
    if (!tag) {
      appendText("<");
      i += 1;
      continue;
    }
    i = tag.end;
    const name = tag.name;

    // implied end tags
    for (;;) {
      const open = current();
      const closers = IMPLIED_CLOSE[open.tag];
      if (closers && closers.has(name)) stack.pop();
      else break;
    }

    const el = new Element(name, tag.attrs);
    current().append(el);
    if (VOID_ELEMENTS.has(name) || tag.selfClosing) continue;

    if (RAW_TEXT.has(name)) {
      const closeRe = new RegExp(`</${name}\\s*>`, "i");
      const rest = html.slice(i);
      const m = closeRe.exec(rest);
      const body = m ? rest.slice(0, m.index) : rest;
      if (body.length > 0) {
        el.append(new Text(name === "textarea" || name === "title" ? decodeEntities(body) : body));
      }
      i += m ? m.index + m[0].length : rest.length;
      continue;
    }
    stack.push(el);
  }

  return { root, doctype };
}

function closeTag(stack: Element[], name: string): void {
  for (let k = stack.length - 1; k > 0; k--) {
    if ((stack[k] as Element).tag === name) {
      stack.length = k;
      return;
    }
  }
  // stray end tag: ignored, as browsers do
}

interface StartTag {
  name: string;
  attrs: Attr[];
  selfClosing: boolean;
  end: number;
}

function readStartTag(html: string, start: number): StartTag | null {
  let i = start + 1;
  const n = html.length;
  const nameMatch = /^[A-Za-z][A-Za-z0-9:-]*/.exec(html.slice(i, i + 64));
  if (!nameMatch) return null;
  const name = nameMatch[0].toLowerCase();
  i += nameMatch[0].length;
  const attrs: Attr[] = [];
  const seen = new Set<string>();
  let selfClosing = false;

  while (i < n) {
    while (i < n && /\s/.test(html[i] as string)) i++;
    const ch = html[i];
    if (ch === undefined) break;
    if (ch === ">") {
      i++;
      return { name, attrs, selfClosing, end: i };
    }
    if (ch === "/" && html[i + 1] === ">") {
      return { name, attrs, selfClosing: true, end: i + 2 };
    }
    if (ch === "/") {
      i++;
      continue;
    }
    let j = i;
    while (j < n && !/[\s=>/]/.test(html[j] as string)) j++;
    const attrName = html.slice(i, j).toLowerCase();
    i = j;
    while (i < n && /\s/.test(html[i] as string)) i++;
    let value = "";
    if (html[i] === "=") {
      i++;
      while (i < n && /\s/.test(html[i] as string)) i++;
      const q = html[i];
      if (q === '"' || q === "'") {
        const close = html.indexOf(q, i + 1);
        const stop = close < 0 ? n : close;
        value = html.slice(i + 1, stop);
        i = close < 0 ? n : close + 1;
      } else {
        let k = i;
        while (k < n && !/[\s>]/.test(html[k] as string)) k++;
        value = html.slice(i, k);
        i = k;
      }
    }
    if (attrName.length > 0 && !seen.has(attrName)) {
      seen.add(attrName);
      attrs.push({ name: attrName, value: decodeEntities(value) });
    }
  }
  return { name, attrs, selfClosing, end: n };
}
