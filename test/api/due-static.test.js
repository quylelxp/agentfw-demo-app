import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createApp } from "../../src/api/app.js";

test("QA-FL-05 served page has the due date input, overdue style and Overdue filter", async () => {
  const server = createServer(createApp());
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const html = await (await fetch(`${base}/`)).text();
    assert.match(html, /<input type="date" name="due"/);
    assert.match(await (await fetch(`${base}/style.css`)).text(), /li\.overdue/);
    assert.match(await (await fetch(`${base}/render.js`)).text(), /\["overdue", "Overdue"\]/);
    assert.match(await (await fetch(`${base}/main.js`)).text(), /body\.due = /);
  } finally {
    server.close();
  }
});
