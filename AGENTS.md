# AGENTS.md

Guidance for AI coding agents working in this repository.

## Project

- **Name:** taskmanager
- **Description:** A simple Task Management CRUD application. Users can create, view,
  update and delete tasks.
- **Specs:** `specs/start/taskadmin.feature` (Gherkin behaviour) and
  `specs/start/spec.md` (technical spec); task dependencies: `specs/task-dependencies/`; calendar view: `specs/calendar-view/calendar-view.feature`
  and `specs/calendar-view/spec.md`; Kanban board: `specs/kanban-view/`; Gantt chart: `specs/gantt-view/`; visual design (Figma tokens): `specs/figma-design/`; REST API and database: `specs/rest-api/`. Read the relevant ones before changing code; keep them in
  sync with the implementation.
- **Status:** Implemented per spec (create, view, update, delete; tasks have an optional due date; list, month-calendar, Kanban board and Gantt chart views; in the Gantt chart tasks can be moved, resized, linked, unlinked and edited; board cards can be dragged to reorder or change status; calendar tasks can be dragged to other days and months, or by an edge to change the start or due date). A task may depend on one other task. Tasks are stored in PostgreSQL behind a REST API (OpenAPI) served by the same Node/Express server as the web site. Covered by Playwright BDD
  e2e tests (browser scenarios in Chromium, plus API scenarios).

## Tech stack

- Front end: HTML5, CSS3, Vanilla JavaScript. No framework, no build step, no CDNs.
- Back end: Node.js (ESM) + Express 5 + `pg`, PostgreSQL. One server (`server/`) serves the API under
  `/api` (OpenAPI 3 description in `server/openapi.yaml`, served at `/api/openapi.yaml`) and the static
  files (`index.html`, `css/`, `js/` and `docs/api.html` only).
- Persistence: PostgreSQL only; the browser stores nothing (no `localStorage`). Config: `DATABASE_URL`
  (default `postgres://postgres:postgres@localhost:5432/taskmanager`), `PORT` (default 3000). The
  `tasks` table is created at startup.
- E2E tests: Playwright + `playwright-bdd`, dev dependencies. The Gherkin files in `specs/*/*.feature`
  are the executable test source; step definitions live in `tests/e2e/steps.js`. All scenarios share
  one database, so Playwright runs with one worker.
