# Technical Specification: Task Admin (static web app)

Source behaviour: `specs/start/taskadmin.feature`

## 1. Scope

A single-page web app to **create, view, update and delete** tasks, stored in PostgreSQL behind a REST API (see `specs/rest-api/spec.md`). No build step, no front-end framework.

- Stack: HTML5, CSS3, Vanilla JavaScript (ES modules not required; a single classic script is fine).
- Persistence: PostgreSQL through the REST API; the browser no longer stores tasks (`localStorage` is not used).
- Hosting: the Node/Express server (`npm start`) serves the API and the static files; opening `index.html` directly no longer works.

## 2. File structure

```
taskmanager/
├── index.html
├── css/
│   └── styles.css
└── js/
    ├── tasks.js     # task logic (create, update, list, get, delete, validation)
    └── app.js       # DOM wiring and rendering
```

Scripts are loaded in order at the end of `<body>` with `defer`: `tasks.js`, `calendar.js`, `app.js`. Each exposes a small namespace on `window` (`Tasks`) to avoid ES module/CORS issues with `file://`.

## 3. Data model

```js
Task = {
  id: string,          // crypto.randomUUID(), fallback Date.now().toString(36) + random
  title: string,       // required, trimmed, 1-100 chars
  startDate: string,   // "YYYY-MM-DD", required; defaults to today (local date) on create, can be changed on create and edit
  dueDate: string,     // "YYYY-MM-DD", optional ("" when not set), must not be before startDate
  description: string, // optional, trimmed, max 500 chars
  status: string,      // one of STATUSES
  storyPoints: number  // required, one of STORY_POINTS (tasks stored before this field existed have none)
  dependsOn: string    // id of the task this one depends on, "" when none (see specs/task-dependencies/spec.md)
  boardOrder: number   // optional, position in its Kanban column (see specs/kanban-view/spec.md)
}

STATUSES = ["To Do", "In Progress", "Done"]
STORY_POINTS = [1, 2, 3, 5, 8, 13, 21]   // Fibonacci
```

Default status for a new task: `"To Do"`.

### Persistence (API)

- Tasks live in the PostgreSQL `tasks` table; the browser reads and writes them only through `/api/tasks` (data model and endpoints: `specs/rest-api/spec.md`).
- Write failures (network, server) show the error message "Could not reach the server".

## 4. Modules

### tasks.js
- `validate(input): { valid: boolean, errors: { title?: string, startDate?: string, dueDate?: string, status?: string, storyPoints?: string, description?: string } }`
  - title: required → `"Title is required"`; max 100.
  - startDate: required, must match `YYYY-MM-DD` and be a real date.
  - dueDate: optional; if given, must match `YYYY-MM-DD` and be a real date (`"Due date must be a valid date"`) and not be before `startDate` (`"Due date must not be before the start date"`).
  - status: must be in `STATUSES`.
  - storyPoints: required → `"Story points are required"`; must be in `STORY_POINTS` (`"Story points must be one of 1, 2, 3, 5, 8, 13, 21"`). Required on create and update.
  - description: max 500.
- `create(input): Promise<Task>` (all functions below that read or write tasks go through the API and are asynchronous; see `specs/rest-api/spec.md` section 6) – validates, builds a task with new `id`, appends and saves. Throws a validation error object if invalid.
- `update(id, input): Task` – validates `input` (same rules as `create`), replaces `title`, `startDate`, `dueDate`, `description`, `status` and `storyPoints` of the task with that `id` (the `id` and creation order are kept) and saves. Throws a validation error object if invalid, or an error if the task does not exist.
- `list(): Task[]` – returns all tasks, sorted by `startDate` ascending, ties by creation order.
- `get(id): Task | undefined`
- `remove(id): boolean` – deletes and saves; returns whether a task was removed.

### app.js
- On `DOMContentLoaded`: render list, bind form and list events.
- Holds UI state only (`selectedId`, `editingId`); data always read from `Tasks`.

## 5. UI

Single page, two regions plus a details panel.

```
Header: "Task Admin"
Main:
  Toolbar: [ List | Calendar | Board ]  [ New task ]   (see the calendar-view and kanban-view specs)
  [ Task list ]   [ Task details ]

  Modal pop up (opened by "New task" or "Edit"):
    [ Task form ]
```

### Task form pop up (create / edit)
The task form lives in a modal `<dialog id="task-dialog" aria-labelledby="create-heading">` and is not part of the page layout. A "New task" button in the toolbar (below the header, shared by the list and calendar views) opens it in create mode (heading "Create task"); focus moves to the Title field. "Esc" or "Cancel" closes it without saving and resets the form.

Fields: Title (text, `maxlength=100`, required), Start date (date with the browser date picker, required; defaults to today on create, the stored value in edit mode), Due date (date, optional, defaults to today), Description (textarea, `maxlength=500`), Status (select, default "To Do"), Story points (select: empty placeholder + 1, 2, 3, 5, 8, 13, 21; required), Depends on (select, default "None"; see `specs/task-dependencies/spec.md`). Submit button "Add task" ("Save changes" in edit mode).
- Changing the start date to later than the due date sets the due date to the new start date. An empty due date stays empty. A due date picked earlier than the start date is still rejected.
- Inline error message under each invalid field; errors cleared on input.
- On success: the pop up closes, form resets, list re-renders, new task is shown as selected in details.
- On validation failure the pop up stays open; the story points warning dialog opens on top of it.

