# Technical Specification: Kanban board view

Source behaviour: `specs/kanban-view/kanban-view.feature`
Builds on `specs/start/spec.md`, `specs/calendar-view/spec.md` and `specs/figma-design/spec.md`.

## 1. Scope

A third view of the existing tasks: three columns grouped by status. Cards can be dragged to reorder them within a column or to move them to another column, which changes the task's status. Editing other fields and deleting stay in the list view; "New task" stays available in the toolbar.

- Stack: unchanged (vanilla HTML/CSS/JS front end, tasks via the REST API; see `specs/rest-api/spec.md`).
- Drag and drop uses the native HTML5 API (mouse/trackpad). Touch dragging depends on the browser and is not guaranteed; on touch devices the status can still be changed by editing the task.
- Out of scope: move/edit/delete buttons on cards, reordering in the list or calendar, column limits, filtering.

## 2. File structure

```
index.html       # "Board" view button, board panel, move announcements (changed)
js/tasks.js      # move a task to a column and position (changed)
js/app.js        # view switching, board rendering, drag and drop, keyboard moves, sync (changed)
css/styles.css   # board columns and cards (changed)
```

No new script.

## 3. Data model

Tasks gain an optional `boardOrder` (number): the position within the board column. Statuses stay `To Do`, `In Progress`, `Done`; "Pending" and "Completed" are column headings only.

| Column heading | Task status |
|---|---|
| Pending | `To Do` |
| In Progress | `In Progress` |
| Completed | `Done` |

Column order:
1. Cards with a `boardOrder`, ascending.
2. Then cards without one (new, or never dragged), by start date.

So a column that was never dragged looks as before. A drop renumbers `boardOrder` for every card in the target column. Changing the status in the edit form removes `boardOrder`, so the task goes to the bottom of a hand-ordered column. Stored tasks need no migration. The list and calendar keep their start date order.

## 4. Modules

### tasks.js
- `column(status)`: the tasks of one status in column order.
- `move(id, status, index)`: sets the status, inserts the task at `index` in that column, renumbers the column and saves once. It does not run form validation, so older tasks without story points can still be moved. An unknown id or status changes nothing.
- `update()` removes `boardOrder` when the status changes.

### app.js
- `currentView` gains `"board"`.
- `renderBoard()` renders `Tasks.column(status)` for each column. Rendering uses `createElement` / `textContent` only.
- Cards are `draggable`. Dropping on the upper half of a card inserts above it, on the lower half below it, and on other parts of a column at the bottom. Drops outside the columns, and drags that did not start on a card, are ignored.
- After a move the whole active view and the details panel are re-rendered. If saving fails, an error is shown and the card stays where it was.
- The periodic refresh (every 5 s, and when the tab becomes visible) re-renders, so other open browser tabs stay up to date. An open task form is not touched.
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
- While dragging, the dragged card is faded and an insertion line or highlighted column shows where it will land.
- Keyboard: on a focused card, Shift+Up/Down reorders it and Shift+Left/Right moves it to the bottom of the neighbouring column. Focus stays on the card, and the result is announced in an `aria-live` region. A hint under the "Board" heading names these keys.
- Columns are side by side at >= 768px and stacked below that.
- Styling uses the existing CSS custom properties and `statusClass()`.

## 6. Scenario mapping

| Feature scenario | Implementation |
|---|---|
| Switch to the board view | "Board" button → `currentView = "board"`, three columns rendered |
| Tasks appear in the column of their status | `renderBoard` groups by status |
| Cards in a column are sorted by start date | Cards without `boardOrder` |
| Each column shows how many tasks it has | Count next to the column heading |
| An empty column says it has no tasks | "No tasks" text |
| A card shows the due date and story points | Card content |
| Select a task on the board | Card click → `select(id)` |
| A new task created on the board appears in its column | `render()` after save |
| Changing the status moves the task to another column | Board rebuilt from stored status |
| Switch back to the list view | "List" button → board panel hidden |
| Reorder cards inside a column by drag and drop | `Tasks.move` with the same status |
| The order is kept after reloading the page | `boardOrder` in the database, set by `POST /api/tasks/{id}/move` |
| Drag a card to a position in another column | `Tasks.move` with a new status and index |
| Drag a card into an empty column | Column is the drop target |
| A card dropped on the empty part of a column goes to the bottom | Index = column length |
| Dropping a card outside the columns changes nothing | No drop target |
| The new status is shown in the list and calendar views | Views render from stored status |
| The details panel shows the new status of the selected task | `render()` after move |
| Another open browser tab is updated | periodic refresh of the task list |
| Move and reorder a card with the keyboard | Shift+arrow handler on cards |
| A new task goes to the bottom of a column that was reordered | Unordered cards come last |

## 7. Non-functional

- Accessibility: keyboard-operable cards, `aria-pressed` on the switcher, visible focus, WCAG AA contrast.
- No external dependencies, CDNs or network requests.
