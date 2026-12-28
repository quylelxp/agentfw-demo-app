import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createApp } from "../../src/api/app.js";

test("served page has the note input; css keeps line breaks; main.js sends note", async () => {
  const server = createServer(createApp());
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const html = await (await fetch(base + "/")).text();
    assert.match(html, /<textarea name="note"[^>]*maxlength="500"/);
    assert.match(await (await fetch(base + "/style.css")).text(), /\.note\s*\{[^}]*white-space:\s*pre-wrap/);
    const js = await (await fetch(base + "/main.js")).text();
    assert.match(js, /body\.note/);
    assert.match(js, /PATCH/);
    assert.doesNotMatch(js, /innerHTML\s*=\s*[^;]*\bnote\b(?!s)/);
  } finally {
    server.close();
  }
});
