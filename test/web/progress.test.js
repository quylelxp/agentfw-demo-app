import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createApp } from "../../src/api/app.js";
import { renderProgress, renderStatus } from "../../web/render.js";

test("renderProgress: D of T done", () => {
  assert.equal(renderProgress({ total: 5, remaining: 0, done: 5 }), "5 of 5 done");
  assert.equal(renderProgress({ total: 1, remaining: 1, done: 0 }), "0 of 1 done");
});

test("AC-1: 3 todos, 1 done", () => {
  assert.equal(renderStatus({ total: 3, remaining: 2, done: 1 }), "2 items left · 1 of 3 done");
});

test("AC-2: no todos", () => {
  assert.equal(renderStatus({ total: 0, remaining: 0, done: 0 }), "0 items left · 0 of 0 done");
});

test("singular count", () => {
  assert.equal(renderStatus({ total: 1, remaining: 1, done: 0 }), "1 item left · 0 of 1 done");
});

test("FR-02: main.js renders #count via renderStatus; add and tick call refresh", async () => {
  const server = createServer(createApp());
  await new Promise((r) => server.listen(0, r));
  try {
    const js = await (await fetch(`http://127.0.0.1:${server.address().port}/main.js`)).text();
    assert.match(js, /\$\("count"\)\.textContent\s*=\s*renderStatus\(stats\)/);
    assert.match(js, /method: "POST"[\s\S]*?refresh\(\)/);
    assert.match(js, /done: e\.target\.checked[\s\S]*?refresh\(\)/);
  } finally {
    server.close();
  }
});
