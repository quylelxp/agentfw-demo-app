# TD: Search todos by title (#7)

## Context
`store.list(filter)` returns todos by All/Active/Done. The page (`src/page.js`) and `GET /api/todos` (`src/app.js`) both use it. There is no way to search by title.

## Goals / non-goals
- Goals: `q` search on the page and on `GET /api/todos`, combined with `filter`. Case-insensitive substring match on the title.
- Non-goals: fuzzy or highlighted matches, search on other fields, pagination, client-side JS search.
- The "items left" count stays global (`store.remaining()`), as today.

## Design
### `src/todos.js`
- Export `MAX_QUERY = 100`.
- `list(filter = "all", q = "")`: after the filter check, trim `q`. If it is longer than `MAX_QUERY`, throw `Error("search is too long (max 100)")`. If it is non-empty, keep only items where `title.toLowerCase().includes(q.toLowerCase())`. An empty or whitespace-only `q` means no search.
- Keep the throw in the store so the existing `catch` in `app.js` turns it into a 400 JSON `{error}`.

### `src/app.js`
- `const parseQuery = (url) => url.searchParams.get("q") ?? ""`.
- API: `store.list(parseFilter(url), parseQuery(url))`. A `q` over 100 characters gives 400 through the existing catch.
- Page (`/`): the page must never return a JSON 400, so cut the query to `MAX_QUERY` characters (`q.trim().slice(0, MAX_QUERY)`) before `store.list` and pass that `q` to `renderPage`. This is a deliberate difference from the API.

### `src/page.js`
- `renderPage({ todos, filter, q = "", remaining, version })`.
- Add a search form above the count, as a plain GET form with no JS: `<form id="search" method="get" action="/"><input type="search" name="q" value="${esc(q)}" placeholder="Search todos" maxlength="100"><input type="hidden" name="filter" value="${esc(filter)}"> <button>Search</button></form>`.
  - Emit the hidden `filter` field only when `filter !== "all"`, so the URL stays `/?q=foo` for the default view.
  - Escape `q` with `esc` for the attribute. This is required by CLAUDE.md.
- Filter links keep the search: `href="/?filter=<f>&q=<encodeURIComponent(q)>"`, omitting `q` when it is empty. `esc` the whole href.
- The existing `#add` submit handler is bound by id, so it is unaffected. The new form needs the `#search` id and a CSS rule so that it does not pick up the add-form styling by accident (`form { display:flex }` applies to both, which is fine).
- When `q` is set and no todos match, render an empty list. An optional `<li>No todos match</li>` is acceptable.

## API summary
`GET /api/todos?filter=active&q=milk` returns active todos whose title contains "milk" (any case). `q=` returns the same as no `q`. A `q` of 101 or more characters (after trim) returns `400 {"error":"search is too long (max 100)"}`.

## Test plan
`test/todos.test.js` (store):
- Case-insensitive match. A substring in the middle of a title matches.
- Empty and whitespace-only `q` return everything.
- `q` combined with `filter=done` and `filter=active`.
- `q` of 100 characters is OK. `q` of 101 throws.
- Regex characters such as `.` or `(` are treated literally (we use `includes`).

`test/app.test.js` (start on port 0):
- `GET /api/todos?q=...` filters. `q` combined with `filter` works. An empty `q` returns all. A 101-character `q` returns 400.
- `GET /?q=Foo` returns 200, contains the input `value="Foo"`, and lists only the matching todos.
- `GET /?q="><script>` has the value escaped: no raw `<script>` appears, and `&#34;` is present.
- `GET /?q=` followed by 150 characters returns 200 (the page truncates).
- Filter links on `/?q=foo&filter=done` contain `q=foo`. The search form has the hidden `filter=done`.
- Existing `/healthz`, `/api/version` and filter tests still pass. Run `npm test`.

## Rollout / rollback
Additive and backward compatible: without `q` the behaviour is unchanged. The change is in-memory with no data migration. Roll back by reverting the PR.

## Open questions
None. Assumptions: `q` is trimmed before the length check and the match. The page truncates over-long queries rather than erroring.
