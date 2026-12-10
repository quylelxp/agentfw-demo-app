import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createApp } from "../src/app.js";
import { createStore } from "../src/todos.js";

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

test("todo API round trip and page render", () =>
  withServer(async (base) => {
    const created = await fetch(`${base}/api/todos`, { method: "POST", body: JSON.stringify({ title: "<b>ship</b>" }) });
    assert.equal(created.status, 201);
    const { id } = await created.json();
    const patched = await fetch(`${base}/api/todos/${id}`, { method: "PATCH", body: JSON.stringify({ done: true }) });
    assert.equal((await patched.json()).done, true);
    const html = await (await fetch(`${base}/`)).text();
    assert.match(html, /&#60;b&#62;ship/); // escaped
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
  assert.equal(s.remaining(), 1);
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

test("page counter and filters", () =>
  withServer(async (base) => {
    const page = async (q = "") => (await fetch(`${base}/${q}`)).text();
    assert.match(await page(), /0 items left/);
    await seed(base, ["one", "two", "three"], [0]);
    assert.match(await page(), /2 items left/);
    const done = await page("?filter=done");
    assert.match(done, /2 items left/);
    assert.match(done, /one/);
    assert.doesNotMatch(done, /two/);
    const active = await page("?filter=active");
    assert.match(active, /<a href="\/\?filter=active" class="selected"/);
    assert.doesNotMatch(active, /<a href="\/\?filter=all" class="selected"/);
    assert.match(await page(), /<a href="\/\?filter=all" class="selected"/);
    const res = await fetch(`${base}/?filter=zzz`);
    assert.equal(res.status, 200);
    assert.match(await res.text(), /<a href="\/\?filter=all" class="selected"/);
  }));

test("singular item count", () =>
  withServer(async (base) => {
    await seed(base, ["solo"]);
    assert.match(await (await fetch(`${base}/`)).text(), /1 item left/);
  }));
