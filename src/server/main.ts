import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Local server for the editor and run viewer (SPEC §13). Serves the built
 * web UI from dist/web and a JSON API. Only /api/health exists today.
 */
const here = fileURLToPath(new URL(".", import.meta.url));
const repo = resolve(here, "../../..");
const webRoot = join(repo, "dist", "web");
const staticRoot = join(repo, "web");
const port = parseInt(process.env.TASKBOT_PORT ?? "7420", 10);

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
};

const PENDING: Record<string, string> = {
  "/api/workflows": "TB-801",
  "/api/runs": "TB-805",
  "/api/queue": "TB-806",
  "/api/robots": "TB-807",
  "/api/record": "TB-703",
};

function send(res: import("node:http").ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  if (url.pathname === "/api/health") return send(res, 200, { ok: true, version: "0.1.0" });
  for (const [prefix, task] of Object.entries(PENDING)) {
    if (url.pathname.startsWith(prefix)) return send(res, 501, { error: "not implemented", task });
  }
  const rel = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
  for (const base of [webRoot, staticRoot]) {
    const file = normalize(join(base, rel));
    if (!file.startsWith(base)) break;
    if (existsSync(file) && statSync(file).isFile()) {
      res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
      createReadStream(file).pipe(res);
      return;
    }
  }
  send(res, 404, { error: "not found" });
});

server.listen(port, "127.0.0.1", () => {
  console.log(`taskbot editor on http://127.0.0.1:${port}`);
});
