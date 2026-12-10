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
