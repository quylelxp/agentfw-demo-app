# agentfw-demo-app

Small "team todos" web app used as the target of the agent framework PoC.

- Node.js 26, ES modules, **no dependencies**: use only the standard library (`node:http`, `node:test`, ...). Do not add packages; the sandboxes and the demo environment have no npm registry access.
- Layout: `server.js` (entry), `src/app.js` (routes), `src/page.js` (HTML page), `src/todos.js` (in-memory store), `test/*.test.js`.
- Tests: `npm test` (runs `node --test`). Every change comes with tests; keep them fast and self-contained (start the app on port 0 as `test/app.test.js` does).
- Run locally: `PORT=8080 npm start`. `/healthz` and `/api/version` must keep working: the deployer's smoke test uses them.
- Escape anything user-provided that goes into HTML (see `esc` in `src/page.js`).
- Technical designs live in `docs/design/issue-<n>.md`.
