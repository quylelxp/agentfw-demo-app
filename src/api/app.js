import { readFile } from "node:fs/promises";
import { createStore } from "./todos.js";

const WEB_DIR = new URL("../../web/", import.meta.url);
// The frontend is static: these files are all the backend serves outside /api and /healthz.
const STATIC = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/main.js": ["main.js", "text/javascript; charset=utf-8"],
  "/render.js": ["render.js", "text/javascript; charset=utf-8"],
  "/style.css": ["style.css", "text/css; charset=utf-8"],
};

function json(res, status, body) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

async function readJSON(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 10_000) throw new Error("body too large");
  }
  return raw ? JSON.parse(raw) : {};
}

const parseFilter = (url) => url.searchParams.get("filter") ?? "all";
const parseQuery = (url) => url.searchParams.get("q") ?? "";

// createApp returns the request handler; tests call it through a real http.Server.
export function createApp({ version = "dev", store = createStore() } = {}) {
  const startedAt = new Date().toISOString();
  return async function handle(req, res) {
    const url = new URL(req.url, "http://localhost");
    try {
      if (req.method === "GET" && url.pathname === "/healthz") return json(res, 200, { ok: true });
      if (req.method === "GET" && url.pathname === "/api/version") return json(res, 200, { sha: version, startedAt });
      if (req.method === "GET" && url.pathname === "/api/stats") return json(res, 200, store.stats());
      if (req.method === "GET" && url.pathname === "/api/todos") return json(res, 200, store.list(parseFilter(url), parseQuery(url)));
      if (req.method === "POST" && url.pathname === "/api/todos") {
        const body = await readJSON(req);
        return json(res, 201, store.add(body.title, body.due, body.note));
      }
      const m = url.pathname.match(/^\/api\/todos\/(\d+)$/);
      if (req.method === "PATCH" && m) {
        const body = await readJSON(req);
        const item = store.update(Number(m[1]), body);
        return item ? json(res, 200, item) : json(res, 404, { error: "not found" });
      }
      const file = req.method === "GET" && STATIC[url.pathname];
      if (file) {
        res.writeHead(200, { "content-type": file[1] });
        return res.end(await readFile(new URL(file[0], WEB_DIR)));
      }
      return json(res, 404, { error: "not found" });
    } catch (e) {
      return json(res, 400, { error: e.message });
    }
  };
}
