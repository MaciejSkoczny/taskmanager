# Technical Specification: Task REST API

Source behaviour: `specs/rest-api/rest-api.feature`

## 1. Scope

A Node.js + Express server that (a) serves the static web site and (b) exposes a REST API for tasks, described with an **OpenAPI 3.0** document. Tasks are stored in **PostgreSQL**. **The web app no longer uses `localStorage`**: it reads and writes tasks only through the API.

- One process, one port: `/api/*` is the API; everything else is the static site (`index.html`, `css/`, `js/`, plus the API documentation at `/docs/api.html`).
- Existing browser data in `localStorage` (`taskadmin.tasks`) is **not migrated** and is ignored.
- Out of scope: authentication, pagination, filtering, Swagger UI, schema migrations beyond "create if missing", live push (WebSocket/SSE).
- **Hosting:** GitHub Pages can only host static files, so the app can no longer be deployed there. The `deploy` job in `.github/workflows/e2e.yml` and the live-site notes in `AGENTS.md` are removed; the `e2e` job stays. Where to host the Node server and database is not decided here.

## 2. Stack and configuration

- Runtime dependencies (the first ones in the project): `express`, `pg`. Dev: `yaml` (tests parse the OpenAPI file).
- Environment variables:
  - `DATABASE_URL` (default `postgres://postgres:postgres@localhost:5432/taskmanager`)
  - `PORT` (default `3000`)
- The PostgreSQL connection pool is created lazily, so the static site is still served when the database is down; API calls then answer `503` with `{ "error": "Database unavailable" }`.
- `npm start` runs `node server/index.js`.

## 3. File structure

```
server/
├── index.js        # reads env, starts listening
├── app.js          # createApp(): express app, static files, API router, error handling
├── db.js           # pg Pool, ensureSchema(), row <-> task mapping
├── tasks-repo.js   # list, get, create, update, remove (SQL)
├── validation.js   # same rules as js/tasks.js validate()
├── routes.js       # the five endpoints
└── openapi.yaml    # OpenAPI 3.0 description, served at /api/openapi.yaml
```

Static files: only `index.html`, `css/`, `js/` and `docs/api.html` (the API documentation, `GET /docs/api.html`) are exposed (explicit routes), never `server/`, `node_modules/` or `specs/`.

## 4. Data model

PostgreSQL table, created at startup with `CREATE TABLE IF NOT EXISTS`:

```sql
CREATE TABLE IF NOT EXISTS tasks (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title        varchar(100) NOT NULL,
  start_date   date NOT NULL,
  due_date     date,                        -- NULL when not set
  description  varchar(500) NOT NULL DEFAULT '',
  status       text NOT NULL CHECK (status IN ('To Do','In Progress','Done')),
  story_points integer NOT NULL CHECK (story_points IN (1,2,3,5,8,13,21)),
  board_order  integer,                     -- NULL until placed on the Kanban board
  created_at   timestamptz NOT NULL DEFAULT now(),
  -- depends_on is added by ALTER TABLE, see specs/task-dependencies/spec.md
  CHECK (due_date IS NULL OR due_date >= start_date)
);
```

Board order: `board_order integer` (nullable) is added to the table; it is set only by the move endpoint and reset to NULL when `status` changes through `PUT`. JSON representation (same shape as the front-end `Task`; `boardOrder` is present only when set):

```json
{ "id": "uuid", "title": "…", "startDate": "YYYY-MM-DD", "dueDate": "YYYY-MM-DD or \"\"",
  "description": "…", "status": "To Do | In Progress | Done", "storyPoints": 1, "dependsOn": "uuid or \"\"" }
```

`date` columns are returned as plain `YYYY-MM-DD` strings (no timezone shifting); `due_date` NULL maps to `""`.

## 5. Endpoints

| Operation | Method and path | Request body | Success | Errors |
|---|---|---|---|---|
| List tasks | `GET /api/tasks` | – | `200` array of tasks, sorted by `startDate`, ties by creation order | `503` |
| Create task | `POST /api/tasks` | task without `id` | `201` task, `Location: /api/tasks/{id}` | `400`, `503` |
| Get task | `GET /api/tasks/{id}` | – | `200` task | `404`, `503` |
| Update task | `PUT /api/tasks/{id}` | task without `id` (full replacement, same rules as create) | `200` task | `400`, `404`, `503` |
| Delete task | `DELETE /api/tasks/{id}` | – | `204` no body | `404`, `503` |
| Move task (Kanban) | `POST /api/tasks/{id}/move` | `{ "status": "...", "index": n }` – `index` is the position among the other tasks of the target status | `200` task | `400`, `404`, `503` |
| OpenAPI document | `GET /api/openapi.yaml` | – | `200` YAML | – |

