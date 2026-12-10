import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { renderPage } from "../src/page.js";
import { createApp } from "../src/app.js";

const SHA = "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0";
const footer = (version) => renderPage({ todos: [], version }).match(/<footer>.*<\/footer>/)[0];

test("full SHA renders short linked version", () => {
  const f = footer(SHA);
  assert.ok(f.includes(`href="https://github.com/quylelxp/agentfw-demo-app/commit/${SHA}"`));
  assert.ok(f.includes(">a1b2c3d</a>"));
  assert.ok(!f.includes(`>${SHA}`));
});

test("dev is plain text", () => {
  const f = footer("dev");
  assert.ok(f.includes("version dev"));
  assert.ok(!f.includes("<a"));
});

test("non-hex values are escaped and not linked", () => {
  assert.ok(!footer("test-sha").includes("<a"));
  const f = footer("<script>");
  assert.ok(f.includes("&#60;script&#62;"));
  assert.ok(!f.includes("<a") && !f.includes("<script>"));
});

test("app serves full sha in API and link in page", async () => {
  const server = http.createServer(createApp({ version: SHA }));
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}`;
  try {
    const v = await (await fetch(`${base}/api/version`)).json();
    assert.equal(v.sha, SHA);
    const html = await (await fetch(`${base}/`)).text();
    assert.ok(html.includes(`/commit/${SHA}"`));
  } finally {
    server.close();
  }
});
