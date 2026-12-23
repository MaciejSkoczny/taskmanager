# Technical Specification: Gantt chart view

Source behaviour: `specs/gantt-view/gantt-view.feature`
Builds on `specs/start/spec.md`, `specs/task-dependencies/spec.md` and `specs/figma-design/spec.md`.

## 1. Scope

A fourth view, "Gantt", showing every task as a bar on a day timeline, with arrows for dependencies. Dates, dependencies and all other task fields can be changed from this view, and every change is saved to PostgreSQL at once.

- Changes: move a bar, drag its start or end, link two bars, remove a link, edit the task in the pop up. Deleting a task stays in the list view.
- Saved through the existing `PUT /api/tasks/{id}` (`start_date`, `due_date`, `depends_on` and the other columns). No schema change, new endpoint or npm dependency.
- A task still depends on at most one other task.
- Out of scope: undo, touch-specific dragging, zoom (week/month scale), critical path, milestones, progress percentage, filtering, export, printing.

## 2. File structure

```
js/gantt.js      # pure layout logic (new, namespace window.Gantt)
js/app.js        # view switching and chart rendering (changed)
css/styles.css   # chart, bars, arrows (changed)
index.html       # "Gantt" button and panel (changed)
```

Also changed: `js/tasks.js`. Script order: `tasks.js`, `calendar.js`, `gantt.js`, `app.js` (all `defer`).

## 3. Data model

No change to the table or the task JSON. The chart reads `Tasks.list()`. A bar covers `startDate` through `dueDate` inclusive, or only `startDate` when there is no due date.

## 4. Modules

### gantt.js
- `rows(tasks): { task, depth }[]` – tree order. Tasks without a (known) dependency are roots; each task is followed by its dependents, depth first. Roots and siblings keep the order of the input list (start date ascending). `depth` is 0 for a root. Every task appears exactly once, even if stored data held a cycle.
- `range(tasks, today): { from, to }` – whole weeks from the earliest start date (or today) to the latest end date (or today), Monday to Sunday, plus one spare week on each side as room to drag into.
- Date arithmetic reuses `Calendar.addDays` and `Calendar.daysBetween`.

### tasks.js
- `setDependency(id, dependsOn)`: refreshes the cache first, then calls `update` with all other fields unchanged (`""` removes the link). Resolves with `false` when nothing changes or the task is gone.
- Date changes reuse `reschedule(id, mode, days)` from the calendar, including the earliest-start limit.

### Server
No change. `tasks-repo.update` already rejects cycles and unfinished dependencies, shifts the task and everything further down the chain, and does it in one locked transaction.

### app.js
- `currentView` gains `"gantt"`; `render()` calls `renderGantt()`.
- The existing 5 s refresh redraws the chart, but not while something is being dragged. A redraw keeps the horizontal scroll position and the focused bar.
- Saves run one after the other (as in the calendar), so quick key presses add up.
- When the view is opened, the timeline is scrolled so that today is visible.

## 5. UI

```
Toolbar: [ List | Calendar | Board | Gantt ]   [ New task ]
Main:    [ Gantt chart (2fr) ] [ Task details (1fr) ]
```

- **Panel** headed "Gantt". With no tasks it shows "No tasks yet" and no chart.
- **Task column** (left, stays in place while the timeline scrolls): titles in row order, indented by dependency depth, truncated with an ellipsis (full title in `title`).
- **Timeline** (scrolls horizontally, fixed day width): header with month labels and day numbers, weekends lightly shaded, a vertical line marking today (`.gantt-today`, `data-date`). The scroll area is focusable and labelled, so it can be scrolled with the keyboard. It has `data-from` and `data-to`.
- **Bar:** a `<button class="gantt-bar <status class>">` with `data-id`, `data-start`, `data-end`. Status colours as for badges and calendar chips, with the status legend under the chart. `aria-label`: `<title>, <status>, <start> to <end>[, depends on <other title>]`, so neither status nor dependency relies on colour or on the arrows. The selected task's bar and row are highlighted.
- **Arrows:** one SVG layer over the timeline, an elbow line with an arrowhead from the end of the other task's bar to the start of the dependent bar (`data-from`, `data-to` are task ids). Built with `createElementNS`. Each arrow has a wider invisible hit line for clicking; the layer is `aria-hidden` (keyboard users use the pop up), and only the lines take pointer events.

