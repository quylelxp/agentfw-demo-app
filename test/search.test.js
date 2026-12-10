import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createApp } from "../src/app.js";
import { createStore } from "../src/todos.js";

function seeded() {
  const s = createStore();
  s.add("Buy Milk");
  const b = s.add("write docs (v1.0)");
  s.add("call milkman");
  s.setDone(b.id, true);
  return s;
}

async function withServer(fn) {
  const store = seeded();
  const server = createServer(createApp({ version: "test-sha", store }));
  await new Promise((r) => server.listen(0, r));
  try {
    await fn(`http://127.0.0.1:${server.address().port}`);
  } finally {
    server.close();
  }
}
const titles = (l) => l.map((t) => t.title);

test("store: case-insensitive substring search", () => {
  const s = seeded();
  assert.deepEqual(titles(s.list("all", "MILK")), ["Buy Milk", "call milkman"]);
  assert.deepEqual(titles(s.list("all", "ocs")), ["write docs (v1.0)"]);
});

test("store: empty/whitespace q returns all", () => {
  const s = seeded();
  assert.equal(s.list("all", "").length, 3);
  assert.equal(s.list("all", "   ").length, 3);
});

test("store: q combined with filter", () => {
  const s = seeded();
  assert.deepEqual(titles(s.list("active", "milk")), ["Buy Milk", "call milkman"]);
  assert.deepEqual(titles(s.list("done", "docs")), ["write docs (v1.0)"]);
  assert.deepEqual(s.list("done", "milk"), []);
});

test("store: length limit and literal matching", () => {
  const s = seeded();
  assert.deepEqual(s.list("all", "x".repeat(100)), []);
  assert.throws(() => s.list("all", "x".repeat(101)), /search is too long/);
  assert.deepEqual(titles(s.list("all", "(v1.0)")), ["write docs (v1.0)"]);
  assert.deepEqual(s.list("all", "v1.0(").length, 0);
  assert.deepEqual(s.list("all", ".*"), []);
});

test("api: q filters, combines with filter, empty q, too long", () =>
  withServer(async (base) => {
    const get = async (p) => (await fetch(base + p));
    assert.deepEqual(titles(await (await get("/api/todos?q=milk")).json()), ["Buy Milk", "call milkman"]);
    assert.deepEqual(titles(await (await get("/api/todos?filter=done&q=docs")).json()), ["write docs (v1.0)"]);
    assert.equal((await (await get("/api/todos?q=")).json()).length, 3);
    const r = await get("/api/todos?q=" + "x".repeat(101));
    assert.equal(r.status, 400);
    assert.deepEqual(await r.json(), { error: "search is too long (max 100)" });
  }));

test("page: search lists matches and escapes q", () =>
  withServer(async (base) => {
    const html = await (await fetch(base + "/?q=Foo")).text();
    assert.ok(html.includes('value="Foo"'));
    const m = await (await fetch(base + "/?q=milk")).text();
    assert.ok(m.includes("Buy Milk") && m.includes("milkman") && !m.includes("write docs"));
    const x = await (await fetch(base + "/?q=" + encodeURIComponent('"><script>'))).text();
    assert.ok(!x.includes('"><script>'));
    assert.ok(x.includes("&#34;"));
    const long = await fetch(base + "/?q=" + "a".repeat(150));
    assert.equal(long.status, 200);
  }));

test("page: filter links keep q, form keeps filter", () =>
  withServer(async (base) => {
    const html = await (await fetch(base + "/?q=foo&filter=done")).text();
    assert.ok(html.includes("q=foo"));
    assert.ok(html.includes('<input type="hidden" name="filter" value="done">'));
    const d = await (await fetch(base + "/")).text();
    assert.ok(!d.includes('type="hidden"'));
  }));
