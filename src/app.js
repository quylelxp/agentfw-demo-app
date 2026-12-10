import { createStore, FILTERS, MAX_QUERY } from "./todos.js";
import { renderPage } from "./page.js";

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
      if (req.method === "GET" && url.pathname === "/api/todos") return json(res, 200, store.list(parseFilter(url), parseQuery(url)));
      if (req.method === "POST" && url.pathname === "/api/todos") {
        const body = await readJSON(req);
        return json(res, 201, store.add(body.title));
      }
      const m = url.pathname.match(/^\/api\/todos\/(\d+)$/);
      if (req.method === "PATCH" && m) {
        const body = await readJSON(req);
        const item = store.setDone(Number(m[1]), body.done);
        return item ? json(res, 200, item) : json(res, 404, { error: "not found" });
      }
      if (req.method === "GET" && url.pathname === "/") {
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        const f = parseFilter(url);
        const filter = FILTERS.includes(f) ? f : "all";
        const q = parseQuery(url).trim().slice(0, MAX_QUERY);
        return res.end(renderPage({ todos: store.list(filter, q), filter, q, remaining: store.remaining(), version }));
      }
      return json(res, 404, { error: "not found" });
    } catch (e) {
      return json(res, 400, { error: e.message });
    }
  };
}