- Move: same semantics as `Tasks.move` in `js/tasks.js` today: the task gets the target status and is placed at `index` (clamped); every task of that column gets a `boardOrder` equal to its position; one SQL transaction. Unordered tasks of a column follow ordered ones, by start date. Moving to the same place changes nothing and still answers `200`. Invalid `status` or non-integer `index` → `400`.
- Validation errors: `400` with `{ "error": "Validation failed", "errors": { "<field>": "<message>" } }`. Rules and messages are those of `Tasks.validate` in `js/tasks.js` (title required/max 100, startDate required and real date, dueDate real date and not before startDate, status in the list, storyPoints required and Fibonacci, description max 500). `status` defaults to `"To Do"` when omitted. `storyPoints` is accepted as a number or a numeric string. `id` in a body is ignored.
- Dependencies (`dependsOn`): extra rules, date adjustments and errors are in `specs/task-dependencies/spec.md`.
- Malformed JSON body: `400` `{ "error": "Malformed JSON" }`.
- An `{id}` that is not a UUID is answered `404` (never a database error).
- Unknown `/api/*` paths: `404` JSON `{ "error": "Not found" }`.
- Unexpected errors: `500` `{ "error": "Internal error" }` without details.
- SQL uses parameterised queries only.

## 6. Front-end changes

- `js/storage.js` is deleted; `Storage_` and the `storage` event listener go away.
- `js/tasks.js` keeps `STATUSES`, `STORY_POINTS`, `DEFAULT_STATUS` and the pure `validate` (used for instant inline errors), but `create`, `update`, `get`, `remove`, `list`, `column`, `move` become **asynchronous** `fetch` calls (`Promise`) to `/api/tasks`. The server validates again; its `400` errors are shown inline exactly like local ones.
- `js/app.js` keeps an in-memory cache of the task list: it loads it on start, after every change and on refresh, then renders synchronously from the cache as today. `Tasks.list/get/column` read that cache; only writes wait on the network.
- Network or `5xx` failure on a write: nothing changes, the pop up stays open and the existing error message area shows "Could not reach the server" (replaces the old storage error message). Failure on load: the list area shows the same message.
- **Other open tabs and clients:** the app reloads the task list every 5 seconds and when the tab becomes visible again, replacing the `storage` event. An open task form is not touched.
- Script order: `tasks.js`, `calendar.js`, `app.js` (no `storage.js`).

## 7. Scenario mapping

| Feature scenario | Implementation / test |
|---|---|
| The same server serves the web site | `express.static` routes → `GET /` returns `index.html` |
| The API describes itself with OpenAPI | `GET /api/openapi.yaml`; test parses it and checks the operations |
| Create a task | `POST /api/tasks` → `tasks-repo.create` |
| Create a task without a due date | `dueDate: ""` → `due_date` NULL → returned as `""` |
| Create a task without a title / without story points / with a due date before the start date | `validation.js` → `400` with `errors` |
| List the tasks sorted by start date / List when there are no tasks | `GET /api/tasks` → `ORDER BY start_date, created_at` |
| Get one task / that does not exist / with an id that is not valid | `GET /api/tasks/{id}` |
| Update a task / with an empty title / that does not exist | `PUT /api/tasks/{id}` |
| Delete a task / that does not exist | `DELETE /api/tasks/{id}` |
| The API answers malformed JSON with a client error | `express.json()` error handler |
| Move a task to another status and position / to a status that is not valid | `POST /api/tasks/{id}/move` |
| The web application keeps its tasks in the database | UI create → `fetch` POST; reload → `GET /api/tasks` |
| The web application shows an error when the server cannot be reached | `fetch` rejects → "Could not reach the server" in the pop up |

## 8. Tests

- All scenarios, API and browser, run through `playwright-bdd`; API steps use Playwright's `request` fixture and are added to `tests/e2e/steps.js`.
- Existing steps change: `seed()` creates tasks with `POST /api/tasks` instead of writing `localStorage` (task ids become server-generated UUIDs); the Background step empties the `tasks` table through the API instead of `localStorage.clear()`; "the task is saved / stored" checks read `GET /api/tasks` instead of `localStorage`. The Feature files of the other specs keep their wording.
- "Another open browser tab is updated" waits for the 5-second refresh (longer assertion timeout).
- All scenarios share one database, so Playwright runs with **one worker** (`workers: 1`). Expect a slower suite than today.
- `playwright.config.js` starts `node server/index.js` on port 4173 (`E2E_PORT` overrides it) instead of `python3 -m http.server`.
- Tests need a reachable PostgreSQL (`DATABASE_URL`). Locally: `docker run -d -p 5432:5432 -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=taskmanager postgres:16`. In CI the `e2e` job gets a `postgres:16` service container.

## 9. Non-functional

- No secrets in the repo; the connection string comes from the environment.
- JSON bodies limited to 100 kB.
- No CORS headers (same origin only).
