---
td_id: TD-2026-016
title: "Notes on todos"
template_version: 2
status: In Review
version: "1.0"
created: 2026-12-28
updated: 2026-12-28
authors: []
reviewers: []
related: []
prd: "issue #16"
repos:
  - name: agentfw-demo-app
    tier: A
    scouted: true
decision:
  selected: "Optional `note` field set via POST and PATCH; PATCH accepts `done` and/or `note`"
  summary: "Add nullable `note` (<=500 chars) to the in-memory store, validate before mutating, render escaped with pre-wrap, inline edit form in FE."
  human_approved: false
adrs:
  follows: []
  supersedes: []
---

# Technical Design: Notes on todos

## 0. Agent Summary
- Todo gains `note: string | null` (<=500 chars, line breaks allowed). Returned on every todo JSON.
- `POST /api/todos` accepts `note`. `PATCH /api/todos/:id` accepts `note` and/or `done`; `note: null` or blank clears it.
- Invalid note (non-string, >500) -> 400 `{error}`, nothing changes (also nothing of `done` in the same PATCH).
- FE: textarea in add form; note shown under title (`white-space: pre-wrap`, escaped); "Edit note" inline form per todo.
- No new files, deps, endpoints, stores. Work packages: WP-BE, WP-FE (§11.1).