- Run: start PostgreSQL (e.g. `docker run -d --name taskmanager-pg -p 5432:5432 -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=taskmanager postgres:16`),
  then `npm install` and `npm start` (http://localhost:3000). Opening `index.html` directly no longer works.
- Test: PostgreSQL running, `npm install`, `npx playwright install chromium`, then `npm run test:e2e`
  (`bddgen` generates specs into `tests/e2e/.features-gen/`, git-ignored; Playwright starts
  `node server/index.js` on port `E2E_PORT`, default 4173; sessions running in parallel need their own
  `E2E_PORT` and `DATABASE_URL`, or they may test each other's code and empty each other's tables). The tests empty the `tasks` table, so never point `DATABASE_URL`
  at data you care about.
- CI: `.github/workflows/e2e.yml` runs the e2e suite (with a `postgres:16` service) on pushes to `main` and on
  pull requests and uploads the Playwright report. There is no deployment: GitHub Pages cannot run the
  Node server or the database.

## Layout

```
index.html
css/styles.css
js/tasks.js     # validate; API client with a task cache: refresh, create, update, reschedule, list, column, move, get, remove; dependency dates and candidates
js/calendar.js  # pure date logic for the calendar view (month grid, tasks per day, new dates after a drag)
js/gantt.js     # pure layout logic for the Gantt view (row order, timeline range)
js/app.js       # DOM wiring and rendering (list/calendar/board/Gantt views, task pop up, dialogs), 5 s refresh
specs/start/            # taskadmin.feature + spec.md (tasks: create, view, update, delete)
specs/calendar-view/    # calendar-view.feature + spec.md (month calendar view)
specs/kanban-view/      # kanban-view.feature + spec.md (board with a column per status)
specs/gantt-view/       # gantt-view.feature + spec.md (timeline with dependencies; edit dates and links)
specs/figma-design/     # figma-design.feature + spec.md (colours, type, radii from the Figma file)
specs/rest-api/         # rest-api.feature + spec.md (REST API, OpenAPI, PostgreSQL)
specs/task-dependencies/ # task-dependencies.feature + spec.md (one task depends on another)
docs/api.html          # API documentation (HTML, served at /docs/api.html); docs/api.md is the Markdown copy
server/                 # index.js, app.js, routes.js, tasks-repo.js, db.js, validation.js, openapi.yaml
tests/e2e/steps.js    # Playwright BDD step definitions for all .feature files
playwright.config.js  # Playwright + playwright-bdd config
package.json          # dependencies (express, pg), dev dependencies and scripts (start, test:e2e)
.github/workflows/e2e.yml                # CI: e2e tests with a PostgreSQL service
.claude/skills/newfeature-workflow/      # project skill for building new features
.claude/skills/bugfix-workflow/          # project skill for fixing bugs
```

Front-end scripts are plain classic scripts loaded with `defer` in this order (no ES modules);
namespaces exposed on `window`. The server code under `server/` is ESM.

## Data model

- Task: `{ id, title, startDate, dueDate, description, status, storyPoints, dependsOn, boardOrder? }`
- `id`: UUID generated by PostgreSQL
- `title`: required, trimmed, max 100. `startDate`: required, `YYYY-MM-DD`; the form defaults it to today and it can be changed (a later
  start date pulls an earlier due date along).
  `dueDate`: optional (`""` if unset; form defaults to today), `YYYY-MM-DD`, not before `startDate`.
  `storyPoints`: required, one of 1, 2, 3, 5, 8, 13, 21 (Fibonacci); a modal warning shows
  when empty. `description`: optional, max 500.
- `status`: one of `"To Do"` (default), `"In Progress"`, `"Done"`. The board heads the To Do
  and Done columns "Pending" and "Completed".
- `dependsOn`: id of one other task or `""`. The dependent task starts the day after that one ends at the earliest
  (dates are pushed forward down the chain, never back) and cannot leave `To Do` until it is `Done`. No cycles;
  deleting the other task clears the field. Server writes run under one advisory lock (`server/tasks-repo.js`).
- `boardOrder`: optional position in the board column, set by `POST /api/tasks/{id}/move`; removed when the
  status is changed in the form. Unordered tasks follow ordered ones, by start date.
- Table `tasks` (see `specs/rest-api/spec.md`); JSON shape as above. `localStorage` data from earlier versions is ignored.
- List sorted by `startDate` ascending.

## Technical rules

- Scope is create, view, update, delete, plus a month calendar view (only dates can be changed there, by drag and drop or Shift / Alt+Shift+arrows) and a Kanban board view (drag and drop or Shift+arrows to
  move cards) and a Gantt chart view (change dates and dependencies, edit tasks) (List / Calendar / Board / Gantt
  switcher in the toolbar, shared details panel). Update reuses the create form in edit mode. The form
  lives in a modal `<dialog id="task-dialog">` opened by "New task" / "Edit"; it closes on save,
  Cancel or Esc.
- The app reloads the task list every 5 seconds and when the tab becomes visible, so other tabs and clients stay up to date. Writes (`Tasks.create/update/reschedule/remove/move`) are asynchronous; reads (`list/get/column`) use the in-memory cache.
- The dependency date rule also exists twice: `shiftedDates` in `js/tasks.js` and `afterDependency` in `server/tasks-repo.js`.
- Validation rules exist twice: `js/tasks.js` (instant inline errors) and `server/validation.js` (authoritative). Change both together.
- When changing behaviour, update the `.feature` file and `tests/e2e/steps.js` together; all
  scenarios must pass.
- Render with `createElement`/`textContent`; never `innerHTML` with user data (XSS).
- Delete confirmation is a modal `<dialog>` in the page (like the story points warning), not `window.confirm`.
- Failed API calls show "Could not reach the server" (form error in the pop up, `#app-error` elsewhere); never swallow them.
- API: one endpoint per operation, described in `server/openapi.yaml`; keep it in sync with `server/routes.js`. SQL only with parameters.
- Styling: use the CSS custom properties in `css/styles.css` (tokens from the Figma design, see
  `specs/figma-design/spec.md`); no hard-coded colours in new rules. Fonts: Lexend Deca / Manrope
  are named first but never loaded from a CDN. Keep text/background pairs at WCAG AA contrast.
- Accessible, responsive UI (task list and details in two columns at >= 768px); labelled inputs, `aria-live`
  for messages, real `<button>` elements. Status is never conveyed by colour alone (text or
  `aria-label` as well). Status CSS classes come from `statusClass()` in `app.js`
  (`todo`, `in-progress`, `done`).
- Tests: seed data through the API (`seed()` in `steps.js`), never through the browser; locate form fields with `getByLabel(..., { exact: true })` (badges and legends carry
  similar `aria-label`s); fix the date with `page.clock.setFixedTime` (step `today is "..."`)
  for anything that depends on the current date.

## Repository

- Default branch: `main`
- Git identity is configured globally; do not override it per repo.
- Remote: `origin` = `https://github.com/MaciejSkoczny/taskmanager.git`. The old GitHub Pages site
  (https://maciejskoczny.github.io/taskmanager/) is no longer updated; hosting for the Node server is undecided.

## Conventions

- New features: use the `newfeature-workflow` skill (worktree, Gherkin, spec, user review, build,
  run, tests). Work on a `feature/<name>` branch in its own git worktree (`.claude/worktrees/<name>`,
  git-ignored), never directly on `main`.
- In a worktree, never check out `main`. Work on your own branch and update it from `origin/main`
  (`git fetch origin`, then bring `origin/main` into your branch).
- Bug fixes: use the `bugfix-workflow` skill (failing test first, root cause, user review,
  minimal fix). Work on a `fix/<name>` branch or the current non-`main` branch.
- Commit only when asked; for features, in three commits: Gherkin, spec, then implementation with tests.
  Merge to `main` and push only when asked; a push to `main` runs CI (no deployment).
- Do not commit secrets (`.env`, credentials files, API tokens such as Figma's).
- Keep changes small and focused; do not add dependencies or tooling without a reason.
- Keep the "Status" and "Layout" sections current as the code changes.
