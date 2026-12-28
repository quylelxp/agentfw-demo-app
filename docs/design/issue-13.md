---
td_id: TD-2026-013
title: "Due dates on todos"
template_version: 2
status: In Review
version: "1.0"
created: 2026-12-28
updated: 2026-12-28
authors: []
reviewers: []
related: []
prd: "issue #13"
repos:
  - name: agentfw-demo-app
    tier: A
    scouted: true
decision:
  selected: "Server computes overdue; due stored as YYYY-MM-DD string"
  summary: "Add optional `due` to the in-memory store, `overdue` filter and `overdue` flag computed server-side in UTC."
  human_approved: false
adrs:
  follows: []
  supersedes: []
---

# Technical Design: Due dates on todos

## 0. Agent Summary
- Add optional `due` (`YYYY-MM-DD` | `null`) to todos; POST validates it (400 on bad value, nothing stored).
- New filter `overdue` (not done, `due` < today UTC); combines with `q`.
- Every todo JSON carries `overdue: boolean`, computed by the server, so the browser needs no clock (AC-3).
- FE: date input in add form, due date shown per todo, `overdue` class, new Overdue filter link.
- No new files, deps, endpoints, stores. Work packages: WP-BE, WP-FE (§11.1).

## 1. Introduction / Motivation
### 1.1 Problem Statement
Team members cannot tell which todos are urgent (PRD #13).
### 1.2 Goals
FR-01..FR-04, AC-1..AC-5.
### 1.3 Non-Goals
Editing due after creation, per-user time zones, reminders (PRD out of scope).
### 1.4 Assumptions, Constraints, Dependencies
- Repo scope = this repo only. Org-wide precedent search, `lxp-system-docs`, `aic:be-context` gates not available: skipped.
- Node stdlib only, no build step (CLAUDE.md).
- A-1: past due dates are allowed at creation (PRD only rejects invalid dates).
- A-2: `due: ""` is invalid (400); the FE omits the field when the input is empty.
- A-3: `due` is immutable after creation, so `PATCH` is unchanged apart from returning the new fields.

## 2. Requirements Coverage
### 2.1 Functional Requirements
| Req | Design | Section |
|---|---|---|
| FR-01 | `due` in POST body; date input in add form | §7.1, WP-FE |
| FR-02 | `due` + `overdue` in responses; render date, `overdue` class | §7.1, WP-FE |
| FR-03 | `FILTERS` gains `overdue`; filter in `list()` after search is applied independently | §5.2, WP-BE |
| FR-04 | `due` in/out; validator, 400 `{error}` | §7.1 |
### 2.2 Non-Functional Requirements
N/A - no NFRs in PRD. Validation is O(1); list is O(n) in-memory as today.

## 3. Scope
### 3.1 In Scope
`src/api/todos.js`, `src/api/app.js`, `web/*`, tests.
### 3.2 Out of Scope
See §1.3.
### 3.3 Phasing
N/A - single release.

## 4. System Overview
### 4.1 High-Level Diagram
N/A - no new component or flow topology; see §6 flow.
### 4.2 Components
| Component | Change |
|---|---|
| `src/api/todos.js` | `due` field, validator, `overdue` filter and flag, injectable clock |
| `src/api/app.js` | pass `body.due` to `store.add` |
| `web/render.js`, `main.js`, `index.html`, `style.css` | input, display, filter, highlight |
### 4.3 Key Design Decisions
| ID | Decision | Reason |
|---|---|---|
| D-01 | Server computes `overdue` and returns it | AC-3: server date in UTC; avoids client-clock/time zone drift |
| D-02 | Store `due` as the validated string | Dates only, no time; ISO strings compare correctly with `<` |
| D-03 | `createStore({ today = () => new Date().toISOString().slice(0, 10) } = {})`: injectable clock returning `YYYY-MM-DD`; the outer `= {}` keeps existing `createStore()` calls working [V src/api/app.js:31] | Deterministic tests without fake timers |
| D-04 | Validate in store (`add`), thrown `Error` becomes 400 via existing catch | Same pattern as title validation [V src/api/app.js:56-58] |
### 4.4 New components justification
N/A - no new component.

## 5. Data Management
### 5.1 Datastore Selection
N/A - in-memory array [V src/api/todos.js:6], resets on restart.
### 5.2 Data Model
Todo: `{ id, title, done, createdAt, due }` with `due: string | null`.
- `FILTERS = ["all","active","done","overdue"]` [V src/api/todos.js:2].
- `isOverdue(t) = t.due !== null && t.due < today() && !t.done`.
- `list(filter, q)`: filter `overdue` -> `isOverdue`; the existing search predicate still applies, so AC-4 holds.
- `view(t) = { ...t, overdue: isOverdue(t) }` used by `list`, `add`, `setDone` returns.
- `parseDue(v)`: `undefined`/`null` -> `null`; non-string -> error; else must match `/^\d{4}-\d{2}-\d{2}$/` and `new Date(v+"T00:00:00Z").toISOString().slice(0,10) === v` (rejects `2026-02-30`), else error. Message: `due must be a date in YYYY-MM-DD format`.
- `stats()` unchanged.
### 5.3 Consistency and Idempotency
N/A - single-process, synchronous store. Validation runs before `nextId++` and `push`, so nothing is stored on error (AC-5).
### 5.4 Retention, Backup and Encryption
N/A - no persistence.

## 6. Functional Design
### 6.1 Add todo with due date (FL-01)
```mermaid
sequenceDiagram
  Browser->>API: POST /api/todos {title, due?}
  API->>Store: add(title, due)
  Store-->>API: todo or Error
  API-->>Browser: 201 todo / 400 {error}
```
```plantuml
@startuml
Browser -> API: POST /api/todos {title, due?}
API -> Store: add(title, due)
Store --> API: todo or Error
API --> Browser: 201 todo / 400 {error}
@enduml
```
| Failure | Result |
|---|---|
| `due` malformed / impossible / non-string | 400 `{"error":"due must be a date in YYYY-MM-DD format"}`, nothing stored |
| title invalid | 400 as today (checked first) |
| bad JSON body | 400 as today |

## 7. Interface Design
### 7.1 Synchronous Interfaces (REST / gRPC)
| ID | Endpoint | Change |
|---|---|---|
| IF-01 | `POST /api/todos` | body accepts `due` |
| IF-02 | `GET /api/todos?filter=&q=` | `filter=overdue` allowed; items carry `due`, `overdue` |
| IF-03 | `PATCH /api/todos/:id` | response carries `due`, `overdue` |

#### IF-01 payloads
Request `{"title":"Pay rent","due":"2026-12-01"}` -> `201 {"id":1,"title":"Pay rent","done":false,"createdAt":"...","due":"2026-12-01","overdue":true}`.
Request `{"title":"Pay rent"}` -> `201 {..., "due":null,"overdue":false}`.
Request `{"title":"x","due":"2026-02-30"}` -> `400 {"error":"due must be a date in YYYY-MM-DD format"}`.
Invalid inputs (all 400): `"2026-02-30"`, `"tomorrow"`, `123`, `"2026-1-5"`, `""`, `"2026-01-05T00:00:00Z"`.
IF-02: `GET /api/todos?filter=overdue&q=milk` -> `200 [ ... ]` only not-done todos with `due` < today UTC and title containing "milk". Unknown filter still 400 `invalid filter`.
#### Interface limits and compatibility
Backward compatible: `due` optional; existing fields unchanged; new fields additive. Existing todos created without `due` return `due: null`.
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
| XSS via `due` | Server accepts only `^\d{4}-\d{2}-\d{2}$`; FE still passes it through `esc` |
| Oversized/garbage input | Strict format; body cap 10 KB [V src/api/app.js:22] |
### 8.3 Sensitive Data Handling
N/A - no personal data.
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
N/A - in-memory demo.

## 11. Implementation Handoff
### 11.1 Work Packages
**WP-BE** (`server.js`, `src/api/**`, `test/api/**`):
- `todos.js`: `FILTERS` + `overdue`; `createStore({ today = ... } = {})` per D-03; `parseDue`; `add(title, due)`; `view()` on every returned item; overdue filter.
- `app.js`: `store.add(body.title, body.due)`. No new routes or static files.
- Tests (`test/api/due.test.js`, injected clock): see §11.2 TS-01..TS-08.

**WP-FE** (`web/**`, `test/web/**`):
- `index.html`: add `<input type="date" name="due" aria-label="Due date">` to `#add` form.
- `main.js`: POST body `{ title, due }` with `due` only when non-empty (`e.target.due.value`).
- `render.js`: `FILTERS` gains `["overdue","Overdue"]` (`parseView`/`renderFilters` already derive from it). `renderTodos`: if `t.due`, append `<time datetime="${esc(t.due)}">due ${esc(t.due)}</time>`; add class `overdue` to `<li>` when `t.overdue === true`. No date shown when `due` null/missing.
- `style.css`: `li.overdue` (e.g. red text/border) and `time` styling.
- Tests (`test/web/render.test.js`): TS-09..TS-12.

**API contract (shared)**: §7.1. Todo JSON = `{id:number,title:string,done:boolean,createdAt:string,due:string|null,overdue:boolean}`. FE relies only on `overdue`, never compares dates itself. Errors: `400 {"error":string}`.

### 11.2 Verification Plan
| ID | AC / FR | How to verify |
|---|---|---|
| TS-01 | AC-1, FR-01 | API: POST with `due:"2026-12-01"`; 201 and GET list contains `due:"2026-12-01"` |
| TS-02 | AC-2 | API: POST without `due` -> `due:null`, `overdue:false`; FE render shows no date |
| TS-03 | AC-3 | API, clock fixed to `2026-06-15`: due `2026-06-14` -> overdue; `2026-06-15` and `2026-06-16` -> not; done todo with past due -> not overdue; no due -> not |
| TS-04 | AC-3 | API: `filter=overdue` returns only overdue, not-done todos |
| TS-05 | AC-4 | API: `filter=overdue&q=milk` returns only the overdue todo with "milk"; non-matching overdue and matching non-overdue excluded |
| TS-06 | AC-5, FR-04 | API: each of `2026-02-30`, `tomorrow`, `123`, `2026-1-5`, `""`, `true`, `{}`, `[]` -> 400 with message (`null` and omitted `due` are valid, see TS-02); `GET /api/todos` shows nothing stored; valid leap day `2028-02-29` accepted, `2027-02-29` rejected |
| TS-07 | FR-04 | API: PATCH response includes `due` and `overdue`; marking done clears `overdue` |
| TS-08 | regression | Existing `npm test`, `/healthz`, `/api/version`, search and filter tests pass |
| TS-09 | AC-1, FR-02 | render: `renderTodos` shows the due date in a `<time>` |
| TS-10 | FR-02 | render: `overdue` class present only when `overdue:true` |
| TS-11 | FR-03 | render: `renderFilters` has Overdue link; `parseView("?filter=overdue&q=milk")` keeps both; `viewHref` round-trips |
| TS-12 | security | render: `due` containing `<script>` is escaped |

## 12. Open Questions and Risks
### 12.1 Unresolved
| ID | Item |
|---|---|
| Q-01 | A-1, A-2 need product confirmation (past dates allowed; `""` rejected). Low impact. |
| Q-02 | Not scouted (Tier C): none; org docs unavailable (§1.4). |
### 12.2 Resolved
N/A.
### 12.3 Risks
| ID | Risk | Mitigation |
|---|---|---|
| R-01 | UTC date differs from user's local date near midnight | Accepted per AC-3; per-user TZ out of scope |

## Appendix
### A. Alternatives Considered
#### A.1 Candidate comparison
| | A: server-computed `overdue` flag (chosen) | B: client computes overdue from `due` |
|---|---|---|
| AC-3 (server UTC date) | Met | Violated: browser clock/time zone |
| Filter | Server filters either way | Server must still compute |
| Testability | Injected clock in store | Needs fake browser date |
| Cost | One field in responses | Duplicates logic in FE |
Rejected B: contradicts AC-3 and duplicates the rule.
#### A.2 ADRs affected
None (repo has no ADRs).
### B. Migration and Rollout Plan
N/A - in-memory store, no migration.
### C. References
PRD: issue #13. `CLAUDE.md`. Prior TD: `docs/design/issue-7.md`.
