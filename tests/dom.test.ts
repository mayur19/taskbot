import { test } from "node:test";
import assert from "node:assert/strict";
import { parseHTML } from "../src/dom/parser.js";
import { serialize } from "../src/dom/serialize.js";
import { textContent, walk, Element } from "../src/dom/node.js";
import { cssPath, resolveCssPath } from "../src/dom/query.js";

test("parses nested elements, attributes and text", () => {
  const { root, doctype } = parseHTML(`<!doctype html><html><body><div id=a class="x y"><p>Hi &amp; bye</p><input disabled value='v'></div></body></html>`);
  assert.equal(doctype, "html");
  const div = [...walk(root)].find((e) => e.getAttr("id") === "a") as Element;
  assert.deepEqual(div.classList, ["x", "y"]);
  assert.equal(textContent(div), "Hi & bye");
  const input = div.elementChildren[1] as Element;
  assert.equal(input.tag, "input");
  assert.equal(input.getAttr("disabled"), "");
  assert.equal(input.getAttr("value"), "v");
});

test("implied end tags close p and li", () => {
  const { root } = parseHTML("<ul><li>one<li>two</ul><p>a<p>b");
  const lis = [...walk(root)].filter((e) => e.tag === "li");
  assert.equal(lis.length, 2);
  assert.equal(textContent(lis[1] as Element), "two");
  const ps = [...walk(root)].filter((e) => e.tag === "p");
  assert.equal(ps.length, 2);
  assert.equal((ps[0] as Element).parent, (ps[1] as Element).parent);
});

test("raw text elements keep their content", () => {
  const { root } = parseHTML("<script>if (a < b) { x = '</div>' }</script><b>t</b>");
  const script = [...walk(root)].find((e) => e.tag === "script") as Element;
  assert.match((script.children[0] as { data: string }).data, /a < b/);
});

test("comments and stray end tags", () => {
  const { root } = parseHTML("<div><!-- note --></span>x</div>");
  assert.equal(serialize(root), "<div><!-- note -->x</div>");
});

test("serialise then parse is stable", () => {
  const src = `<div class="a"><a href="/x?a=1&amp;b=2">L &lt;3</a><br><img alt="q&quot;"></div>`;
  const once = serialize(parseHTML(src).root);
  const twice = serialize(parseHTML(once).root);
  assert.equal(once, twice);
});

test("css path round-trips", () => {
  const { root } = parseHTML("<html><body><div></div><div><span></span><span id=t></span></div></body></html>");
  const t = [...walk(root)].find((e) => e.getAttr("id") === "t") as Element;
  const path = cssPath(t);
  assert.equal(path, "html:nth-of-type(1) > body:nth-of-type(1) > div:nth-of-type(2) > span:nth-of-type(2)");
  assert.equal(resolveCssPath(root, path), t);
});