- If Story points is empty on submit, nothing is saved and a modal warning dialog (`<dialog role="alertdialog">`, text "Story points are required", "OK" button) is shown in addition to the inline error; closing it focuses the field.

### Edit task
The same pop up and form are reused in edit mode (no separate page).
- Each list row has an "Edit" button next to "Delete".
- Clicking "Edit" opens the pop up, sets `editingId`, fills the form with the task's current values, changes the submit button to "Save changes" and shows a "Cancel" button; focus moves to the Title field. The form heading changes to "Edit task".
- Submit → `Tasks.update(editingId, input)`. On validation failure nothing is saved, inline errors are shown (e.g. "Title is required") and the form stays in edit mode with the entered values.
- On success: the pop up closes, edit mode is left, form resets to create mode, list re-renders (re-sorted by `startDate`), the updated task is selected and details are refreshed.
- "Cancel" (or "Esc") closes the pop up, leaves edit mode and resets the form without saving.
- If the task being edited is deleted, the pop up is closed, edit mode is left and the form is reset.
- Server write failures show the same error message as on create.

### Task list
- One row per task: title, start date, "Due YYYY-MM-DD" (only if set), story points badge ("N pts", right side next to the status badge; only if set, `aria-label` "N story points"), status badge, "Edit" and "Delete" buttons. Clicking the row (not a button) selects it.
- Empty state text: "No tasks yet".
- Delete: clicking "Delete" opens a modal confirmation dialog (`<dialog role="alertdialog">`, text `Delete task "<title>"?`, "Delete" and "Cancel" buttons) — no `window.confirm`. On confirm, task removed; if it was selected, details panel is cleared. On cancel, nothing changes.

### Task details
Shows title, start date, due date (or "No due date"), description (or "No description"), status, story points (or "Not set"), the task it depends on (or "None") of the selected task. Empty state: "Select a task to see its details".

### Rendering rules
- Build DOM with `createElement` / `textContent`. Never use `innerHTML` with user data (prevents XSS).
- Dates displayed as stored (`YYYY-MM-DD`).
- "Today" is the browser's local date, formatted `YYYY-MM-DD`. The form (when opened in create mode and after every reset) is prefilled with today in Start date and Due date; the start date saved is the value in the field. Past and future dates are allowed.

## 6. Scenario mapping

| Feature scenario | Implementation |
|---|---|
| Open the task form in a pop up | "New task" button → `task-dialog.showModal()` in create mode, heading "Create task" |
| Cancel the new task pop up | Cancel → dialog closed, form reset, nothing saved |
| New task dates default to today | Form prefilled: Start date and Due date = today |
| Create a task with a chosen start date | Submitted start date is the field value |
| The due date follows a later start date | Change handler on the start date field |
| Create a task with an empty start date | `Tasks.validate` fails → error "Start date is required" under the field |
| Change the start date of a task | Edit form → `Tasks.update` |
| Create a task with all fields | Form submit → `Tasks.create` → saved through the API, appears in list and details |
| Create a task without story points | `Tasks.validate` fails → not saved, warning dialog "Story points are required" |
| Create a task without a due date | Due date left empty → saved with `dueDate: ""`, details show "No due date" |
| Create a task with a due date before the start date | `Tasks.validate` fails → not saved, error "Due date must not be before the start date" under due date field |
| Create a task without a title | `Tasks.validate` fails → not saved, error "Title is required" shown under title field |
| View the list of tasks | `Tasks.list` rendered in the list region on load and after each change, each row with its story points badge |
| View the details of a task | Row click → details panel populated from `Tasks.get` |
| Edit a task in a pop up | "Edit" → `task-dialog` opened with heading "Edit task" and prefilled fields |
| Update a task | Edit → form prefilled → submit → `Tasks.update` → list re-rendered, details refreshed, database updated |
| Update a task with an empty title | `Tasks.validate` fails → not saved, error "Title is required", task keeps original data |
| Cancel updating a task | Cancel → edit mode left, task unchanged |
| Confirm before deleting a task | Delete → confirmation dialog shown, task still in list |
| Delete a task | Delete + confirm in dialog → `Tasks.remove` → row disappears, database updated |
| Cancel deleting a task | Delete + cancel in dialog → task unchanged |

## 7. Non-functional

- Responsive: two columns ≥ 768px, single column below.
- Accessibility: labelled form controls, `aria-live="polite"` on error and status messages, buttons are real `<button>` elements, visible focus styles, sufficient colour contrast.
- Styling: plain CSS with custom properties for colours/spacing; system font stack; status badge colour per status.
- Browser support: current evergreen browsers (needs `fetch`, `<input type="date">`).
- No external dependencies, CDNs or network requests.

## 8. Out of scope

Search/filter, multi-user or sync, import/export, automated tests.
