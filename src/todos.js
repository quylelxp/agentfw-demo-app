// In-memory todo store. Data resets when the process restarts (demo app).
export const FILTERS = ["all", "active", "done"];

export function createStore() {
  const items = [];
  let nextId = 1;
  return {
    list(filter = "all") {
      if (!FILTERS.includes(filter)) throw new Error("invalid filter");
      return items
        .filter((t) => filter === "all" || (filter === "done") === t.done)
        .map((t) => ({ ...t }));
    },
    remaining() {
      return items.filter((t) => !t.done).length;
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
