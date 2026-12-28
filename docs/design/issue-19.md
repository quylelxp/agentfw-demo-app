---
td_id: TD-2026-019
title: "Show progress next to the counter"
template_version: 2
status: In Review
version: "1.0"
created: 2026-12-28
updated: 2026-12-28
authors: []
reviewers: []
related: []
prd: "issue #19"
repos:
  - name: agentfw-demo-app
    tier: A
    scouted: true
decision:
  selected: "FE-only: new pure `renderStatus(stats)` in web/render.js composes the existing count with 'D of T done' from the existing /api/stats"
  summary: "No BE or API change. `/api/stats` already returns {total, remaining, done}; the page text becomes '<count> · D of T done'."
  human_approved: false
adrs:
  follows: []
  supersedes: []
---

# Technical Design: Show progress next to the counter

## 0. Agent Summary
- FE-only change. `GET /api/stats` already returns `{total, remaining, done}` [V src/api/todos.js:47-50]; no BE change, no new endpoint, no new static file.
- Add `renderProgress(stats)` -> `"D of T done"` and `renderStatus(stats)` -> `"<renderCount(remaining)> · <renderProgress>"` in `web/render.js`. `renderCount` is unchanged.
- `web/main.js` sets `#count` text from `renderStatus(stats)`. `refresh()` already runs after add and after tick [V web/main.js:49,66], so FR-02 needs no new wiring.
- Work packages: WP-FE only (§11.1); WP-BE is N/A.

