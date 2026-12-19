# AGENTS.md

Guidance for AI coding agents working in this repository.

## Project

- **Name:** taskmanager
- **Description:** A simple Task Management CRUD application. Users can create, view,
  update and delete tasks.
- **Specs:** `specs/start/taskadmin.feature` (Gherkin behaviour) and
  `specs/start/spec.md` (technical spec); calendar view: `specs/calendar-view/calendar-view.feature`
  and `specs/calendar-view/spec.md`; Kanban board: `specs/kanban-view/`; visual design (Figma tokens): `specs/figma-design/`. Read the relevant ones before changing code; keep them in
  sync with the implementation.
- **Status:** Implemented per spec (create, view, update, delete; tasks have an optional due date; list, month-calendar and Kanban board views; board cards can be dragged to reorder or change status). Covered by Playwright BDD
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
js/tasks.js     # validate, create, update, list, column, move, get, remove
js/calendar.js  # pure date logic for the calendar view (month grid, tasks per day)
js/app.js       # DOM wiring and rendering (list/calendar/board views, task pop up, dialogs)
specs/start/            # taskadmin.feature + spec.md (tasks: create, view, update, delete)
specs/calendar-view/    # calendar-view.feature + spec.md (month calendar view)
specs/kanban-view/      # kanban-view.feature + spec.md (board with a column per status)
specs/figma-design/     # figma-design.feature + spec.md (colours, type, radii from the Figma file)
tests/e2e/steps.js    # Playwright BDD step definitions for all .feature files
playwright.config.js  # Playwright + playwright-bdd config
package.json          # dev dependencies and test scripts only
.github/workflows/e2e.yml                # CI: e2e tests, then deploy to GitHub Pages
.claude/skills/newfeature-workflow/      # project skill for building new features
.claude/skills/bugfix-workflow/          # project skill for fixing bugs
```

Plain classic scripts loaded with `defer` in this order (no ES modules, so it works
from `file://`); namespaces exposed on `window`.

## Data model

- Task: `{ id, title, startDate, dueDate, description, status, storyPoints, boardOrder? }`
- `id`: `crypto.randomUUID()` (fallback to timestamp + random)
- `title`: required, trimmed, max 100. `startDate`: required, `YYYY-MM-DD`; the form defaults it to today and it can be changed (a later
  start date pulls an earlier due date along).
  `dueDate`: optional (`""` if unset; form defaults to today), `YYYY-MM-DD`, not before `startDate`.
  `storyPoints`: required, one of 1, 2, 3, 5, 8, 13, 21 (Fibonacci); a modal warning shows
  when empty. `description`: optional, max 500.
- `status`: one of `"To Do"` (default), `"In Progress"`, `"Done"`. The board heads the To Do
  and Done columns "Pending" and "Completed".
- `boardOrder`: optional position in the board column, set by `Tasks.move`; removed when the
  status is changed in the form. Unordered tasks follow ordered ones, by start date.
- Storage key `taskadmin.tasks`: JSON array. Invalid/missing data is treated as empty.
- List sorted by `startDate` ascending.

## Technical rules

- Scope is create, view, update, delete, plus a read-only month calendar view and a Kanban board view (drag and drop or Shift+arrows to
  move cards) (List / Calendar / Board
  switcher in the toolbar, shared details panel). Update reuses the create form in edit mode. The form
  lives in a modal `<dialog id="task-dialog">` opened by "New task" / "Edit"; it closes on save,
  Cancel or Esc.
- A `storage` event listener re-renders so other open browser tabs stay up to date.
- When changing behaviour, update the `.feature` file and `tests/e2e/steps.js` together; all
  scenarios must pass.
- Render with `createElement`/`textContent`; never `innerHTML` with user data (XSS).
- Delete confirmation is a modal `<dialog>` in the page (like the story points warning), not `window.confirm`.
- Wrap `localStorage` writes in try/catch and show an error on failure.
- Styling: use the CSS custom properties in `css/styles.css` (tokens from the Figma design, see
  `specs/figma-design/spec.md`); no hard-coded colours in new rules. Fonts: Lexend Deca / Manrope
  are named first but never loaded from a CDN. Keep text/background pairs at WCAG AA contrast.
- Accessible, responsive UI (task list and details in two columns at >= 768px); labelled inputs, `aria-live`
  for messages, real `<button>` elements. Status is never conveyed by colour alone (text or
  `aria-label` as well). Status CSS classes come from `statusClass()` in `app.js`
  (`todo`, `in-progress`, `done`).
- Tests: locate form fields with `getByLabel(..., { exact: true })` (badges and legends carry
  similar `aria-label`s); fix the date with `page.clock.setFixedTime` (step `today is "..."`)
  for anything that depends on the current date.

## Repository

- Default branch: `main`
- Git identity is configured globally; do not override it per repo.
- Remote: `origin` = `https://github.com/MaciejSkoczny/taskmanager.git`. Live site:
  https://maciejskoczny.github.io/taskmanager/ (deployed by CI from `main`).

## Conventions

- New features: use the `newfeature-workflow` skill (branch, Gherkin, spec, user review, build,
  run, tests). Work on a `feature/<name>` branch, never directly on `main`.
- Bug fixes: use the `bugfix-workflow` skill (failing test first, root cause, user review,
  minimal fix). Work on a `fix/<name>` branch or the current non-`main` branch.
- Commit only when asked; for features, in three commits: Gherkin, spec, then implementation with tests.
  Merge to `main` and push only when asked; a push to `main` deploys if the tests pass.
- Do not commit secrets (`.env`, credentials files, API tokens such as Figma's).
- Keep changes small and focused; do not add dependencies or tooling without a reason.
- Keep the "Status" and "Layout" sections current as the code changes.
