import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createApp } from "../../src/api/app.js";
import { createStore } from "../../src/api/todos.js";

async function withServer(fn) {
  const server = createServer(createApp({ version: "test-sha" }));
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await fn(base);
  } finally {
    server.close();
  }
}

test("store adds, lists and completes todos", () => {
  const s = createStore();
  const a = s.add("  write docs ");
  assert.equal(a.title, "write docs");
  assert.equal(s.list().length, 1);
  assert.equal(s.setDone(a.id, true).done, true);
  assert.equal(s.setDone(999, true), null);
  assert.throws(() => s.add("   "), /required/);
  assert.throws(() => s.add("x".repeat(201)), /too long/);
});

test("health and version endpoints", () =>
  withServer(async (base) => {
    assert.equal((await fetch(`${base}/healthz`)).status, 200);
    const v = await (await fetch(`${base}/api/version`)).json();
    assert.equal(v.sha, "test-sha");
  }));

test("todo API round trip", () =>
  withServer(async (base) => {
    const created = await fetch(`${base}/api/todos`, { method: "POST", body: JSON.stringify({ title: "<b>ship</b>" }) });
    assert.equal(created.status, 201);
    const { id } = await created.json();
    const patched = await fetch(`${base}/api/todos/${id}`, { method: "PATCH", body: JSON.stringify({ done: true }) });
    assert.equal((await patched.json()).done, true);
    assert.equal((await (await fetch(`${base}/api/todos`)).json())[0].title, "<b>ship</b>"); // stored as given; the web escapes it
    assert.equal((await fetch(`${base}/api/todos`, { method: "POST", body: "{}" })).status, 400);
    assert.equal((await fetch(`${base}/nope`)).status, 404);
  }));

async function seed(base, titles, doneIdx = []) {
  for (const [i, title] of titles.entries()) {
    const r = await fetch(`${base}/api/todos`, { method: "POST", body: JSON.stringify({ title }) });
    const { id } = await r.json();
    if (doneIdx.includes(i)) await fetch(`${base}/api/todos/${id}`, { method: "PATCH", body: JSON.stringify({ done: true }) });
  }
}

test("store filters", () => {
  const s = createStore();
  const a = s.add("a");
  s.add("b");
  s.setDone(a.id, true);
  assert.equal(s.list("active").length, 1);
  assert.equal(s.list("done").length, 1);
  assert.equal(s.list("all").length, 2);
  assert.equal(s.list().length, 2);
  assert.deepEqual(s.stats(), { total: 2, remaining: 1, done: 1 });
  assert.throws(() => s.list("bogus"), /invalid filter/);
});

test("API filter", () =>
  withServer(async (base) => {
    await seed(base, ["a", "b", "c"], [0]);
    const get = async (q) => (await fetch(`${base}/api/todos${q}`)).json();
    assert.equal((await get("?filter=active")).length, 2);
    assert.equal((await get("?filter=done")).length, 1);
    assert.equal((await get("?filter=all")).length, 3);
    assert.equal((await get("")).length, 3);
    const bad = await fetch(`${base}/api/todos?filter=bogus`);
    assert.equal(bad.status, 400);
    assert.ok((await bad.json()).error);
  }));

test("stats endpoint", () =>
  withServer(async (base) => {
    const stats = async () => (await fetch(`${base}/api/stats`)).json();
    assert.deepEqual(await stats(), { total: 0, remaining: 0, done: 0 });
    await seed(base, ["one", "two", "three"], [0]);
    assert.deepEqual(await stats(), { total: 3, remaining: 2, done: 1 });
  }));

test("serves the static frontend and nothing else", () =>
  withServer(async (base) => {
    const page = await fetch(`${base}/`);
    assert.equal(page.status, 200);
    assert.match(page.headers.get("content-type"), /text\/html/);
    assert.match(await page.text(), /<script type="module" src="\/main.js">/);
    for (const p of ["/main.js", "/render.js"]) {
      const r = await fetch(base + p);
      assert.equal(r.status, 200);
      assert.match(r.headers.get("content-type"), /javascript/);
    }
    assert.equal((await fetch(`${base}/style.css`)).status, 200);
    assert.equal((await fetch(`${base}/../package.json`)).status, 404);
    assert.equal((await fetch(`${base}/index.html`)).status, 404);
  }));