## 1. Introduction / Motivation
### 1.1 Problem Statement
Counter shows only items left; users also want progress (PRD #19).
### 1.2 Goals
FR-01, FR-02, AC-1, AC-2.
### 1.3 Non-Goals
Progress bar, percentage, per-filter counts, API changes.
### 1.4 Assumptions, Constraints, Dependencies
- Repo scope = this repo only. Org-wide precedent search, `lxp-system-docs`, `aic:be-context` gates not available: skipped.
- Node stdlib only, no build step (CLAUDE.md).
- A-1: separator is ` · ` (U+00B7 middle dot, spaces both sides), as in AC-1. File is UTF-8; `index.html` and `/main.js` are served with `charset` / module JS (UTF-8 by default).
- A-2: "D of T done" has no singular form: `1 of 1 done`, `0 of 0 done`.
- A-3: stats are global (all todos), independent of active filter or search, same as today's count [V web/main.js:21-22].
- A-4: `renderCount` signature stays `(remaining)` so existing tests keep passing [V test/web/render.test.js:19-22].

## 2. Requirements Coverage
### 2.1 Functional Requirements
| Req | Design | Section |
|---|---|---|
| FR-01 | `renderProgress` + `renderStatus` fed by `/api/stats` `done`, `total` | §5.2, WP-FE |
| FR-02 | `refresh()` re-fetches stats after POST and after PATCH; unchanged | §6.1 |
### 2.2 Non-Functional Requirements
N/A - no NFRs in PRD.

## 3. Scope
### 3.1 In Scope
`web/render.js`, `web/main.js`, `test/web/`.
### 3.2 Out of Scope
`src/api/**`, `web/index.html` (`#count` already exists), `STATIC` table.
### 3.3 Phasing
N/A - single release.

## 4. System Overview
### 4.1 High-Level Diagram
N/A - no new component; see §6.1.
### 4.2 Components
| Component | Change |
|---|---|
| `web/render.js` | add `renderProgress`, `renderStatus` |
| `web/main.js` | import `renderStatus`; `$("count").textContent = renderStatus(stats)` |
### 4.3 Key Design Decisions
| ID | Decision | Reason |
|---|---|---|
| D-01 | Use existing `/api/stats`, no BE change | PRD FR-01; fields already present |
| D-02 | Pure functions in `render.js` | CLAUDE.md: DOM-free logic testable in Node |
| D-03 | Keep `renderCount(remaining)` as is; compose in `renderStatus` | Existing tests/callers unaffected |
| D-04 | Output set via `textContent`, numbers only | No user text, no HTML; `esc` not needed |
### 4.4 New components justification
N/A - no new component.

## 5. Data Management
### 5.1 Datastore Selection
N/A - no data change.
### 5.2 Data Model
No change. Functions:
- `renderProgress({done, total})` -> `` `${done} of ${total} done` ``.
- `renderStatus(stats)` -> `` `${renderCount(stats.remaining)} · ${renderProgress(stats)}` ``.
### 5.3 Consistency and Idempotency
N/A - read-only. Stats and todo list are fetched in one `Promise.all` in `refresh()`, same as today; a concurrent write between the two calls can show a momentarily mismatched list/count, as it does today.
### 5.4 Retention, Backup and Encryption
N/A - no storage.

## 6. Functional Design
### 6.1 Show progress after add or tick (FL-01)
```mermaid
sequenceDiagram
  Browser->>API: POST /api/todos or PATCH /api/todos/:id
  API-->>Browser: 201 / 200
  Browser->>API: GET /api/stats
  API-->>Browser: 200 {total, remaining, done}
  Browser->>Browser: #count = renderStatus(stats)
```
```plantuml
@startuml
Browser -> API: POST /api/todos or PATCH /api/todos/:id
API --> Browser: 201 / 200
Browser -> API: GET /api/stats
API --> Browser: 200 {total, remaining, done}
Browser -> Browser: #count = renderStatus(stats)
@enduml
```
| Failure | Result |
|---|---|
| `/api/stats` or `/api/todos` fails | existing catch: message in `#error`; `#count` keeps previous text [V web/main.js:25-27] |
| POST rejected (400) | existing: error shown, `refresh()` still runs, counts unchanged |

## 7. Interface Design
### 7.1 Synchronous Interfaces (REST / gRPC)
Consumed unchanged: `GET /api/stats` -> 200 `{"total":3,"remaining":2,"done":1}`.
No new or changed endpoint.
### 7.2 Asynchronous Interfaces (Kafka / Queue)
N/A - none.
### 7.3 Outbound Dependencies
N/A - none.

## 8. Security
### 8.1 Authentication and Authorization
N/A - no auth in app; unchanged.
### 8.2 Threat Model
N/A - rendered text is built from two server-supplied integers and written with `textContent` (D-04); no user text involved.
### 8.3 Sensitive Data Handling
N/A - no personal data.
### 8.4 Cryptography and Secrets
N/A.

## 9. Deployment
### 9.1 Deployment Architecture and Configuration
N/A - static files served as today.
### 9.2 Rollout Strategy
N/A - single release, revert to roll back.
### 9.3 Infrastructure Delta
None.
### 9.4 Monitoring and Alerting
N/A - `/healthz` and `/api/version` untouched.

## 10. Performance and Scalability
### 10.1 NFR Realization
N/A - no extra request: stats already fetched on every refresh.
### 10.2 Scaling and Bottlenecks
N/A.

## 11. Implementation Handoff
### 11.1 Work Packages
**WP-BE**: N/A. No change to `server.js`, `src/api/**`, `test/api/**`. Existing tests must still pass.

**WP-FE** (self-contained):
1. `web/render.js`: add and export
   ```js
   export function renderProgress({ done, total }) {
     return `${done} of ${total} done`;
   }
   export function renderStatus(stats) {
     return `${renderCount(stats.remaining)} · ${renderProgress(stats)}`;
   }
   ```
   Leave `renderCount` as is.
2. `web/main.js`: import `renderStatus` (instead of `renderCount`); in `refresh()` replace `renderCount(stats.remaining)` with `renderStatus(stats)`.
3. `test/web/render.test.js` (or a new `test/web/progress.test.js`): unit tests for `renderProgress` and `renderStatus` (see §11.2). Keep existing `renderCount` tests.
4. Optionally a static test reading `web/main.js` that asserts it calls `renderStatus` (pattern: `test/web/notes-static.test.js`).

API contract (unchanged, consumed by FE):
| Request | Response | Errors |
|---|---|---|
| `GET /api/stats` | 200 `{"total":<int>,"remaining":<int>,"done":<int>}`; `done + remaining = total` | none expected; a non-2xx is shown via `#error` |

### 11.2 Verification Plan
| Criterion | How to verify |
|---|---|
| AC-1 | Unit: `renderStatus({total:3, remaining:2, done:1})` equals `"2 items left · 1 of 3 done"` exactly |
| AC-2 | Unit: `renderStatus({total:0, remaining:0, done:0})` equals `"0 items left · 0 of 0 done"` |
| FR-01 | Unit: `renderProgress({total:5, remaining:0, done:5})` = `"5 of 5 done"`; singular count: `renderStatus({total:1, remaining:1, done:0})` = `"1 item left · 0 of 1 done"`. Integration: start app on port 0, add 3 todos, tick 1, `GET /api/stats` = `{total:3, remaining:2, done:1}` (the numbers the page renders) |
| FR-02 | Static test: `web/main.js` renders `#count` via `renderStatus(stats)` inside `refresh()`, and the add and change handlers call `refresh()`. Manual: `PORT=8080 npm start`, add a todo and tick one, text changes without reload |
| Regression | `npm test` passes, incl. existing `renderCount` tests, `/healthz`, `/api/version` |

## 12. Open Questions and Risks
### 12.1 Unresolved
None.
### 12.2 Resolved
Q: new endpoint? No, `/api/stats` has `done` and `total`.
### 12.3 Risks
| Risk | Mitigation |
|---|---|
| Middle dot garbled by encoding | Source files UTF-8; test asserts the exact string |

## Appendix
### A. Alternatives Considered
#### A.1 Candidate comparison
| Candidate | Result |
|---|---|
| 1. FE-only: compose `renderStatus` from existing stats (chosen) | Smallest change, no API change, testable in Node |
| 2. Add a preformatted `label` to `/api/stats` | Rejected: BE change and presentation in the API for no gain; contract is fixed by PRD (existing `/api/stats`) |
#### A.2 ADRs affected
None.
### B. Migration and Rollout Plan
N/A.
### C. References
PRD issue #19; `src/api/todos.js` `stats()`; `web/main.js` `refresh()`.
