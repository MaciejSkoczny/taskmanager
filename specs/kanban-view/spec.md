# Technical Specification: Kanban board view

Source behaviour: `specs/kanban-view/kanban-view.feature`
Builds on `specs/start/spec.md`, `specs/calendar-view/spec.md` and `specs/figma-design/spec.md`.

## 1. Scope

A third view of the existing tasks: three columns grouped by status. Read-only, like the calendar: tasks are edited and deleted from the list view; "New task" stays available in the toolbar.

- Stack: unchanged (vanilla HTML/CSS/JS, `localStorage`, no dependencies).
- Out of scope: drag and drop, move/edit/delete buttons on cards, manual ordering, column limits, filtering.

## 2. File structure

```
index.html       # "Board" view button and board panel (changed)
js/app.js        # view switching and board rendering (changed)
css/styles.css   # board columns and cards (changed)
```

No new script.

## 3. Data model

No change. Statuses stay `To Do`, `In Progress`, `Done`; "Pending" and "Completed" are column headings only.

| Column heading | Task status |
|---|---|
| Pending | `To Do` |
| In Progress | `In Progress` |
| Completed | `Done` |

## 4. Modules

### app.js
- `currentView` gains `"board"`.
- `renderBoard()` groups `Tasks.list()` by status, so cards keep the start date order. Rendering uses `createElement` / `textContent` only.
- A task saved, updated or deleted re-renders the board if it is the active view.

## 5. UI

```
Toolbar: [ List | Calendar | Board ]   [ New task ]
Main (board view): [ Pending | In Progress | Completed ]  [ Task details ]
```

- "Board" is a real button with `aria-pressed`, after "Calendar". The board view uses the wide layout.
- Panel heading "Board". Each column is a `<section data-status="...">` labelled by its heading, with a task count and a list of cards. An empty column shows "No tasks".
- A card is a `<button>` showing the title, "Due YYYY-MM-DD" (if set) and "N pts" (if set). Clicking it selects the task and shows it in the details panel; the selected card is highlighted.
- Column headings use the status badge colours. The status is always given by the heading text, not colour alone.
- Columns are side by side at >= 768px and stacked below that.
- Styling uses the existing CSS custom properties and `statusClass()`.

## 6. Scenario mapping

| Feature scenario | Implementation |
|---|---|
| Switch to the board view | "Board" button → `currentView = "board"`, three columns rendered |
| Tasks appear in the column of their status | `renderBoard` groups by status |
| Cards in a column are sorted by start date | Order of `Tasks.list()` |
| Each column shows how many tasks it has | Count next to the column heading |
| An empty column says it has no tasks | "No tasks" text |
| A card shows the due date and story points | Card content |
| Select a task on the board | Card click → `select(id)` |
| A new task created on the board appears in its column | `render()` after save |
| Changing the status moves the task to another column | Board rebuilt from stored status |
| Switch back to the list view | "List" button → board panel hidden |

## 7. Non-functional

- Accessibility: keyboard-operable cards, `aria-pressed` on the switcher, visible focus, WCAG AA contrast.
- No external dependencies, CDNs or network requests.
