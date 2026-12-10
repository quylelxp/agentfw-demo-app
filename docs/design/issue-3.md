# TD: Footer shows short version linked to the commit (#3)

## Context
`renderPage` in `src/page.js` renders `<footer>version ${esc(version)}</footer>` with the full `version` (the `APP_SHA` env, default `"dev"`, wired in `server.js` and passed through `createApp` in `src/app.js`). The full SHA is unreadable in the footer and not clickable.

## Goals / non-goals
- Footer shows the first 7 chars of the SHA, linking to `https://github.com/quylelxp/agentfw-demo-app/commit/<full sha>`.
- `dev` is shown as plain text, no link.
- `/api/version` is unchanged (full SHA). Nothing else on the page changes.

## Design
Only `src/page.js` changes.

- Add a constant `COMMIT_URL = "https://github.com/quylelxp/agentfw-demo-app/commit/"`.
- Add a helper `versionHtml(version)`:
  - If `version` matches `/^[0-9a-f]{7,40}$/i`: return `<a href="${COMMIT_URL}${esc(version)}">${esc(version.slice(0, 7))}</a>`.
  - Otherwise (`dev`, or any non-SHA value such as the `test-sha` used in existing tests): return `esc(version)` with no link. This avoids producing broken commit links for arbitrary values; the regex also guarantees the URL part is safe, `esc` is applied anyway per CLAUDE.md.
- Footer becomes `<footer>version ${versionHtml(version)}</footer>` (keeping the "version " prefix so existing text is stable).
- Add `rel="noopener"` to the link; no `target` change (same tab is fine).

No changes to `app.js`, `server.js`, or the API.

## Test plan
Add to `test/app.test.js` (or a new `test/page.test.js` calling `renderPage` directly, which is fastest):
1. Full 40-char SHA `a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0`: HTML contains `href="https://github.com/quylelxp/agentfw-demo-app/commit/<full sha>"` and link text exactly `a1b2c3d`, and the footer does not contain the full SHA as text.
2. `version: "dev"`: footer contains `version dev` and no `<a` inside the footer.
3. Non-hex value (e.g. `test-sha`, or `<script>`): rendered escaped, no link.
4. Via the real app on port 0 with a SHA version: `GET /api/version` still returns `{ sha: <full sha>, ... }`; `GET /` contains the link.
5. `npm test` passes; existing tests unchanged.

## Rollout / rollback
Pure render change, no config or data. Deployer smoke test (`/healthz`, `/api/version`) is unaffected. Rollback = revert the commit.

## Open questions
None. Assumption: short SHA from `APP_SHA` is always a lowercase hex git SHA when not `dev`; anything else degrades to plain text.