## 1. Introduction / Motivation
### 1.1 Problem Statement
Titles are too short to say what "done" means (PRD #16).
### 1.2 Goals
FR-01..FR-04, AC-1..AC-4.
### 1.3 Non-Goals
Rich text, attachments, note history, searching notes (PRD out of scope / not requested).
### 1.4 Assumptions, Constraints, Dependencies
- Repo scope = this repo only. Org-wide precedent search, `lxp-system-docs`, `aic:be-context` gates not available: skipped.
- Node stdlib only, no build step (CLAUDE.md).
- A-1: length = JS `string.length` (UTF-16 units); same unit as `<textarea maxlength>`.
- A-2: `""` and whitespace-only notes mean "no note": stored as `null`. Non-blank notes are stored unchanged (not trimmed).
- A-3: PATCH currently treats a missing `done` as `false` [V src/api/app.js:47]. Changed: `done` is applied only when present in the body. `PATCH {}` becomes a no-op returning the todo.
- A-4: `done`, when present, keeps today's coercion `Boolean(done)`.

## 2. Requirements Coverage
### 2.1 Functional Requirements
| Req | Design | Section |
|---|---|---|
| FR-01 | `note` validator: string, <=500, newlines allowed | §5.2 |
| FR-02 | `note` in POST body; `note` in PATCH body (set, change, clear) | §7.1 |
| FR-03 | `<div class="note">` under title, pre-wrap, none when null | WP-FE |
| FR-04 | `note` in request and response of POST/PATCH, and GET list | §7.1 |
### 2.2 Non-Functional Requirements
N/A - no NFRs in PRD.

## 3. Scope
### 3.1 In Scope
`src/api/todos.js`, `src/api/app.js`, `web/*`, tests.
### 3.2 Out of Scope
See §1.3.
### 3.3 Phasing
N/A - single release.

## 4. System Overview
### 4.1 High-Level Diagram
N/A - no new component; see §6 flows.
### 4.2 Components
| Component | Change |
|---|---|
| `src/api/todos.js` | `note` field, `parseNote`, `add(title, due, note)`, new `update(id, patch)` |
| `src/api/app.js` | POST passes `body.note`; PATCH calls `store.update` |
| `web/render.js`, `main.js`, `index.html`, `style.css` | note input, display, edit form |
### 4.3 Key Design Decisions
| ID | Decision | Reason |
|---|---|---|
| D-01 | Edit via existing `PATCH /api/todos/:id`, no new route | Smallest change; PATCH is the update verb already [V src/api/app.js:45] |
| D-02 | `update(id, {done?, note?})` validates all fields first, then mutates | AC-3: "nothing changes" even when `done` is sent with a bad note |
| D-03 | Keep `setDone` exported unchanged; `update` is added beside it | Existing tests keep passing |
| D-04 | Blank note stored as `null` | One representation of "not set" (FR-04) |
| D-05 | Escape with `esc`, line breaks via CSS `white-space: pre-wrap`, not `<br>` | AC-4: no HTML built from user text beyond `esc` |
| D-06 | Validation in store; thrown `Error` -> 400 via existing catch | Same pattern as title/due [V src/api/app.js:56-58] |
### 4.4 New components justification
N/A - no new component.

## 5. Data Management
### 5.1 Datastore Selection
N/A - in-memory array [V src/api/todos.js:17], resets on restart.
### 5.2 Data Model
Todo: `{ id, title, done, createdAt, due, note }` with `note: string | null`.
- `MAX_NOTE = 500` exported from `todos.js`.
- `parseNote(v)`: `undefined`/`null` -> `null`; non-string -> Error `note must be a string`; `v.length > 500` -> Error `note is too long (max 500)`; `v.trim() === ""` -> `null`; else `v`.
- `add(title, due, note)`: validate title, due, note, then `nextId++` and `push`; item gets `note`.
- `update(id, patch)`: item not found -> `null`. `const hasNote = "note" in patch; const note = hasNote ? parseNote(patch.note) : null` (throws before any mutation). Then `if ("done" in patch) item.done = Boolean(patch.done)`; `if (hasNote) item.note = note`. Use `hasNote`, not `note !== undefined`, because `null` means clear. Return `view(item)`.
- Length is checked before the blank check, so 501 spaces is rejected.
### 5.3 Consistency and Idempotency
N/A - single-process synchronous store. Validation precedes mutation (D-02). PATCH is idempotent.
### 5.4 Retention, Backup and Encryption
N/A - no persistence.

## 6. Functional Design
### 6.1 Add todo with note (FL-01)
```mermaid
sequenceDiagram
  Browser->>API: POST /api/todos {title, due?, note?}
  API->>Store: add(title, due, note)
  Store-->>API: todo or Error
  API-->>Browser: 201 todo / 400 {error}
```
```plantuml
@startuml
Browser -> API: POST /api/todos {title, due?, note?}
API -> Store: add(title, due, note)
Store --> API: todo or Error
API --> Browser: 201 todo / 400 {error}
@enduml
```
| Failure | Result |
|---|---|
| note not a string (number, bool, object, array) | 400 `{"error":"note must be a string"}`, nothing stored |
| note > 500 chars | 400 `{"error":"note is too long (max 500)"}`, nothing stored |
| title or due invalid | 400 as today (title, then due, then note) |
| bad JSON body | 400 as today |

### 6.2 Edit or clear note (FL-02)
```mermaid
sequenceDiagram
  Browser->>API: PATCH /api/todos/:id {note}
  API->>Store: update(id, {note})
  Store-->>API: todo / null / Error
  API-->>Browser: 200 todo / 404 / 400 {error}
```
```plantuml
@startuml
Browser -> API: PATCH /api/todos/:id {note}
API -> Store: update(id, {note})
Store --> API: todo / null / Error
API --> Browser: 200 todo / 404 / 400 {error}
@enduml
```
| Failure | Result |
|---|---|
| unknown id | 404 `{"error":"not found"}` (checked before note validation) |
| invalid note | 400 as §6.1; the todo, including `done` sent in the same body, is unchanged |
| bad JSON body | 400 as today |

## 7. Interface Design
### 7.1 Synchronous Interfaces (REST / gRPC)
| ID | Endpoint | Change |
|---|---|---|
| IF-01 | `POST /api/todos` | body accepts `note` |
| IF-02 | `GET /api/todos?filter=&q=` | items carry `note` |
| IF-03 | `PATCH /api/todos/:id` | body accepts `note` and/or `done`; response carries `note` |

#### Payloads
- IF-01 `{"title":"Ship","note":"Done means:\n- deployed\n- smoke test green"}` -> `201 {"id":1,"title":"Ship","done":false,"createdAt":"...","due":null,"note":"Done means:\n- deployed\n- smoke test green","overdue":false}`.
- IF-01 `{"title":"Ship"}` -> `201 {..., "note":null}`.
- IF-03 set/change: `{"note":"new text"}` -> `200 {..., "note":"new text"}`.
- IF-03 clear: `{"note":null}` or `{"note":""}` or `{"note":"  \n "}` -> `200 {..., "note":null}`.
- IF-03 done only: `{"done":true}` -> `200`, `note` untouched.
- IF-03 both: `{"done":true,"note":"x"}` -> both applied.
- Invalid (400): `{"note":123}`, `{"note":true}`, `{"note":{}}`, `{"note":["a"]}`, `{"note":"<501 chars>"}` -> `{"error":"note must be a string"}` / `{"error":"note is too long (max 500)"}`. 500 chars accepted.
- Unknown id -> `404 {"error":"not found"}`.
#### Interface limits and compatibility
Additive: `note` optional on input, always present on output (`null` for old todos). One behaviour change: `PATCH` without `done` no longer resets `done` to false (A-3); the FE always sends `done` when toggling, so it is unaffected. Body cap 10 KB [V src/api/app.js:22] covers a 500-char note even fully `\uXXXX`-escaped (~3 KB).
### 7.2 Asynchronous Interfaces
N/A - none.
### 7.3 Outbound Dependencies
N/A - none.

## 8. Security
### 8.1 Authentication and Authorization
N/A - app has no auth.
### 8.2 Threat Model
| Threat | Mitigation |
|---|---|
| Stored XSS via `note` | Every note goes through `esc` before entering HTML (AC-4); stored raw, escaped on output only; no `<br>` substitution, CSS `pre-wrap` shows breaks |
| Oversized input | 500-char cap in store; 10 KB body cap |
| Type confusion (object/array note) | Reject non-strings |
| Note leaks into attributes | Note only used as element text; never in attributes. The edit textarea content is also escaped via `esc` |
### 8.3 Sensitive Data Handling
N/A - free text, no field classification in a demo app.
### 8.4 Cryptography and Secrets
N/A.

## 9. Deployment
### 9.1 Deployment Architecture and Configuration
N/A - unchanged. `/healthz`, `/api/version` untouched.
### 9.2 Rollout Strategy
Single deploy; additive API. Roll back by reverting the PR.
### 9.3 Infrastructure Delta
None.
### 9.4 Monitoring and Alerting
N/A - demo app.

## 10. Performance and Scalability
### 10.1 NFR Realization
N/A - no NFRs.
### 10.2 Scaling and Bottlenecks
N/A - in-memory demo; note adds <=500 chars per todo.

## 11. Implementation Handoff
### 11.1 Work Packages
**WP-BE** (`server.js`, `src/api/**`, `test/api/**`):
- `todos.js`: export `MAX_NOTE = 500`; `parseNote` per §5.2; `add(title, due, note)`; item has `note`; add `update(id, patch)` per §5.2 and D-02; keep `setDone`.
- `app.js`: POST `store.add(body.title, body.due, body.note)`. PATCH: find route as today; `store.update(Number(m[1]), body)`; `null` -> 404. `body` may contain only `done` and `note`; other keys are ignored. No new routes or static files.
- Tests `test/api/notes.test.js`: §11.2 TS-01..TS-09.

**WP-FE** (`web/**`, `test/web/**`):
- `index.html`: add `<textarea name="note" placeholder="Note (optional)" maxlength="500" aria-label="Note"></textarea>` to the `#add` form.
- `main.js`: POST body includes `note` only when non-empty. Toggle PATCH unchanged (`{done}`). Keep `editingId` (module variable). Click on `button[data-edit-note]` sets `editingId` and refreshes. Submit on `form.note-edit` -> `PATCH {note: textarea.value}` (empty string clears), then `editingId = null`, refresh. On API error show it in `#error` and keep the editor open. Cancel button clears `editingId`.
- `render.js`: `renderTodos(todos, editingId = null)`. Per `<li>`, after the label and due: if `t.note`, `<div class="note">${esc(t.note)}</div>`; then if `t.id === editingId`, `renderNoteEditor(t)` -> `<form class="note-edit" data-id="N"><textarea name="note" maxlength="500">${esc(t.note ?? "")}</textarea><button>Save</button><button type="button" data-cancel-note>Cancel</button></form>`, else `<button type="button" data-edit-note data-id="N">${t.note ? "Edit note" : "Add note"}</button>`. Export `MAX_NOTE = 500`. No note markup when `note` is null/missing.
- `style.css`: `.note { white-space: pre-wrap; margin: .25rem 0 0 1.5rem; color: #444; }`, `.note-edit` layout, textarea sizing.
- Tests `test/web/render.test.js`: TS-10..TS-13.

**API contract (shared)**: §7.1. Todo JSON = `{id:number,title:string,done:boolean,createdAt:string,due:string|null,note:string|null,overdue:boolean}`. Errors: `400 {"error":string}`, `404 {"error":"not found"}`. The FE must not treat `note` as HTML.

### 11.2 Verification Plan
| ID | AC / FR | How to verify |
|---|---|---|
| TS-01 | AC-1, FR-01, FR-04 | API: POST with multi-line note -> 201, `note` equal incl. `\n`; GET list has it; POST without note -> `note:null` |
| TS-02 | AC-2, FR-02 | API: PATCH `{note:"b"}` changes it; PATCH `{note:null}`, `{note:""}`, `{note:"  "}` -> `null`; GET reflects |
| TS-03 | AC-3 | API: 500-char note accepted on POST and PATCH; 501 -> 400 with message; 501 spaces -> 400 |
| TS-04 | AC-3 | API: `123`, `true`, `{}`, `[]` on POST and PATCH -> 400; POST stores nothing (`GET` empty); PATCH leaves note unchanged |
| TS-05 | AC-3 | API: PATCH `{done:true, note:123}` -> 400 and `done` still false |
| TS-06 | FR-04 | API: PATCH `{done:true}` keeps note; PATCH `{note:"x"}` keeps `done`; PATCH `{}` -> 200 no change; unknown id -> 404 |
| TS-07 | regression | Existing `npm test`, `/healthz`, `/api/version`, search, filter, due tests pass; toggle via `{done:false}` still works |
| TS-08 | FR-04 | API: todos created before any note (no `note` in POST) list `note:null` |
| TS-09 | AC-4 | API: note `<script>alert(1)</script>` stored and returned verbatim (escaping is FE's job) |
| TS-10 | AC-1, FR-03 | render: `renderTodos` with note outputs `<div class="note">` under title; text with `\n` keeps `\n` and no `<br>` |
| TS-11 | FR-03 | render: todo with `note:null`/missing output has no `.note`; markup otherwise equals today's apart from the edit button |
| TS-12 | AC-4 | render: note `<img src=x onerror=alert(1)>&"'` appears escaped; no raw `<img`; same for textarea content in editor |
| TS-13 | AC-2 | render: `renderTodos(todos, id)` shows `form.note-edit` with current note prefilled only for that id; label "Add note" vs "Edit note" |
| TS-14 | AC-1..AC-2 (manual, browser) | Add todo with note -> shown under title with line breaks; edit -> updated; clear -> gone; paste `<b>x</b>` -> shown literally |

## 12. Open Questions and Risks
### 12.1 Unresolved
| ID | Item |
|---|---|
| Q-01 | A-2 (blank note = cleared) and A-3 (PATCH without `done` no longer resets it) need product confirmation. Low impact. |
| Q-02 | Not scouted (Tier C): none; org docs unavailable (§1.4). |
### 12.2 Resolved
N/A.
### 12.3 Risks
| ID | Risk | Mitigation |
|---|---|---|
| R-01 | UTF-16 length counts an emoji as 2 | A-1; FE `maxlength` uses the same unit |
| R-02 | Auto-refresh while editing could drop typed text | Refresh only happens on user actions; editor state kept in `editingId`; unsaved text lost on toggle/filter change (accepted) |

## Appendix
### A. Alternatives Considered
#### A.1 Candidate comparison
| | A: extend `PATCH /api/todos/:id` (chosen) | B: new `PUT /api/todos/:id/note` |
|---|---|---|
| Routes | None added | New route and regex |
| PRD FR-04 ("on create and on update") | Met | Met |
| Atomicity with `done` | One validated update | Two endpoints |
| Cost | Small change in `app.js`, one behaviour change (A-3) | No PATCH change; more code |
Rejected B: more surface for the same result.
#### A.2 ADRs affected
None (repo has no ADRs).
### B. Migration and Rollout Plan
N/A - in-memory store, no migration.
### C. References
PRD: issue #16. `CLAUDE.md`. Prior TD: `docs/design/issue-13.md`.
