// Browser entry: wires the DOM to the API. Rendering lives in render.js.
import { parseView, renderCount, renderFilters, renderTodos, renderVersion, viewHref } from "./render.js";

let editingId = null;
const $ = (id) => document.getElementById(id);
const api = async (path, init) => {
  const r = await fetch(path, init && { ...init, headers: { "content-type": "application/json" } });
  const body = await r.json();
  if (!r.ok) throw new Error(body.error ?? r.statusText);
  return body;
};

async function refresh() {
  const view = parseView(location.search);
  const params = new URLSearchParams({ filter: view.filter, q: view.q });
  try {
    const [todos, stats] = await Promise.all([api(`/api/todos?${params}`), api("/api/stats")]);
    $("list").innerHTML = renderTodos(todos, editingId);
    $("count").textContent = renderCount(stats.remaining);
    $("error").textContent = "";
  } catch (e) {
    $("error").textContent = e.message;
  }
  $("filters").innerHTML = renderFilters(view);
  $("search").q.value = view.q;
}

$("add").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const body = { title: e.target.title.value };
    if (e.target.due.value) body.due = e.target.due.value;
    if (e.target.note.value) body.note = e.target.note.value;
    await api("/api/todos", { method: "POST", body: JSON.stringify(body) });
    e.target.reset();
  } catch (err) {
    $("error").textContent = err.message;
  }
  refresh();
});

$("search").addEventListener("submit", (e) => {
  e.preventDefault();
  const view = { ...parseView(location.search), q: e.target.q.value.trim() };
  history.pushState(null, "", viewHref(view));
  refresh();
});

$("filters").addEventListener("click", (e) => {
  const a = e.target.closest("a");
  if (!a) return;
  e.preventDefault();
  history.pushState(null, "", a.getAttribute("href"));
  refresh();
});

$("list").addEventListener("change", async (e) => {
  if (!e.target.dataset.id) return;
  await api(`/api/todos/${e.target.dataset.id}`, { method: "PATCH", body: JSON.stringify({ done: e.target.checked }) });
  refresh();
});

$("list").addEventListener("click", (e) => {
  const edit = e.target.closest("button[data-edit-note]");
  if (edit) {
    editingId = Number(edit.dataset.id);
    refresh();
  } else if (e.target.closest("button[data-cancel-note]")) {
    editingId = null;
    refresh();
  }
});

$("list").addEventListener("submit", async (e) => {
  const form = e.target.closest("form.note-edit");
  if (!form) return;
  e.preventDefault();
  try {
    await api(`/api/todos/${form.dataset.id}`, { method: "PATCH", body: JSON.stringify({ note: form.note.value }) });
    editingId = null;
  } catch (err) {
    $("error").textContent = err.message;
    return;
  }
  refresh();
});

addEventListener("popstate", refresh);
api("/api/version").then((v) => ($("version").innerHTML = renderVersion(v.sha)));
refresh();
