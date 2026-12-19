# Technical Specification: Calendar view

Source behaviour: `specs/calendar-view/calendar-view.feature`
Builds on the app described in `specs/start/spec.md` (same stack, storage and rules).

## 1. Scope

A second, month-based view of the existing tasks. Read-only: tasks are still created, edited and deleted from the list view and the task pop up. No new data and no new storage.

- Stack: unchanged (vanilla HTML/CSS/JS, `localStorage`, no dependencies).
- Out of scope: week/day views, drag and drop, creating tasks by clicking a day, external calendars, a "+N more" overflow.

## 2. File structure

```
js/calendar.js   # pure date logic (new, namespace window.Calendar)
js/app.js        # view switching and calendar rendering (changed)
css/styles.css   # calendar grid and status colours (changed)
index.html       # view switcher and calendar panel (changed)
```

Script order: `storage.js`, `tasks.js`, `calendar.js`, `app.js` (all `defer`). Playwright's feature glob changes from `specs/start/*.feature` to `specs/*/*.feature`.

## 3. Data model

No change. The calendar reads `Tasks.list()`.

A task occupies every day from `startDate` through `dueDate` inclusive. A task without a `dueDate` occupies only `startDate`. (`dueDate >= startDate` is already guaranteed by validation; if stored data violates it, only `startDate` is used.)

## 4. Modules

### calendar.js
- `monthGrid(year, month): string[][]` – weeks (Monday first) of `YYYY-MM-DD` strings for the days of that month; days of the adjacent months are `null` placeholders so the grid is always whole weeks.
- `tasksOn(tasks, isoDate): Task[]` – tasks whose `[startDate, dueDate || startDate]` range contains the date; order kept from the input list.
- `addMonths(year, month, delta): { year, month }`.
- `monthLabel(year, month): string` – English label, e.g. `"December 2026"`.
- Date arithmetic uses UTC so daylight saving never skips or repeats a day. All values are plain `YYYY-MM-DD` strings; string comparison is valid.

### app.js
- UI state added: `currentView` (`"list"` or `"calendar"`, default `"list"`), `calYear`, `calMonth` (default: the current local month).
- `render()` renders the active view and always the details panel. Rendering stays `createElement` / `textContent`, never `innerHTML` with user data.
- A task saved, updated or deleted re-renders the calendar if it is the active view.

## 5. UI

```
Header: "Task Admin"
Toolbar: [ List | Calendar | Board ]   [ New task ]   (Board: specs/kanban-view/spec.md)
Main (list view):      [ Task list ]      [ Task details ]
Main (calendar view):  [ Calendar month ] [ Task details ]
```

### View switcher
Two real buttons, "List" and "Calendar", in a toolbar below the header, with `aria-pressed` marking the active one. The "New task" button moves from the Tasks panel to this toolbar so it is available in both views. The list view is unchanged otherwise.

### Calendar panel
- Heading shows the month label (`aria-live="polite"`), with "Previous month", "Next month" and "Today" buttons. "Today" returns to the current local month.
- A 7-column grid, Monday first, with weekday headers (Mon to Sun). Each day cell has `data-date="YYYY-MM-DD"` and shows the day number. Today's cell is marked (`.today`, `aria-current="date"`).
- Placeholder cells (days of other months) are empty and not interactive.
- Each task occupying a day is shown inside that cell as a `<button class="chip ...">` with the task title. Cells grow with their content, all tasks are shown.
- The chip has `aria-label` "<title>, <status>" and `title` with the same text, so status is not conveyed by colour alone. A legend under the grid names the three colours.
- Clicking a chip selects the task and shows it in the details panel (same panel as the list view). The selected task's chips are highlighted on all its days.
- Starts on the current month; the chosen month is kept when switching to the list and back during the session.

### Status colours
Same palette as the status badges in the list:

| Status | Chip class | Colours |
|---|---|---|
| To Do | `chip todo` | background `#e4e7eb`, text `#1f2933` |
| In Progress | `chip in-progress` | background `#fef3c7`, text `#78350f` |
| Done | `chip done` | background `#d1fae5`, text `#065f46` |

## 6. Scenario mapping

| Feature scenario | Implementation |
|---|---|
| Switch to the calendar view | "Calendar" button → `currentView = "calendar"`, grid for the current month, today cell has `.today` |
| Go to the next month | "Next month" → `Calendar.addMonths(..., +1)`, label and grid re-render |
| Go to the previous month | "Previous month" → `Calendar.addMonths(..., -1)` |
| Return to the current month | "Today" → state reset to the current local month |
| A task with a due date appears on every day from start to due date | `Calendar.tasksOn` per day cell, inclusive range |
| A task without a due date appears only on its start date | `tasksOn` uses `startDate` when `dueDate` is empty |
| A task spanning two months appears in both months | Each month's grid evaluates the range independently |
| Tasks are not shown in months they do not fall in | Only days of the displayed month are rendered |
| Tasks are colour-coded by status | Chip class from status (`todo`, `in-progress`, `done`) |
| Select a task in the calendar | Chip click → `select(id)` → details panel populated |
| Switch back to the list view | "List" button → `currentView = "list"`, list panel shown, calendar hidden |

## 7. Non-functional

- Responsive: the calendar grid stays 7 columns on small screens; chips truncate with an ellipsis and the full title is in `title` / `aria-label`.
- Accessibility: real buttons, `aria-pressed` on the switcher, `aria-current="date"` on today, visible focus, colour never the only status cue.
- No external dependencies, CDNs or network requests.
