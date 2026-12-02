import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cloneTree } from "../dom/node.js";
import { serializeDocument } from "../dom/serialize.js";
import { Rng } from "../util/rng.js";
import { generatePage } from "./pages.js";
import { availableMutations, mutate } from "./mutate.js";

/**
 * Writes a small sample of generated pages and their mutated versions to
 * disk for inspection in a browser. The accuracy runner never needs files;
 * it regenerates pages from the seed.
 *
 *   npm run gen -- --pages 20 --seed 1 --out corpus/sample
 */
function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? (process.argv[i + 1] as string) : fallback;
}

const pages = parseInt(arg("pages", "20"), 10);
const seed = parseInt(arg("seed", "1"), 10);
const out = arg("out", "corpus/sample");
mkdirSync(out, { recursive: true });

for (let i = 0; i < pages; i++) {
  const page = generatePage(seed, i);
  const mutated = cloneTree(page.root);
  const ops = mutate(mutated, new Rng(seed ^ 0x5bd1e995).fork(i), availableMutations(), 3);
  writeFileSync(join(out, `${i}-original.html`), serializeDocument(page.root));
  writeFileSync(join(out, `${i}-mutated.html`), `<!-- ${ops.join(",")} -->` + serializeDocument(mutated));
}
console.log(`wrote ${pages * 2} files to ${out}`);
