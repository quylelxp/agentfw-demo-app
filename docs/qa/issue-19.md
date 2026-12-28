# QA test cases: Progress next to the counter (issue #19)

Inputs: PRD (issue #19), TD `docs/design/issue-19.md`.

## Traceability

| Criterion | Flows |
|---|---|
| FR-01 / AC-1 | TF-1, TF-3 |
| AC-2 | TF-2 |
| FR-02 | TF-4 |

## Flows

| ID | Flow | Expected | Automation |
|---|---|---|---|
| TF-1 | `renderStatus({total:3, remaining:2, done:1})` | `2 items left · 1 of 3 done` | automated `test/web` |
| TF-2 | `renderStatus({total:0, remaining:0, done:0})` | `0 items left · 0 of 0 done` | automated `test/web` |
| TF-3 | Singular and all-done: `{1,1,0}`, `{5,0,5}`; add 3 todos, tick 1, `GET /api/stats` | `1 item left · 0 of 1 done`; `0 items left · 5 of 5 done`; stats `{total:3, remaining:2, done:1}` | automated `test/web` + `test/api` style start on port 0 |
| TF-4 | Page: add a todo, tick it, untick it | text next to counter updates each time without reload | static test on `web/main.js` + manual |
| TF-5 | Regression | `npm test` green; `/healthz`, `/api/version`, existing `renderCount` tests pass | automated |
