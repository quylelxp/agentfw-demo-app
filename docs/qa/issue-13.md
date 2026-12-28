# QA test cases: Due dates on todos (#13)

Inputs: PRD (issue #13), `docs/design/issue-13.md`. Platform: api + web (render/static).

## Flows

### QA-FL-01 [automated, curl-verified] Add todos with and without due, list them
Steps: POST `{title, due:"2999-01-01"}`; POST `{title}`; POST `{title, due:null}`; GET `/api/todos`.
Expected: 201; `due` echoed (or `null`), `overdue:false`; list shows the same. UI: `renderTodos` shows `<time>due …</time>` only when `due` is set.
Tests: `test/api/due.test.js` TS-01, TS-02; `test/web/render.test.js` "due date shown".

### QA-FL-02 [automated, curl-verified] Overdue decided server-side in UTC
Steps: with clock 2026-06-15 add due 06-14, 06-15, 06-16, none; mark the overdue one done.
Expected: only 06-14 is `overdue:true` while not done; false once done (also in PATCH response). UI: `overdue` class only when `overdue === true`.
Tests: TS-03, TS-07; render "overdue class".

### QA-FL-03 [automated, curl-verified] Overdue filter combined with search
Steps: GET `?filter=overdue`, `?filter=overdue&q=milk`, `?filter=overdue&q=zzz`, `?filter=bogus`.
Expected: only not-done overdue; narrowed by q; `[]`; 400 `invalid filter`. UI: Overdue link keeps `q`.
Tests: TS-04/05; render "Overdue link, combines with q".

### QA-FL-04 [automated, curl-verified] Invalid due rejected, nothing stored
Steps: POST due `2026-02-30`, `tomorrow`, `123`, `2026-1-5` (also `""`, `true`, `{}`, `[]`, datetime, `2027-02-29`); GET list.
Expected: each 400 `due must be a date in YYYY-MM-DD format`; list empty; leap day `2028-02-29` accepted.
Test: TS-06.

### QA-FL-05 [automated] Served UI carries the feature
Steps: fetch `/`, `/style.css`, `/render.js`, `/main.js`.
Expected: date input named `due`, `li.overdue` style, Overdue filter, form sends `due` only when set.
Test: `test/api/due-static.test.js`. Real browser interaction: manual, not run (no browser).

### QA-FL-06 [curl-verified] Regression: `/healthz`, `/api/version` return 200.

## Traceability
| Criterion | Flows |
|---|---|
| FR-01, AC-1 | FL-01, FL-05 |
| AC-2 | FL-01 |
| FR-02 | FL-01, FL-02, FL-05 |
| FR-03, AC-4 | FL-03 |
| AC-3 | FL-02 |
| FR-04, AC-5 | FL-01, FL-04 |
