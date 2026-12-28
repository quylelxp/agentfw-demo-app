# QA test cases: Notes on todos (issue #16)

Inputs: PRD (issue #16), TD `docs/design/issue-16.md`.

## Traceability

| Criterion | Flows |
|---|---|
| FR-01 / AC-3 | TF-1, TF-3 |
| FR-02 / AC-2 | TF-2 |
| FR-03 / AC-1 | TF-1, TF-4 |
| FR-04 | TF-1, TF-2 |
| AC-4 | TF-5 |

## Flows

| ID | Flow | Expected | Automation |
|---|---|---|---|
| TF-1 | POST todo with multi-line note, GET list; POST without note | 201, note returned verbatim with `\n`; no note gives `null`; list matches | automated `test/api/notes.test.js` + curl |
| TF-2 | PATCH note: set, change, clear with `null`, `""`, whitespace; PATCH `done` only; `{}` | note updated/cleared; fields independent; unknown id 404 | automated `notes.test.js` + curl |
| TF-3 | Limits: 500 chars ok, 501 (also 501 spaces) rejected; non-string (number, bool, object, array) on POST and PATCH; `done:true` with bad note | 400, error message, no state change | automated `notes.test.js` + curl |
| TF-4 | Render: note under title with `.note` div, none when null; "Add note"/"Edit note" button; editor only for edited todo; served page has note textarea (maxlength 500), CSS `pre-wrap` | as stated | automated `test/web/render.test.js`, `test/web/notes-static.test.js` |
| TF-5 | Note `<script>`/`<img onerror>`/`</textarea>` payloads in list and editor | escaped to entities; main.js does not assign note to innerHTML | automated `render.test.js`, `notes-static.test.js` |
| TF-6 | Real browser: add with note, edit, clear, see line breaks | visual | manual (no browser available; not run) |