### Changing things

| Action | Mouse | Keyboard (focused bar) |
|---|---|---|
| Move a task | drag the bar | Shift + Left / Right (one day) |
| Change the due date | drag the right edge | Alt + Shift + Left / Right |
| Change the start date | drag the left edge | in the pop up |
| Add or replace a dependency | drag the link dot after a bar onto another task's bar or row | Enter, then "Edit" in the details, then "Depends on" |
| Remove a dependency | click the arrow, then confirm | "Depends on" = None in the pop up |
| Edit any field | double click the bar, or "Edit" in the details panel | "Edit" in the details panel |

- Dragging snaps to whole days. Dropping outside the chart, or pressing Esc, changes nothing.
- Linking A's dot onto B makes **B depend on A**. It replaces B's current dependency.
- A refused change (cycle, unfinished dependency) or a failed save shows the message in `#app-error`, and the chart stays as it was.
- "Remove the dependency of B on A?" is a modal `<dialog>` with "Remove" and "Cancel".
- The "Edit" button appears in the details panel in the Gantt view. It opens the existing task pop up.
- A hint above the chart names the mouse and key actions; a `role="status"` region announces saved changes.

- Colours come from the CSS custom properties; rendering uses `createElement` / `textContent`, never `innerHTML`.
- The timeline length follows the data: tasks far apart in time give a long, scrollable chart.

## 6. Scenario mapping

| Feature scenario | Implementation |
|---|---|
| Switch to the Gantt view | "Gantt" button → `currentView = "gantt"` → `renderGantt()` |
| An empty chart says there are no tasks | empty state in the panel |
| A bar spans the days from start to due date | bar offset and width from `Calendar.daysBetween` |
| A task without a due date covers only its start date | end = `dueDate \|\| startDate` |
| The timeline covers whole weeks around all tasks and today | `Gantt.range`; `.gantt-today` line |
| Tasks that depend on others are listed below them | `Gantt.rows` |
| Dependencies are drawn as arrows | SVG layer; bar `aria-label` |
| Bars are colour-coded by status | `statusClass()` |
| Select a task in the chart | bar click → `select(id)` |
| The chart follows a change to a dependency | 5 s refresh → `renderGantt()` |
| Drag a bar to move a task / Drag the end / Drag the start | `Tasks.reschedule(id, 'move' \| 'end' \| 'start', days)` |
| Move and resize a bar with the keyboard | bar `keydown` |
| Moving a task in the chart pushes the tasks that depend on it | `shiftDependents` on the server |
| A dependent task cannot be dragged before its earliest start | `afterDependency` on the server |
| Link two tasks / A new link moves a task that starts too early | link dot drop → `Tasks.setDependency` |
| A link that would create a cycle is refused / A started task cannot be linked | server `400`, shown in `#app-error` |
| Remove / Cancel removing a dependency | arrow click → dialog → `Tasks.setDependency(id, '')` |
| Edit a task from the chart / Change a dependency in the task pop up | existing task pop up |
| A change that cannot be saved is reported | rejected promise → `#app-error` |
| Switch back to the list view | "List" button → `setView('list')` |

## 7. Non-functional

- Accessibility: real buttons, `aria-pressed` on the switcher, visible focus, WCAG AA contrast.
- Responsive: below 768px the details panel goes under the chart and the task column is narrower; only the timeline scrolls sideways, not the page.
- Tests: the new feature file is picked up by the existing `specs/*/*.feature` glob.
