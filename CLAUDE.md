# agentfw-demo-app

Small "team todos" web app used as the target of the agent framework PoC.

- Node.js 26, ES modules, **no dependencies**: use only the standard library (`node:http`, `node:test`, ...) and plain browser APIs. Do not add packages or build steps; the sandboxes and the demo environment have no npm registry access.
- Two areas, each owned by its own team (and agent):
  - **Backend (BE)**: `server.js` (entry), `src/api/app.js` (routes, static file serving), `src/api/todos.js` (in-memory store), tests in `test/api/`.
  - **Frontend (FE)**: `web/` is a static page served as is: `index.html`, `style.css`, `main.js` (DOM wiring and API calls, browser only), `render.js` (pure functions that return HTML strings; no DOM access, so Node tests can import them). Tests in `test/web/`.
  - The contract between them is the JSON API under `/api/` (see `src/api/app.js`). A new static file must be added to the `STATIC` table in `src/api/app.js` (a BE change).
- Tests: `npm test` (runs `node --test`, which finds `test/**/*.test.js`). Every change comes with tests; keep them fast and self-contained (start the app on port 0 as `test/api/app.test.js` does). Put DOM-free logic in `web/render.js` so it can be tested.
- Run locally: `PORT=8080 npm start`. `/healthz` and `/api/version` must keep working: the deployer's smoke test uses them.
- Escape anything user-provided that goes into HTML (`esc` in `web/render.js`).
- Technical designs live in `docs/design/issue-<n>.md`, QA test cases in `docs/qa/issue-<n>.md`.
