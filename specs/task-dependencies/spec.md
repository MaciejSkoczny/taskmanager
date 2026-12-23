# Technical Specification: Task dependencies

Source behaviour: `specs/task-dependencies/task-dependencies.feature`
Builds on `specs/start/spec.md`, `specs/kanban-view/spec.md` and `specs/rest-api/spec.md`.

## 1. Scope

A task may depend on **one** other task, chosen in a "Depends on" drop down below "Story points" in the create/edit pop up. The dependent task is planned after the other one and cannot be started until it is done.

Out of scope: several dependencies per task, lag or lead days, working-day calendars (every day counts), dependency lines in the calendar or board, restoring earlier dates when a dependency is removed.

## 2. Rules

For task B depending on task A:

1. **End of A** is its due date, or its start date if it has none.
2. **Earliest start of B** is the day after the end of A.
3. If B starts earlier, its start date moves to the earliest start and its due date (if set) moves by the same number of days, so B keeps its length. B is never moved earlier.
4. The same applies down the chain: saving a task moves its dependents, their dependents, and so on, in one transaction. Dependents already `Done` are moved too (the rule is about dates, not status).
5. **Status:** B cannot change to `In Progress` or `Done` while A is not `Done` (error `Cannot start before <title of A> is done`). Checked when B's status or dependency changes, and on create. Reopening A does not change B; reordering B within its column stays possible.
6. A task cannot depend on itself or on a task that depends on it, directly or indirectly (`Dependency would create a cycle`).
7. Deleting A clears B's dependency; B's dates and status stay.

## 3. Data model

`Task.dependsOn: string` – id of the other task, `""` when none. Optional in request bodies (missing = `""`; `PUT` replaces it like every other field).

```sql
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS
  depends_on uuid REFERENCES tasks(id) ON DELETE SET NULL;
```

Run at startup after `CREATE TABLE IF NOT EXISTS`, so existing databases are upgraded.

## 4. API

No new endpoints.

- `POST /api/tasks`, `PUT /api/tasks/{id}`: accept `dependsOn`; apply rules 3 and 4 (the response holds the adjusted dates); answer `400` with `errors.dependsOn` (`Dependency task not found`, `Dependency would create a cycle`) or `errors.status` (rule 5).
- `POST /api/tasks/{id}/move`: answers `400` with `errors.status` when rule 5 forbids the new status.
- Writes that read or change dependencies run in a transaction that serialises them (advisory lock), so two clients cannot create a cycle or skip a date shift.
- `server/openapi.yaml`, `docs/api.md` and `docs/api.html` document the field and errors.

## 5. Modules

| File | Change |
|---|---|
| `server/db.js` | new column, `dependsOn` in the row mapping |
| `server/validation.js` | `dependsOn` in `clean()` |
| `server/tasks-repo.js` | existence, cycle and status checks; date shifting down the chain |
| `server/routes.js` | pass rule errors as `400` |
| `js/tasks.js` | `dependsOn` in the request body; `earliestStart(id)` and `candidates(id)` (tasks that may be chosen) |
| `js/app.js` | drop down, date adjustment in the form, details row, board error message |
| `index.html`, `css/styles.css` | new field and hint |
| `server/app.js` | `sendFile` with a `root`: without it every page was `404` when the app ran from a git worktree under `.claude/` |

## 6. UI

- **Depends on** select below "Story points": "None" (default), then the titles of the tasks that may be chosen, sorted by start date. Filled when the pop up opens; a background refresh does not change it while the pop up is open.
- With a dependency chosen, a hint below the field reads `Earliest start <date>, after <title>` (`aria-live="polite"`), and the start date input gets that date as `min`.
- Choosing a dependency applies rule 3 to the two date fields at once. A start date typed or picked too early is moved when the field is left (not while typing). An empty due date stays empty.
- Calendar drag and keyboard (see `specs/calendar-view/spec.md`): moving a dependent task too early lands on the earliest start, keeping its length; its start edge stops at the earliest start (`Tasks.reschedule`). Moving a task later pushes its dependents.
- Details panel: row "Depends on" with the title of the other task, or "None".
- A board move refused by rule 5 leaves the card where it was and shows the message in `#app-error` and the board announcement.

## 7. Scenario mapping

| Feature scenario | Implementation |
|---|---|
| The dependency drop down is below the story points | field in `index.html`, filled from `Tasks.candidates` |
| A task cannot depend on itself or on a task that depends on it | `Tasks.candidates(editingId)` |
| Choosing a dependency moves the dates forward | select `change` handler, rule 3 |
| A start date that is already late enough is kept | rule 3 |
| A start date set too early is moved to the earliest start | start date `blur` handler |
| A dependency without a due date ends on its start date | rule 1 |
| Save a task with a dependency | `POST /api/tasks`; details row |
| Delaying a task moves the tasks that depend on it | rule 4 in `tasks-repo.update` |
| Finishing a task earlier does not pull dependent tasks back | rule 3 |
| A task cannot be started before its dependency is done | rule 5, inline status error |
| A blocked card cannot be moved out of Pending | rule 5 in `tasks-repo.move` |
| A task can be started once its dependency is done | rule 5 |
| Dragging a dependent task too early in the calendar stops at the earliest start | rule 3 on `PUT` |
| The start edge of a dependent task cannot be dragged before the earliest start | clamp in `Tasks.reschedule` |
| Deleting a dependency frees the dependent task | `ON DELETE SET NULL` |
| The API moves a task that starts too early | rule 3 in `tasks-repo.create` |
| The API rejects a circular dependency / a dependency that does not exist | `tasks-repo` checks |

## 8. Non-functional

- Labelled select, hint and errors announced with `aria-live`; titles rendered with `textContent`.
- SQL with parameters only. No new dependencies.
