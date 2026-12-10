const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const COMMIT_URL = "https://github.com/quylelxp/agentfw-demo-app/commit/";

function versionHtml(version) {
  if (/^[0-9a-f]{7,40}$/i.test(version)) {
    return `<a href="${COMMIT_URL}${esc(version)}" rel="noopener">${esc(version.slice(0, 7))}</a>`;
  }
  return esc(version);
}

const FILTER_LINKS = [["all", "All"], ["active", "Active"], ["done", "Done"]];

export function renderPage({ todos, filter = "all", q = "", remaining, version }) {
  const left = remaining ?? todos.filter((t) => !t.done).length;
  const count = `${left} ${left === 1 ? "item" : "items"} left`;
  const nav = FILTER_LINKS.map(([f, label]) =>
    `<a href="${esc(`/?filter=${f}${q ? `&q=${encodeURIComponent(q)}` : ""}`)}"${f === filter ? ' class="selected" aria-current="true"' : ""}>${label}</a>`).join(" ");
  const searchForm = `<form id="search" method="get" action="/"><input type="search" name="q" value="${esc(q)}" placeholder="Search todos" maxlength="100">${filter !== "all" ? `<input type="hidden" name="filter" value="${esc(filter)}">` : ""} <button>Search</button></form>`;
  const rows = todos
    .map((t) => `<li class="${t.done ? "done" : ""}"><label><input type="checkbox" data-id="${t.id}" ${t.done ? "checked" : ""}> ${esc(t.title)}</label></li>`)
    .join("\n");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Team todos</title>
<style>
  body { font-family: system-ui, sans-serif; max-width: 640px; margin: 2rem auto; padding: 0 1rem; color: #1d1d1f; background: #fafafa; }
  h1 { font-size: 1.5rem; }
  form { display: flex; gap: .5rem; margin: 1rem 0; }
  input[type=text], input[type=search] { flex: 1; padding: .5rem; font-size: 1rem; }
  button { padding: .5rem 1rem; font-size: 1rem; }
  ul { list-style: none; padding: 0; }
  li { padding: .5rem 0; border-bottom: 1px solid #ddd; }
  li.done label { text-decoration: line-through; color: #888; }
  #filters { margin-bottom: .5rem; }
  #filters a { margin-right: .75rem; color: #555; text-decoration: none; }
  #filters a.selected { font-weight: bold; color: #1d1d1f; background: #e4e4e8; padding: .1rem .4rem; border-radius: 4px; }
  footer { margin-top: 2rem; font-size: .8rem; color: #888; }
</style>
</head>
<body>
<h1>Team todos</h1>
<form id="add"><input type="text" name="title" placeholder="What needs doing?" required maxlength="200"><button>Add</button></form>
${searchForm}
<p id="count">${count}</p>
<nav id="filters">${nav}</nav>
<ul id="list">
${rows}
</ul>
<footer>version ${versionHtml(version)}</footer>
<script>
  document.getElementById("add").addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = e.target.title.value;
    await fetch("/api/todos", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title }) });
    location.reload();
  });
  document.getElementById("list").addEventListener("change", async (e) => {
    if (!e.target.dataset.id) return;
    await fetch("/api/todos/" + e.target.dataset.id, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ done: e.target.checked }) });
    location.reload();
  });
</script>
</body>
</html>`;
}
