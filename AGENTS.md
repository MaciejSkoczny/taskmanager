# AGENTS.md

Guidance for AI coding agents working in this repository.

## Project

- **Name:** taskmanager
- **Description:** A simple Task Management CRUD application. Users can create, view
  and delete tasks (no update/edit functionality in the initial scope).
- **Specs:** `specs/start/taskadmin.feature` (Gherkin behaviour) and
  `specs/start/spec.md` (technical spec). Read both before changing code; keep them in
  sync with the implementation.
- **Status:** Implemented per spec (untested in a browser).

## Tech stack

- Static web app: HTML5, CSS3, Vanilla JavaScript. No framework, no build step, no
  dependencies, no CDNs, no network requests.
- Persistence: browser `localStorage` only (no backend).
- No automated tests (explicitly out of scope).
- Run: open `index.html` or serve the folder with any static server
  (e.g. `python3 -m http.server`).

## Layout

```
index.html
css/styles.css
js/storage.js   # localStorage load/save
js/tasks.js     # validate, create, list, get, remove
js/app.js       # DOM wiring and rendering
```

Plain classic scripts loaded with `defer` in this order (no ES modules, so it works
from `file://`); namespaces exposed on `window`.

## Data model

- Task: `{ id, title, startDate, description, status }`
- `id`: `crypto.randomUUID()` (fallback to timestamp + random)
- `title`: required, trimmed, max 100. `startDate`: required, `YYYY-MM-DD`.
  `description`: optional, max 500.
- `status`: one of `"To Do"` (default), `"In Progress"`, `"Done"`.
- Storage key `taskadmin.tasks`: JSON array. Invalid/missing data is treated as empty.
- List sorted by `startDate` ascending.

## Technical rules

- Scope is create, view, delete only. Do not add edit/update.
- Render with `createElement`/`textContent`; never `innerHTML` with user data (XSS).
- Delete confirmation is inline in the page, not `window.confirm`.
- Wrap `localStorage` writes in try/catch and show an error on failure.
- Accessible, responsive UI (two columns at >= 768px); labelled inputs, `aria-live`
  for messages, real `<button>` elements.

## Repository

- Default branch: `main`
- Git identity is configured globally; do not override it per repo.
- No remote is configured yet.

## Conventions

- Commit only when asked. Do not commit secrets (`.env`, credentials files).
- Keep changes small and focused; do not add dependencies or tooling without a reason.
- Keep the "Status" and "Layout" sections current as the code changes.
