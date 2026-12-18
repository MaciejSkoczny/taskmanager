# AGENTS.md

Guidance for AI coding agents working in this repository.

## Project

- **Name:** taskmanager
- **Description:** A simple Task Management CRUD application. Users can create, view,
  update and delete tasks.
- **Specs:** `specs/start/taskadmin.feature` (Gherkin behaviour) and
  `specs/start/spec.md` (technical spec); calendar view: `specs/calendar-view/calendar-view.feature`
  and `specs/calendar-view/spec.md`. Read the relevant ones before changing code; keep them in
  sync with the implementation.
- **Status:** Implemented per spec (create, view, update, delete; tasks have an optional due date; list and month-calendar views). Covered by Playwright BDD
  e2e tests in a real browser (Chromium).

## Tech stack

- Static web app: HTML5, CSS3, Vanilla JavaScript. No framework, no build step, no
  dependencies, no CDNs, no network requests.
- Persistence: browser `localStorage` only (no backend).
- E2E tests: Playwright + `playwright-bdd`, dev dependencies only (the app itself has no
  runtime dependencies). The Gherkin files in `specs/*/*.feature` are the executable
  test source; step definitions live in `tests/e2e/steps.js`.
- Run: open `index.html` or serve the folder with any static server
  (e.g. `python3 -m http.server`).
- Test: `npm install`, `npx playwright install chromium`, then `npm run test:e2e`
  (`bddgen` generates specs into `tests/e2e/.features-gen/`, git-ignored; Playwright starts
  its own static server on port 4173).
- CI/CD: `.github/workflows/e2e.yml` runs the e2e suite on pushes to `main` and on pull requests
  and uploads the Playwright report as an artifact. On `main`, the `deploy` job publishes the
  app (`index.html`, `css/`, `js/`) to GitHub Pages only after the tests pass. Pages must be
  set to "GitHub Actions" as its source (Settings > Pages), otherwise the built-in branch
  deploy runs in parallel and ungated.

## Layout

```
index.html
css/styles.css
js/storage.js   # localStorage load/save
js/tasks.js     # validate, create, update, list, get, remove
js/calendar.js  # pure date logic for the calendar view (month grid, tasks per day)
js/app.js       # DOM wiring and rendering
tests/e2e/steps.js    # Playwright BDD step definitions for the .feature file
playwright.config.js  # Playwright + playwright-bdd config
package.json          # dev dependencies and test scripts only
```

Plain classic scripts loaded with `defer` in this order (no ES modules, so it works
from `file://`); namespaces exposed on `window`.

## Data model

- Task: `{ id, title, startDate, dueDate, description, status, storyPoints }`
- `id`: `crypto.randomUUID()` (fallback to timestamp + random)
- `title`: required, trimmed, max 100. `startDate`: automatic (today on create, read-only in the form); required, `YYYY-MM-DD`.
  `dueDate`: optional (`""` if unset; form defaults to today), `YYYY-MM-DD`, not before `startDate`.
  `storyPoints`: required, one of 1, 2, 3, 5, 8, 13, 21 (Fibonacci); a modal warning shows
  when empty. `description`: optional, max 500.
- `status`: one of `"To Do"` (default), `"In Progress"`, `"Done"`.
- Storage key `taskadmin.tasks`: JSON array. Invalid/missing data is treated as empty.
- List sorted by `startDate` ascending.

## Technical rules

- Scope is create, view, update, delete. Update reuses the create form in edit mode. The form
  lives in a modal `<dialog id="task-dialog">` opened by "New task" / "Edit"; it closes on save,
  Cancel or Esc.
- When changing behaviour, update the `.feature` file and `tests/e2e/steps.js` together; all
  scenarios must pass.
- Render with `createElement`/`textContent`; never `innerHTML` with user data (XSS).
- Delete confirmation is a modal `<dialog>` in the page (like the story points warning), not `window.confirm`.
- Wrap `localStorage` writes in try/catch and show an error on failure.
- Accessible, responsive UI (task list and details in two columns at >= 768px); labelled inputs, `aria-live`
  for messages, real `<button>` elements.

## Repository

- Default branch: `main`
- Git identity is configured globally; do not override it per repo.
- Remote: `origin` = `https://github.com/MaciejSkoczny/taskmanager.git`. Live site:
  https://maciejskoczny.github.io/taskmanager/ (deployed by CI from `main`).

## Conventions

- Commit only when asked. Do not commit secrets (`.env`, credentials files).
- Keep changes small and focused; do not add dependencies or tooling without a reason.
- Keep the "Status" and "Layout" sections current as the code changes.
