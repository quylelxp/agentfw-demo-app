import { test } from "node:test";
import assert from "node:assert/strict";
import { esc, parseView, renderCount, renderFilters, renderTodos, renderVersion, viewHref } from "../../web/render.js";

const SHA = "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0";

test("version: full SHA renders a short commit link", () => {
  const v = renderVersion(SHA);
  assert.ok(v.includes(`href="https://github.com/quylelxp/agentfw-demo-app/commit/${SHA}"`));
  assert.ok(v.includes(">a1b2c3d</a>"));
});

test("version: other values are plain, escaped text", () => {
  assert.equal(renderVersion("dev"), "dev");
  assert.equal(renderVersion("<script>"), "&#60;script&#62;");
});

test("count is singular for one item", () => {
  assert.equal(renderCount(0), "0 items left");
  assert.equal(renderCount(1), "1 item left");
  assert.equal(renderCount(2), "2 items left");
});

test("todos: titles are escaped, done items marked, empty list says so", () => {
  const html = renderTodos([{ id: 1, title: "<b>ship</b>", done: true }, { id: 2, title: "docs", done: false }]);
  assert.ok(html.includes("&#60;b&#62;ship&#60;/b&#62;"));
  assert.ok(!html.includes("<b>"));
  assert.match(html, /<li class="done"><label><input type="checkbox" data-id="1" checked>/);
  assert.match(html, /<li class=""><label><input type="checkbox" data-id="2" >/);
  assert.match(renderTodos([]), /Nothing here/);
});

test("view: unknown filter falls back to all, q is trimmed and capped", () => {
  assert.deepEqual(parseView(""), { filter: "all", q: "" });
  assert.deepEqual(parseView("?filter=done&q=%20milk%20"), { filter: "done", q: "milk" });
  assert.deepEqual(parseView("?filter=zzz"), { filter: "all", q: "" });
  assert.equal(parseView("?q=" + "a".repeat(150)).q.length, 100);
});

test("filters: selected one marked, links keep q", () => {
  const html = renderFilters({ filter: "active", q: "a&b" });
  assert.match(html, /<a href="\?filter=active&#38;q=a%26b" class="selected" aria-current="true">Active<\/a>/);
  assert.doesNotMatch(html, /filter=all[^>]*class="selected"/);
  assert.equal(viewHref({ filter: "all", q: "" }), "?filter=all");
});

test("esc covers all HTML-special characters", () => {
  assert.equal(esc(`&<>"'`), "&#38;&#60;&#62;&#34;&#39;");
});

test("todos: due date shown in <time>, none when null or missing", () => {
  const html = renderTodos([{ id: 1, title: "a", done: false, due: "2026-12-01", overdue: false }, { id: 2, title: "b", done: false, due: null, overdue: false }, { id: 3, title: "c", done: false }]);
  assert.match(html, /<time datetime="2026-12-01">due 2026-12-01<\/time>/);
  assert.equal(html.match(/<time/g).length, 1);
});

test("todos: overdue class only when overdue is true", () => {
  assert.match(renderTodos([{ id: 1, title: "a", done: false, due: "2020-01-01", overdue: true }]), /<li class="overdue">/);
  assert.doesNotMatch(renderTodos([{ id: 1, title: "a", done: false, due: "2020-01-01", overdue: false }]), /overdue/);
  assert.doesNotMatch(renderTodos([{ id: 1, title: "a", done: false, due: "2020-01-01" }]), /class="overdue/);
});

test("todos: due is escaped", () => {
  const html = renderTodos([{ id: 1, title: "a", done: false, due: "<script>", overdue: false }]);
  assert.ok(!html.includes("<script>"));
});

test("filters: Overdue link, combines with q", () => {
  assert.match(renderFilters({ filter: "overdue", q: "milk" }), /<a href="\?filter=overdue&#38;q=milk" class="selected" aria-current="true">Overdue<\/a>/);
  assert.deepEqual(parseView("?filter=overdue&q=milk"), { filter: "overdue", q: "milk" });
  assert.equal(viewHref(parseView("?filter=overdue&q=milk")), "?filter=overdue&q=milk");
});
