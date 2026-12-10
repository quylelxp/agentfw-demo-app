# TD: Remaining count and All/Active/Done filters (#1)

## Context
The page (`src/page.js`) renders every todo; `GET /api/todos` returns all of them from `store.list()`. Users cannot see what is left. See issue #1 for the PRD.

## Goals
- "N items left" counter ("1 item left") above the list.
- All / Active / Done links, URL-reflected (`/?filter=active`), current one highlighted, server-rendered (works without JS).
- `GET /api/todos?filter=active|done|all` (default `all`); unknown value -> 400.

## Non-goals
Persistence, editing, deleting. No client-side filtering JS.

## Design
No new dependencies.

### `src/todos.js`
- Export `FILTERS = ["all", "active", "done"]`.
- `list(filter = "all")`: throws `Error("invalid filter")` if `filter` is not in `FILTERS`; `active` -> `!done`, `done` -> `done`, `all` -> everything. Still returns copies.
- `remaining()` (or computed in the route): count of `!done` items, always over the full list, independent of the selected filter.

### `src/app.js`
- Helper `parseFilter(url)`: `url.searchParams.get("filter") ?? "all"`.
- `GET /api/todos`: `store.list(filter)`. The existing catch block already maps thrown errors to 400 `{error}`, so the invalid filter yields `400 {"error":"invalid filter"}`. Response body stays a plain array (backward compatible).
- `GET /`: unknown filter falls back to `all` (a shared stale link should still render a page, not JSON); render with `renderPage({ todos: store.list(filter), filter, remaining, version })`, where `remaining` = `store.list("active").length`.

### `src/page.js`
- `renderPage` gains `filter` (default `"all"`) and `remaining` (default: count of `!done` in `todos`).
- Above the `<ul>`, add:
  - `<p id="count">N item(s) left</p>` — `1 item left`, otherwise `N items left` (including `0 items left`).
  - `<nav id="filters">` with three `<a href="/?filter=...">`; `All` links to `/` (or `/?filter=all`, pick `/?filter=all` for consistency). Current link gets `class="selected"` and `aria-current="true"`; CSS makes it bold/underlined-free highlighted.
- Empty filtered list renders an empty `<ul>` (no special message required).
- The existing JS calls `location.reload()` after add/toggle, which preserves the query string, so the filter survives. Newly added todos appear/disappear according to the active filter after reload.
- Filter values are from a fixed whitelist, so they are safe in HTML; still pass through `esc`.

## Test plan (`test/app.test.js`, node:test, port 0)
1. Store: `list("active")`, `list("done")`, `list("all")` on a mix of todos; `list("bogus")` throws.
2. API: add 3 todos, complete one; `?filter=active` returns 2, `?filter=done` returns 1, `?filter=all` and no param return 3; `?filter=bogus` -> 400 with `error`.
3. Page: with 3 todos (1 done) `GET /` contains `2 items left`; with 1 active contains `1 item left`; with none active `0 items left`.
4. Counter is unaffected by filter: `/?filter=done` still says `2 items left`, lists only the done todo.
5. Highlight: `/?filter=active` has `selected` on the Active link only; `/` highlights All; unknown filter (`/?filter=zzz`) returns 200 and highlights All.
6. HTML escaping still holds (existing test) and `/healthz`, `/api/version` unchanged.

## Rollout / rollback
Pure additive, in-memory, no migration. Default behaviour of `/api/todos` is unchanged. Rollback = revert the PR.

## Open questions
- Unknown filter on the HTML page falls back to All rather than 400 (the PRD only specifies 400 for the API). Say so if 400 is wanted there too.
