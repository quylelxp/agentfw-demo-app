import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createApp } from "../../src/api/app.js";
import { createStore } from "../../src/api/todos.js";

const TODAY = "2026-06-15";

async function withServer(fn) {
  const store = createStore({ today: () => TODAY });
  const server = createServer(createApp({ store }));
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (body) =>
    fetch(`${base}/api/todos`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  try {
    await fn(base, post);
  } finally {
    server.close();
  }
}

test("TS-01 add with due, listed with date", () =>
  withServer(async (base, post) => {
    const r = await post({ title: "Pay rent", due: "2026-12-01" });
    assert.equal(r.status, 201);
    const t = await r.json();
    assert.equal(t.due, "2026-12-01");
    assert.equal(t.overdue, false);
    const list = await (await fetch(`${base}/api/todos`)).json();
    assert.equal(list[0].due, "2026-12-01");
  }));

test("TS-02 add without due", () =>
  withServer(async (_base, post) => {
    for (const body of [{ title: "a" }, { title: "b", due: null }]) {
      const t = await (await post(body)).json();
      assert.equal(t.due, null);
      assert.equal(t.overdue, false);
    }
  }));

test("TS-03 overdue uses injected UTC date", () => {
  const s = createStore({ today: () => TODAY });
  assert.equal(s.add("a", "2026-06-14").overdue, true);
  assert.equal(s.add("b", "2026-06-15").overdue, false);
  assert.equal(s.add("c", "2026-06-16").overdue, false);
  assert.equal(s.add("d").overdue, false);
  const e = s.add("e", "2020-01-01");
  assert.equal(s.setDone(e.id, true).overdue, false);
  assert.equal(s.setDone(1, false).overdue, true);
});

test("TS-04/05 overdue filter, combined with search", () =>
  withServer(async (base, post) => {
    await post({ title: "buy milk", due: "2026-01-01" });
    await post({ title: "buy bread", due: "2026-01-01" });
    await post({ title: "milk later", due: "2027-01-01" });
    const done = await (await post({ title: "old milk", due: "2026-01-01" })).json();
    await fetch(`${base}/api/todos/${done.id}`, { method: "PATCH", body: JSON.stringify({ done: true }) });
    const titles = async (qs) => (await (await fetch(`${base}/api/todos?${qs}`)).json()).map((t) => t.title);
    assert.deepEqual(await titles("filter=overdue"), ["buy milk", "buy bread"]);
    assert.deepEqual(await titles("filter=overdue&q=milk"), ["buy milk"]);
    assert.equal((await fetch(`${base}/api/todos?filter=nope`)).status, 400);
  }));

test("TS-06 invalid due rejected, nothing stored", () =>
  withServer(async (base, post) => {
    for (const due of ["2026-02-30", "tomorrow", 123, "2026-1-5", "", true, {}, [], "2026-01-05T00:00:00Z", "2027-02-29"]) {
      const r = await post({ title: "x", due });
      assert.equal(r.status, 400, JSON.stringify(due));
      assert.match((await r.json()).error, /due must be a date in YYYY-MM-DD format/);
    }
    assert.deepEqual(await (await fetch(`${base}/api/todos`)).json(), []);
    assert.equal((await post({ title: "leap", due: "2028-02-29" })).status, 201);
  }));

test("TS-07 PATCH returns due and overdue", () =>
  withServer(async (base, post) => {
    const t = await (await post({ title: "x", due: "2026-01-01" })).json();
    assert.equal(t.overdue, true);
    const r = await fetch(`${base}/api/todos/${t.id}`, { method: "PATCH", body: JSON.stringify({ done: true }) });
    const p = await r.json();
    assert.equal(p.due, "2026-01-01");
    assert.equal(p.overdue, false);
  }));
