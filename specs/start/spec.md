# Technical Specification: Task Admin (static web app)

Source behaviour: `specs/start/taskadmin.feature`

## 1. Scope

A single-page static web app to **create, view and delete** tasks. No update/edit. No backend, no build step, no frameworks, no automated tests.

- Stack: HTML5, CSS3, Vanilla JavaScript (ES modules not required; a single classic script is fine).
- Persistence: browser `localStorage`.
- Hosting: any static file server, or opening `index.html` directly.

## 2. File structure

```
taskmanager/
├── index.html
├── css/
│   └── styles.css
└── js/
    ├── storage.js   # localStorage access
    ├── tasks.js     # task logic (create, list, get, delete, validation)
    └── app.js       # DOM wiring and rendering
```

Scripts are loaded in order at the end of `<body>` with `defer`: `storage.js`, `tasks.js`, `app.js`. Each exposes a small namespace on `window` (`Storage_`, `Tasks`) to avoid ES module/CORS issues with `file://`.

## 3. Data model

```js
Task = {
  id: string,          // crypto.randomUUID(), fallback Date.now().toString(36) + random
  title: string,       // required, trimmed, 1-100 chars
  startDate: string,   // "YYYY-MM-DD" (value of <input type="date">), required
  description: string, // optional, trimmed, max 500 chars
  status: string       // one of STATUSES
}

STATUSES = ["To Do", "In Progress", "Done"]
```

Default status for a new task: `"To Do"`.

### localStorage

- Key: `taskadmin.tasks`
- Value: JSON array of `Task`, in creation order.
- Missing key, invalid JSON or non-array value is treated as an empty list (and not overwritten until the next write).
- All reads/writes go through `storage.js`; writes wrap `setItem` in try/catch and surface an error message if storage is unavailable or full.

## 4. Modules

### storage.js
- `load(): Task[]`
- `save(tasks: Task[]): void` (throws on failure)

### tasks.js
- `validate(input): { valid: boolean, errors: { title?: string, startDate?: string, status?: string, description?: string } }`
  - title: required → `"Title is required"`; max 100.
  - startDate: required, must match `YYYY-MM-DD` and be a real date.
  - status: must be in `STATUSES`.
  - description: max 500.
- `create(input): Task` – validates, builds a task with new `id`, appends and saves. Throws a validation error object if invalid.
- `list(): Task[]` – returns all tasks, sorted by `startDate` ascending, ties by creation order.
- `get(id): Task | undefined`
- `remove(id): boolean` – deletes and saves; returns whether a task was removed.

### app.js
- On `DOMContentLoaded`: render list, bind form and list events.
- Holds UI state only (`selectedId`); data always read from `Tasks`.

## 5. UI

Single page, two regions plus a details panel.

```
Header: "Task Admin"
Main:
  [ Create task form ]   [ Task list ]
                         [ Task details ]
```

### Create task form
Fields: Title (text, `maxlength=100`, required), Start date (date, required), Description (textarea, `maxlength=500`), Status (select, default "To Do"). Submit button "Add task".
- Inline error message under each invalid field; errors cleared on input.
- On success: form resets, list re-renders, new task is shown as selected in details.

### Task list
- One row per task: title, start date, status badge, "Delete" button. Clicking the row (not the button) selects it.
- Empty state text: "No tasks yet".
- Delete: inline confirmation (button turns into "Confirm / Cancel") — no `window.confirm`. On confirm, task removed; if it was selected, details panel is cleared.

### Task details
Shows title, start date, description (or "No description"), status of the selected task. Empty state: "Select a task to see its details".

### Rendering rules
- Build DOM with `createElement` / `textContent`. Never use `innerHTML` with user data (prevents XSS).
- Dates displayed as stored (`YYYY-MM-DD`).

## 6. Scenario mapping

| Feature scenario | Implementation |
|---|---|
| Create a task with all fields | Form submit → `Tasks.create` → saved in localStorage, appears in list and details |
| Create a task without a title | `Tasks.validate` fails → not saved, error "Title is required" shown under title field |
| View the list of tasks | `Tasks.list` rendered in the list region on load and after each change |
| View the details of a task | Row click → details panel populated from `Tasks.get` |
| Delete a task | Delete + confirm → `Tasks.remove` → row disappears, storage updated |

## 7. Non-functional

- Responsive: two columns ≥ 768px, single column below.
- Accessibility: labelled form controls, `aria-live="polite"` on error and status messages, buttons are real `<button>` elements, visible focus styles, sufficient colour contrast.
- Styling: plain CSS with custom properties for colours/spacing; system font stack; status badge colour per status.
- Browser support: current evergreen browsers (needs `localStorage`, `<input type="date">`).
- No external dependencies, CDNs or network requests.

## 8. Out of scope

Editing tasks, status changes after creation, search/filter, multi-user or sync, import/export, automated tests.
