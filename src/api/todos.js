// In-memory todo store. Data resets when the process restarts (demo app).
export const FILTERS = ["all", "active", "done"];
export const MAX_QUERY = 100;

export function createStore() {
  const items = [];
  let nextId = 1;
  return {
    list(filter = "all", q = "") {
      if (!FILTERS.includes(filter)) throw new Error("invalid filter");
      const needle = String(q ?? "").trim().toLowerCase();
      if (needle.length > MAX_QUERY) throw new Error(`search is too long (max ${MAX_QUERY})`);
      return items
        .filter((t) => filter === "all" || (filter === "done") === t.done)
        .filter((t) => !needle || t.title.toLowerCase().includes(needle))
        .map((t) => ({ ...t }));
    },
    stats() {
      const remaining = items.filter((t) => !t.done).length;
      return { total: items.length, remaining, done: items.length - remaining };
    },
    add(title) {
      const clean = String(title ?? "").trim();
      if (!clean) throw new Error("title is required");
      if (clean.length > 200) throw new Error("title is too long (max 200)");
      const item = { id: nextId++, title: clean, done: false, createdAt: new Date().toISOString() };
      items.push(item);
      return { ...item };
    },
    setDone(id, done) {
      const item = items.find((t) => t.id === id);
      if (!item) return null;
      item.done = Boolean(done);
      return { ...item };
    },
  };
}
