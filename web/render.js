// Pure render functions: data in, HTML string out. No DOM access, so tests run them under Node.
export const FILTERS = [["all", "All"], ["active", "Active"], ["done", "Done"], ["overdue", "Overdue"]];
export const MAX_QUERY = 100;
export const MAX_NOTE = 500;
const COMMIT_URL = "https://github.com/quylelxp/agentfw-demo-app/commit/";

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// View state from the page URL: unknown filters fall back to "all", the search is trimmed and capped.
export function parseView(search) {
  const p = new URLSearchParams(search);
  const f = p.get("filter") ?? "all";
  return {
    filter: FILTERS.some(([k]) => k === f) ? f : "all",
    q: (p.get("q") ?? "").trim().slice(0, MAX_QUERY),
  };
}

export function viewHref({ filter, q }) {
  return `?filter=${filter}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
}

export function renderCount(remaining) {
  return `${remaining} ${remaining === 1 ? "item" : "items"} left`;
}

export function renderProgress({ done, total }) {
  return `${done} of ${total} done`;
}

export function renderStatus(stats) {
  return `${renderCount(stats.remaining)} · ${renderProgress(stats)}`;
}

export function renderFilters(view) {
  return FILTERS.map(([f, label]) =>
    `<a href="${esc(viewHref({ ...view, filter: f }))}"${f === view.filter ? ' class="selected" aria-current="true"' : ""}>${label}</a>`).join(" ");
}

export function renderNoteEditor(t) {
  return `<form class="note-edit" data-id="${Number(t.id)}"><textarea name="note" maxlength="${MAX_NOTE}" aria-label="Note">${esc(t.note ?? "")}</textarea><button>Save</button><button type="button" data-cancel-note>Cancel</button></form>`;
}

export function renderTodos(todos, editingId = null) {
  if (!todos.length) return `<li class="empty">Nothing here.</li>`;
  return todos
    .map((t) => {
      const cls = [t.done ? "done" : "", t.overdue === true ? "overdue" : ""].filter(Boolean).join(" ");
      const due = t.due ? ` <time datetime="${esc(t.due)}">due ${esc(t.due)}</time>` : "";
      const note = t.note ? `<div class="note">${esc(t.note)}</div>` : "";
      const editor = t.id === editingId
        ? renderNoteEditor(t)
        : `<button type="button" data-edit-note data-id="${Number(t.id)}">${t.note ? "Edit note" : "Add note"}</button>`;
      return `<li class="${cls}"><label><input type="checkbox" data-id="${Number(t.id)}" ${t.done ? "checked" : ""}> ${esc(t.title)}</label>${due}${note}${editor}</li>`;
    })
    .join("\n");
}

export function renderVersion(version) {
  if (/^[0-9a-f]{7,40}$/i.test(version)) {
    return `<a href="${COMMIT_URL}${esc(version)}" rel="noopener">${esc(version.slice(0, 7))}</a>`;
  }
  return esc(version);
}
