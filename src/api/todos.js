// In-memory todo store. Data resets when the process restarts (demo app).
export const FILTERS = ["all", "active", "done", "overdue"];
export const MAX_QUERY = 100;

export const MAX_NOTE = 500;

const DUE_ERROR = "due must be a date in YYYY-MM-DD format";

// parseDue returns a validated YYYY-MM-DD string, or null when no due date is given.
function parseDue(v) {
  if (v === undefined || v === null) return null;
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Error(DUE_ERROR);
  const d = new Date(`${v}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) throw new Error(DUE_ERROR);
  return v;
}

// parseNote returns the note to store: null when not set or blank, else the text unchanged.
// Length is checked before the blank test, so a very long run of spaces is rejected too.
function parseNote(v) {
  if (v === undefined || v === null) return null;
  if (typeof v !== "string") throw new Error("note must be a string");
  if (v.length > MAX_NOTE) throw new Error(`note is too long (max ${MAX_NOTE})`);
  return v.trim() === "" ? null : v;
}

export function createStore({ today = () => new Date().toISOString().slice(0, 10) } = {}) {
  const items = [];
  let nextId = 1;
  const isOverdue = (t) => t.due !== null && t.due < today() && !t.done;
  const view = (t) => ({ ...t, overdue: isOverdue(t) });
  return {
    list(filter = "all", q = "") {
      if (!FILTERS.includes(filter)) throw new Error("invalid filter");
      const needle = String(q ?? "").trim().toLowerCase();
      if (needle.length > MAX_QUERY) throw new Error(`search is too long (max ${MAX_QUERY})`);
      return items
        .filter((t) => (filter === "overdue" ? isOverdue(t) : filter === "all" || (filter === "done") === t.done))
        .filter((t) => !needle || t.title.toLowerCase().includes(needle))
        .map(view);
    },
    stats() {
      const remaining = items.filter((t) => !t.done).length;
      return { total: items.length, remaining, done: items.length - remaining };
    },
    add(title, due, note) {
      const clean = String(title ?? "").trim();
      if (!clean) throw new Error("title is required");
      if (clean.length > 200) throw new Error("title is too long (max 200)");
      const parsedDue = parseDue(due);
      const parsedNote = parseNote(note);
      const item = { id: nextId++, title: clean, done: false, createdAt: new Date().toISOString(), due: parsedDue, note: parsedNote };
      items.push(item);
      return view(item);
    },
    setDone(id, done) {
      const item = items.find((t) => t.id === id);
      if (!item) return null;
      item.done = Boolean(done);
      return view(item);
    },
    // update applies only the accepted fields (done, note). All validation runs before any change.
    update(id, patch) {
      const item = items.find((t) => t.id === id);
      if (!item) return null;
      const p = patch !== null && typeof patch === "object" ? patch : {};
      const hasNote = Object.hasOwn(p, "note");
      const note = hasNote ? parseNote(p.note) : null;
      if (Object.hasOwn(p, "done")) item.done = Boolean(p.done);
      if (hasNote) item.note = note;
      return view(item);
    },
  };
}
