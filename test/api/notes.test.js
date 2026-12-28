import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createApp } from "../../src/api/app.js";

async function withServer(fn) {
  const server = createServer(createApp({ version: "test-sha" }));
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = (method, path, body) =>
    fetch(base + path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  try {
    await fn(call);
  } finally {
    server.close();
  }
}

test("POST stores a multi-line note; no note means null", () =>
  withServer(async (call) => {
    const note = "Done means:\n- deployed\n- green";
    const r = await call("POST", "/api/todos", { title: "Ship", note });
    assert.equal(r.status, 201);
    assert.equal((await r.json()).note, note);
    const plain = await (await call("POST", "/api/todos", { title: "Plain" })).json();
    assert.equal(plain.note, null);
    const list = await (await call("GET", "/api/todos")).json();
    assert.deepEqual(list.map((t) => t.note), [note, null]);
  }));

test("PATCH sets, changes and clears the note", () =>
  withServer(async (call) => {
    const { id } = await (await call("POST", "/api/todos", { title: "A", note: "a" })).json();
    assert.equal((await (await call("PATCH", `/api/todos/${id}`, { note: "b" })).json()).note, "b");
    for (const blank of [null, "", "  \n "]) {
      await call("PATCH", `/api/todos/${id}`, { note: "b" });
      assert.equal((await (await call("PATCH", `/api/todos/${id}`, { note: blank })).json()).note, null);
    }
    assert.equal((await (await call("GET", "/api/todos")).json())[0].note, null);
  }));

test("note length limit: 500 ok, 501 and 501 spaces rejected", () =>
  withServer(async (call) => {
    assert.equal((await call("POST", "/api/todos", { title: "A", note: "x".repeat(500) })).status, 201);
    for (const note of ["x".repeat(501), " ".repeat(501)]) {
      const r = await call("POST", "/api/todos", { title: "B", note });
      assert.equal(r.status, 400);
      assert.match((await r.json()).error, /too long/);
    }
    const { id } = await (await call("POST", "/api/todos", { title: "C", note: "keep" })).json();
    assert.equal((await call("PATCH", `/api/todos/${id}`, { note: "y".repeat(500) })).status, 200);
    await call("PATCH", `/api/todos/${id}`, { note: "keep" });
    assert.equal((await call("PATCH", `/api/todos/${id}`, { note: "y".repeat(501) })).status, 400);
    const list = await (await call("GET", "/api/todos")).json();
    assert.equal(list.length, 2);
    assert.equal(list[1].note, "keep");
  }));

test("non-string notes are rejected and change nothing", () =>
  withServer(async (call) => {
    for (const note of [123, true, {}, [], ["a"]]) {
      const r = await call("POST", "/api/todos", { title: "X", note });
      assert.equal(r.status, 400);
      assert.equal((await r.json()).error, "note must be a string");
    }
    assert.deepEqual(await (await call("GET", "/api/todos")).json(), []);
    const { id } = await (await call("POST", "/api/todos", { title: "A", note: "keep" })).json();
    for (const note of [123, true, {}, []]) {
      assert.equal((await call("PATCH", `/api/todos/${id}`, { note })).status, 400);
    }
    assert.equal((await (await call("GET", "/api/todos")).json())[0].note, "keep");
  }));

test("PATCH with done and a bad note changes nothing", () =>
  withServer(async (call) => {
    const { id } = await (await call("POST", "/api/todos", { title: "A" })).json();
    assert.equal((await call("PATCH", `/api/todos/${id}`, { done: true, note: 123 })).status, 400);
    assert.equal((await (await call("GET", "/api/todos")).json())[0].done, false);
  }));

test("PATCH fields are independent; unknown id is 404; extra keys ignored", () =>
  withServer(async (call) => {
    const { id } = await (await call("POST", "/api/todos", { title: "A", note: "n" })).json();
    let t = await (await call("PATCH", `/api/todos/${id}`, { done: true })).json();
    assert.deepEqual([t.done, t.note], [true, "n"]);
    t = await (await call("PATCH", `/api/todos/${id}`, { note: "m" })).json();
    assert.deepEqual([t.done, t.note], [true, "m"]);
    t = await (await call("PATCH", `/api/todos/${id}`, {})).json();
    assert.deepEqual([t.done, t.note], [true, "m"]);
    t = await (await call("PATCH", `/api/todos/${id}`, { done: false })).json();
    assert.equal(t.done, false);
    t = await (await call("PATCH", `/api/todos/${id}`, { title: "hack", id: 99, __proto__: { note: "p" }, constructor: 1 })).json();
    assert.deepEqual([t.id, t.title, t.note], [id, "A", "m"]);
    assert.equal((await call("PATCH", "/api/todos/999", { note: "x" })).status, 404);
    assert.equal((await call("PATCH", `/api/todos/${id}`, null)).status, 200);
  }));

test("note with HTML is stored and returned verbatim; responses are copies", () =>
  withServer(async (call) => {
    const note = "<script>alert(1)</script>";
    const t = await (await call("POST", "/api/todos", { title: "X", note })).json();
    assert.equal(t.note, note);
    const r = await call("POST", "/api/todos", { title: "Y", note: "n", __proto__: { note: "z" } });
    assert.equal((await r.json()).note, "n");
  }));
