(function () {
  'use strict';

  var selectedId = null;
  var deletingId = null;
  var editingId = null;
  var currentView = 'list';
  var calYear, calMonth;

  var BOARD_COLUMNS = [
    { status: 'To Do', heading: 'Pending' },
    { status: 'In Progress', heading: 'In Progress' },
    { status: 'Done', heading: 'Completed' }
  ];

  var DRAG_TYPE = 'application/x-task-id';
  var REFRESH_MS = 5000;
  var CAL_DRAG_TYPE = 'application/x-calendar-task';
  var MONTH_TURN_MS = 600;

  // The calendar drag in progress: { id, mode, from }. Kept here because turning the month redraws the chips.
  var calDrag = null;
  // Changes made by dragging or keys are saved one after the other, so quick key presses add up.
  var saving = Promise.resolve();

  var DAY_W = 32;
  var ROW_H = 36;
  var GANTT_DRAG = 'application/x-gantt-task';
  var SVG_NS = 'http://www.w3.org/2000/svg';
  // The Gantt drag in progress: { id, mode: 'move' | 'start' | 'end' | 'link', x, node }.
  var ganttDrag = null;
  var ganttStale = false;
  var ganttShowToday = false;
  var unlinkingId = null;

  var submitBtn, cancelBtn, formHeading, taskDialog;
  var form, listEl, emptyEl, detailsEl, statusSelect, formError;
  var FIELDS = ['title', 'startDate', 'dueDate', 'description', 'status', 'storyPoints', 'dependsOn'];

  function today() {
    var d = new Date();
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function statusClass(status) {
    return status === 'To Do' ? 'todo' : status.toLowerCase().replace(/\s+/g, '-');
  }

  function badge(status) {
    return el('span', 'badge ' + statusClass(status), status);
  }

  function renderList() {
    var tasks = window.Tasks.list();
    listEl.textContent = '';
    emptyEl.hidden = tasks.length > 0;

    tasks.forEach(function (task) {
      var li = el('li', 'task-row' + (task.id === selectedId ? ' selected' : ''));
      li.addEventListener('click', function () { select(task.id); });

      var main = el('div', 'task-main');
      var titleBtn = el('button', 'btn small', task.title);
      titleBtn.type = 'button';
      titleBtn.className = 'task-title linkish';
      titleBtn.style.cssText = 'background:none;border:0;padding:0;font:inherit;font-weight:600;text-align:left;cursor:pointer;color:inherit;';
      titleBtn.addEventListener('click', function (e) { e.stopPropagation(); select(task.id); });
      main.appendChild(titleBtn);
      main.appendChild(el('div', 'task-date', task.startDate));
      if (task.dueDate) main.appendChild(el('div', 'task-date', 'Due ' + task.dueDate));
      li.appendChild(main);
      if (task.storyPoints != null) {
        var pts = el('span', 'badge points', task.storyPoints + ' pts');
        pts.setAttribute('aria-label', task.storyPoints + ' story points');
        li.appendChild(pts);
      }
      li.appendChild(badge(task.status));

      var actions = el('div', 'task-actions');
      actions.addEventListener('click', function (e) { e.stopPropagation(); });
      var edit = el('button', 'btn small', 'Edit');
      edit.type = 'button';
      edit.setAttribute('aria-label', 'Edit ' + task.title);
      edit.addEventListener('click', function () { startEdit(task.id); });
      actions.appendChild(edit);
      var del = el('button', 'btn small', 'Delete');
      del.type = 'button';
      del.setAttribute('aria-label', 'Delete ' + task.title);
      del.addEventListener('click', function () { askDelete(task); });
      actions.appendChild(del);
      li.appendChild(actions);
      listEl.appendChild(li);
    });
  }

  function renderDetails() {
    detailsEl.textContent = '';
    var task = selectedId ? window.Tasks.get(selectedId) : null;
    if (!task) {
      selectedId = null;
      detailsEl.appendChild(el('p', 'muted', 'Select a task to see its details'));
      return;
    }
    var dl = el('dl', 'details');
    function row(label, valueNode) {
      dl.appendChild(el('dt', null, label));
      var dd = el('dd');
      dd.appendChild(valueNode);
      dl.appendChild(dd);
    }
    row('Title', document.createTextNode(task.title));
    row('Start date', document.createTextNode(task.startDate));
    row('Due date', document.createTextNode(task.dueDate || 'No due date'));
    row('Description', document.createTextNode(task.description || 'No description'));
    row('Status', badge(task.status));
    row('Story points', document.createTextNode(task.storyPoints == null ? 'Not set' : String(task.storyPoints)));
    var dependency = window.Tasks.get(task.dependsOn);
    row('Depends on', document.createTextNode(dependency ? dependency.title : 'None'));
    detailsEl.appendChild(dl);
    if (currentView === 'gantt') {
      var edit = el('button', 'btn small details-edit', 'Edit');
      edit.type = 'button';
      edit.addEventListener('click', function () { startEdit(task.id); });
      detailsEl.appendChild(edit);
    }
  }

  function clearDayMarks() {
    document.querySelectorAll('#calendar-grid .drop-day').forEach(function (node) {
      node.classList.remove('drop-day');
    });
  }

  function isCalendarDrag(e) {
    return calDrag !== null && e.dataTransfer.types.indexOf(CAL_DRAG_TYPE) !== -1;
  }

  function startCalendarDrag(node, id, mode, date) {
    node.draggable = true;
    node.addEventListener('dragstart', function (e) {
      e.dataTransfer.setData(CAL_DRAG_TYPE, id);
      e.dataTransfer.effectAllowed = 'move';
      calDrag = { id: id, mode: mode, from: date };
    });
    node.addEventListener('dragend', function () {
      calDrag = null;
      clearDayMarks();
    });
  }

  // The task's chip on one day, with a handle on its first (start date) and last (due date) day.
  function calendarChip(task, date) {
    var wrap = el('div', 'chip-wrap');
    var chip = el('button', 'chip ' + statusClass(task.status) + (task.id === selectedId ? ' selected' : ''), task.title);
    chip.type = 'button';
    chip.setAttribute('data-id', task.id);
    var label = task.title + ', ' + task.status;
    chip.setAttribute('aria-label', label);
    chip.setAttribute('aria-describedby', 'calendar-hint');
    chip.title = label;
    chip.addEventListener('click', function () { select(task.id); });
    chip.addEventListener('keydown', function (e) { onChipKey(e, task, date); });
    startCalendarDrag(chip, task.id, 'move', date);
    wrap.appendChild(chip);

    function handle(mode, hint) {
      var node = el('span', 'cal-handle ' + mode);
      node.setAttribute('aria-hidden', 'true');
      node.title = hint;
      node.addEventListener('click', function () { select(task.id); });
      startCalendarDrag(node, task.id, mode, date);
      wrap.appendChild(node);
      wrap.classList.add('has-' + mode);
    }
    var end = task.dueDate && task.dueDate >= task.startDate ? task.dueDate : task.startDate;
    if (date === task.startDate) handle('start', 'Drag to change the start date');
    if (date === end) handle('end', 'Drag to change the due date');
    return wrap;
  }

  // Runs a change after the ones before it, then redraws. Resolves with the saved task, or false.
  function save(id, change) {
    saving = saving.then(function () {
      return change().then(function (task) {
        showAppError('');
        if (task) selectedId = id;
        render();
        if (task) {
          document.getElementById(currentView === 'gantt' ? 'gantt-status' : 'calendar-status').textContent =
            task.title + ': start ' + task.startDate + (task.dueDate ? ', due ' + task.dueDate : ', no due date');
        }
        return task;
      }, function (e) {
        var errors = e.validation || {};
        showAppError(errors.dependsOn || errors.status || e.message);
        return false;
      });
    });
    return saving;
  }

  function reschedule(id, mode, days) {
    return save(id, function () { return window.Tasks.reschedule(id, mode, days); });
  }

  function setDependency(id, dependsOn) {
    return save(id, function () { return window.Tasks.setDependency(id, dependsOn); });
  }

  function addDayDropHandlers(td, date) {
    td.addEventListener('dragover', function (e) {
      if (!isCalendarDrag(e)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (td.classList.contains('drop-day')) return;
      clearDayMarks();
      td.classList.add('drop-day');
    });
    td.addEventListener('dragleave', function (e) {
      if (!td.contains(e.relatedTarget)) td.classList.remove('drop-day');
    });
    td.addEventListener('drop', function (e) {
      if (!isCalendarDrag(e)) return;
      e.preventDefault();
      var drag = calDrag;
      calDrag = null;
      clearDayMarks();
      reschedule(drag.id, drag.mode, window.Calendar.daysBetween(drag.from, date));
    });
  }

  // Holding a dragged task over a month button turns the month, again and again.
  function turnMonthOnDragOver(button, delta) {
    var since = null;
    button.addEventListener('dragover', function (e) {
      if (!isCalendarDrag(e)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (since === null) since = e.timeStamp;
      else if (e.timeStamp - since >= MONTH_TURN_MS) {
        since = e.timeStamp;
        shiftMonth(delta);
      }
    });
    ['dragleave', 'drop'].forEach(function (type) {
      button.addEventListener(type, function (e) {
        if (type === 'drop') e.preventDefault();
        since = null;
      });
    });
  }

  function onChipKey(e, task, date) {
    if (!e.shiftKey || e.ctrlKey || e.metaKey) return;
    var steps = e.altKey ? { ArrowLeft: -1, ArrowRight: 1 } : { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (!Object.prototype.hasOwnProperty.call(steps, e.key)) return;
    e.preventDefault();
    var offset = window.Calendar.daysBetween(task.startDate, date);
    reschedule(task.id, e.altKey ? 'end' : 'move', steps[e.key]).then(function (saved) {
      if (!saved) return;
      // Follow the task, possibly into another month, and keep the focus on it.
      var target = window.Calendar.addDays(saved.startDate, offset);
      var last = saved.dueDate || saved.startDate;
      if (target > last) target = last;
      showMonthOf(target);
      renderCalendar();
      var chip = document.querySelector('#calendar-grid td[data-date="' + target + '"] .chip[data-id="' + CSS.escape(saved.id) + '"]');
      if (chip) chip.focus();
    });
  }

  function renderCalendar() {
    var heading = document.getElementById('calendar-heading');
    var grid = document.getElementById('calendar-grid');
    var tasks = window.Tasks.list();
    var todayStr = today();
    heading.textContent = window.Calendar.monthLabel(calYear, calMonth);
    grid.textContent = '';

    var table = el('table', 'cal-table');
    var head = el('tr');
    ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach(function (d) {
      var th = el('th', null, d);
      th.scope = 'col';
      head.appendChild(th);
    });
    table.appendChild(el('thead')).appendChild(head);

    var body = el('tbody');
    window.Calendar.monthGrid(calYear, calMonth).forEach(function (week) {
      var tr = el('tr');
      week.forEach(function (date) {
        var td = el('td');
        if (!date) {
          td.className = 'empty';
        } else {
          td.setAttribute('data-date', date);
          if (date === todayStr) {
            td.className = 'today';
            td.setAttribute('aria-current', 'date');
          }
          td.appendChild(el('div', 'cal-day', String(Number(date.slice(8)))));
          addDayDropHandlers(td, date);
          window.Calendar.tasksOn(tasks, date).forEach(function (task) {
            td.appendChild(calendarChip(task, date));
          });
        }
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
    table.appendChild(body);
    grid.appendChild(table);
  }

  function focusCard(id) {
    var card = document.querySelector('#board [data-id="' + CSS.escape(id) + '"]');
    if (card) card.focus();
  }

  function announce(message) {
    document.getElementById('board-status').textContent = message;
  }

  // Resolves once the move is saved and the board is drawn again.
  function moveTask(id, status, index) {
    return window.Tasks.move(id, status, index).then(function (moved) {
      if (!moved) return;
      render();
      var column = BOARD_COLUMNS.filter(function (c) { return c.status === status; })[0];
      var cards = window.Tasks.column(status);
      var position = cards.map(function (t) { return t.id; }).indexOf(id);
      announce(cards[position].title + ' moved to ' + column.heading + ', position ' + (position + 1) + ' of ' + cards.length);
    }, function (e) {
      var message = (e.validation && e.validation.status) || e.message;
      announce(message);
      showAppError(message);
    });
  }

  function clearDropMarks() {
    document.querySelectorAll('#board .drop-before, #board .drop-end').forEach(function (node) {
      node.classList.remove('drop-before', 'drop-end');
    });
  }

  // Where a card dropped at height y would land, ignoring the dragged card itself.
  function dropTarget(section, y, draggedId) {
    var cards = Array.prototype.filter.call(section.querySelectorAll('.card'), function (c) {
      return c.getAttribute('data-id') !== draggedId;
    });
    var atEnd = { index: cards.length, card: null };
    if (!cards.length) return atEnd;
    if (y < cards[0].getBoundingClientRect().top || y > cards[cards.length - 1].getBoundingClientRect().bottom) return atEnd;
    for (var i = 0; i < cards.length; i++) {
      var box = cards[i].getBoundingClientRect();
      if (y < box.top + box.height / 2) return { index: i, card: cards[i] };
    }
    return atEnd;
  }

  function addDropHandlers(section, status) {
    function draggedId() {
      var dragged = document.querySelector('#board .card.dragging');
      return dragged ? dragged.getAttribute('data-id') : null;
    }
    section.addEventListener('dragover', function (e) {
      if (e.dataTransfer.types.indexOf(DRAG_TYPE) === -1) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      clearDropMarks();
      var target = dropTarget(section, e.clientY, draggedId());
      if (target.card) target.card.classList.add('drop-before');
      else section.classList.add('drop-end');
    });
    section.addEventListener('dragleave', function (e) {
      if (!section.contains(e.relatedTarget)) clearDropMarks();
    });
    section.addEventListener('drop', function (e) {
      var id = e.dataTransfer.getData(DRAG_TYPE);
      if (!id) return;
      e.preventDefault();
      clearDropMarks();
      moveTask(id, status, dropTarget(section, e.clientY, id).index);
    });
  }

  function onCardKey(e, task) {
    if (!e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
    var columnIndex = BOARD_COLUMNS.map(function (c) { return c.status; }).indexOf(task.status);
    var position = window.Tasks.column(task.status).map(function (t) { return t.id; }).indexOf(task.id);
    var status = task.status;
    var index = position;
    if (e.key === 'ArrowUp') index = position - 1;
    else if (e.key === 'ArrowDown') index = position + 1;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      var next = BOARD_COLUMNS[columnIndex + (e.key === 'ArrowLeft' ? -1 : 1)];
      if (!next) { e.preventDefault(); return; }
      status = next.status;
      index = window.Tasks.column(status).length;
    } else return;
    e.preventDefault();
    if (index < 0) return;
    moveTask(task.id, status, index).then(function () { focusCard(task.id); });
  }

  function renderBoard() {
    var board = document.getElementById('board');
    board.textContent = '';

    BOARD_COLUMNS.forEach(function (column) {
      var cls = statusClass(column.status);
      var inColumn = window.Tasks.column(column.status);
      var section = el('section', 'board-column');
      section.setAttribute('data-status', column.status);
      section.setAttribute('aria-labelledby', 'column-' + cls);
      addDropHandlers(section, column.status);

      var head = el('div', 'board-head');
      var heading = el('h3', 'badge ' + cls, column.heading);
      heading.id = 'column-' + cls;
      head.appendChild(heading);
      var count = el('span', 'board-count', String(inColumn.length));
      count.setAttribute('aria-label', inColumn.length + (inColumn.length === 1 ? ' task' : ' tasks'));
      head.appendChild(count);
      section.appendChild(head);

      if (!inColumn.length) section.appendChild(el('p', 'muted', 'No tasks'));
      var list = el('ul', 'board-cards');
      inColumn.forEach(function (task) {
        var card = el('button', 'card' + (task.id === selectedId ? ' selected' : ''));
        card.type = 'button';
        card.setAttribute('data-id', task.id);
        card.setAttribute('aria-pressed', String(task.id === selectedId));
        card.appendChild(el('span', 'task-title', task.title));
        if (task.dueDate) card.appendChild(el('span', 'task-date', 'Due ' + task.dueDate));
        if (task.storyPoints != null) card.appendChild(el('span', 'badge points', task.storyPoints + ' pts'));
        card.addEventListener('click', function () {
          select(task.id);
          focusCard(task.id);
        });
        card.draggable = true;
        card.setAttribute('aria-describedby', 'board-hint');
        card.addEventListener('dragstart', function (e) {
          e.dataTransfer.setData(DRAG_TYPE, task.id);
          e.dataTransfer.effectAllowed = 'move';
          card.classList.add('dragging');
        });
        card.addEventListener('dragend', function () {
          card.classList.remove('dragging');
          clearDropMarks();
        });
        card.addEventListener('keydown', function (e) { onCardKey(e, task); });
        list.appendChild(el('li')).appendChild(card);
      });
      section.appendChild(list);
      board.appendChild(section);
    });
  }

  // Selects without redrawing the chart, so that a double click reaches the same bar.
  function selectInGantt(id) {
    selectedId = id;
    document.querySelectorAll('#gantt [data-row]').forEach(function (node) {
      node.classList.toggle('selected', node.getAttribute('data-row') === id);
    });
    renderDetails();
  }

  function startGanttDrag(node, id, mode) {
    node.draggable = true;
    node.addEventListener('dragstart', function (e) {
      var body = node.closest('.gantt-body');
      e.dataTransfer.setData(GANTT_DRAG, id);
      e.dataTransfer.effectAllowed = 'move';
      ganttDrag = { id: id, mode: mode, x: e.clientX - body.getBoundingClientRect().left, node: node };
    });
    node.addEventListener('dragend', function () {
      ganttDrag = null;
      clearRowMarks();
      if (ganttStale) render();
    });
  }

  function clearRowMarks() {
    document.querySelectorAll('#gantt .drop-row').forEach(function (node) {
      node.classList.remove('drop-row');
    });
  }

  function addGanttDropHandlers(body, rows) {
    function rowAt(e) {
      return rows[Math.floor((e.clientY - body.getBoundingClientRect().top) / ROW_H)];
    }
    body.addEventListener('dragover', function (e) {
      if (!ganttDrag || e.dataTransfer.types.indexOf(GANTT_DRAG) === -1) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (ganttDrag.mode !== 'link') return;
      clearRowMarks();
      var row = rowAt(e);
      if (row && row.task.id !== ganttDrag.id) {
        body.querySelector('.gantt-row[data-row="' + CSS.escape(row.task.id) + '"]').classList.add('drop-row');
      }
    });
    body.addEventListener('drop', function (e) {
      if (!ganttDrag || e.dataTransfer.types.indexOf(GANTT_DRAG) === -1) return;
      e.preventDefault();
      var drag = ganttDrag;
      ganttDrag = null;
      clearRowMarks();
      if (drag.mode === 'link') {
        var row = rowAt(e);
        if (row && row.task.id !== drag.id) setDependency(row.task.id, drag.id);
        return;
      }
      var days = Math.round((e.clientX - body.getBoundingClientRect().left - drag.x) / DAY_W);
      if (days) reschedule(drag.id, drag.mode, days);
    });
  }

  function onBarKey(e, task) {
    var steps = { ArrowLeft: -1, ArrowRight: 1 };
    if (!e.shiftKey || e.ctrlKey || e.metaKey || !Object.prototype.hasOwnProperty.call(steps, e.key)) return;
    e.preventDefault();
    reschedule(task.id, e.altKey ? 'end' : 'move', steps[e.key]);
  }

  function ganttBar(task, row, from) {
    var end = window.Gantt.endOf(task);
    var item = el('div', 'gantt-item');
    item.style.left = window.Calendar.daysBetween(from, task.startDate) * DAY_W + 'px';
    item.style.width = (window.Calendar.daysBetween(task.startDate, end) + 1) * DAY_W + 'px';
    item.style.top = row * ROW_H + 'px';

    var bar = el('button', 'gantt-bar ' + statusClass(task.status), task.title);
    bar.type = 'button';
    bar.setAttribute('data-id', task.id);
    bar.setAttribute('data-row', task.id);
    bar.setAttribute('data-start', task.startDate);
    bar.setAttribute('data-end', end);
    if (task.id === selectedId) bar.classList.add('selected');
    var dependency = window.Tasks.get(task.dependsOn);
    var label = task.title + ', ' + task.status + ', ' + task.startDate + ' to ' + end +
      (dependency ? ', depends on ' + dependency.title : '');
    bar.setAttribute('aria-label', label);
    bar.setAttribute('aria-describedby', 'gantt-hint');
    bar.title = label;
    bar.addEventListener('click', function () { selectInGantt(task.id); });
    bar.addEventListener('dblclick', function () { startEdit(task.id); });
    bar.addEventListener('keydown', function (e) { onBarKey(e, task); });
    startGanttDrag(bar, task.id, 'move');
    item.appendChild(bar);

    [['start', 'gantt-handle start', 'Drag to change the start date'],
     ['end', 'gantt-handle end', 'Drag to change the due date'],
     ['link', 'gantt-link', 'Drag onto a task to make it depend on ' + task.title]].forEach(function (h) {
      var node = el('span', h[1]);
      node.setAttribute('aria-hidden', 'true');
      node.title = h[2];
      startGanttDrag(node, task.id, h[0]);
      item.appendChild(node);
    });
    return item;
  }

  function svg(tag, attributes) {
    var node = document.createElementNS(SVG_NS, tag);
    Object.keys(attributes).forEach(function (name) { node.setAttribute(name, attributes[name]); });
    return node;
  }

  // Elbow lines from the end of a task to the start of each task that depends on it.
  function ganttArrows(rows, from, width) {
    var layer = svg('svg', { 'class': 'gantt-arrows', width: width, height: rows.length * ROW_H, 'aria-hidden': 'true' });
    var marker = svg('marker', { id: 'gantt-head', viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 7, markerHeight: 7, orient: 'auto' });
    marker.appendChild(svg('path', { d: 'M0 0L8 4L0 8z' }));
    layer.appendChild(svg('defs', {})).appendChild(marker);

    var index = {};
    rows.forEach(function (row, i) { index[row.task.id] = i; });
    rows.forEach(function (row, i) {
      var task = row.task;
      if (!(task.dependsOn in index)) return;
      var other = rows[index[task.dependsOn]].task;
      var x1 = (window.Calendar.daysBetween(from, window.Gantt.endOf(other)) + 1) * DAY_W;
      var x2 = window.Calendar.daysBetween(from, task.startDate) * DAY_W;
      var y1 = index[other.id] * ROW_H + ROW_H / 2;
      var y2 = i * ROW_H + ROW_H / 2;
      // Too close (or overlapping) for a single bend: go back between the two rows.
      var d = x2 - x1 >= 16
        ? 'M' + x1 + ' ' + y1 + 'H' + (x1 + 8) + 'V' + y2 + 'H' + x2
        : 'M' + x1 + ' ' + y1 + 'H' + (x1 + 8) + 'V' + (y2 + (y1 < y2 ? -ROW_H / 2 : ROW_H / 2)) +
          'H' + (x2 - 10) + 'V' + y2 + 'H' + x2;
      var group = svg('g', { 'class': 'gantt-arrow', 'data-from': other.id, 'data-to': task.id });
      group.appendChild(svg('path', { 'class': 'line', d: d, 'marker-end': 'url(#gantt-head)' }));
      var hit = group.appendChild(svg('path', { 'class': 'hit', d: d }));
      hit.appendChild(svg('title', {})).textContent = 'Remove the dependency of ' + task.title + ' on ' + other.title;
      hit.addEventListener('click', function () { askUnlink(task, other); });
      layer.appendChild(group);
    });
    return layer;
  }

  function askUnlink(task, other) {
    unlinkingId = task.id;
    document.getElementById('unlink-text').textContent = 'Remove the dependency of ' + task.title + ' on ' + other.title + '?';
    document.getElementById('unlink-dialog').showModal();
  }

  function ganttHeader(from, days) {
    var head = el('div', 'gantt-head');
    head.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < days; i++) {
      var date = window.Calendar.addDays(from, i);
      var day = Number(date.slice(8));
      if (i === 0 || day === 1) {
        var year = Number(date.slice(0, 4));
        var monthIndex = Number(date.slice(5, 7)) - 1;
        var after = window.Calendar.addMonths(year, monthIndex, 1);
        var nextFirst = after.year + '-' + (after.month < 9 ? '0' : '') + (after.month + 1) + '-01';
        var length = Math.min(window.Calendar.daysBetween(date, nextFirst), days - i);
        // A few days at either end have no room for the name.
        if (length >= 4) {
          var month = el('span', 'gantt-month');
          month.style.left = i * DAY_W + 'px';
          month.style.width = length * DAY_W + 'px';
          // The name stays in view while its month is scrolled through.
          month.appendChild(el('span', null, window.Calendar.monthLabel(year, monthIndex)));
          head.appendChild(month);
        }
      }
      var cell = el('span', 'gantt-day', String(day));
      cell.style.left = i * DAY_W + 'px';
      head.appendChild(cell);
    }
    return head;
  }

  function renderGantt() {
    var container = document.getElementById('gantt');
    var tasks = window.Tasks.list();
    var oldScroll = container.querySelector('.gantt-scroll');
    var focused = container.contains(document.activeElement) ? document.activeElement : null;
    var focusedId = focused && focused.getAttribute('data-id');
    var scrollFocused = focused !== null && focused === oldScroll;
    var left = oldScroll ? oldScroll.scrollLeft : 0;
    var oldFrom = oldScroll && oldScroll.getAttribute('data-from');
    container.textContent = '';
    ganttStale = false;
    if (!tasks.length) {
      container.appendChild(el('p', 'muted', 'No tasks yet'));
      return;
    }

    var todayStr = today();
    var range = window.Gantt.range(tasks, todayStr);
    var days = window.Calendar.daysBetween(range.from, range.to) + 1;
    var rows = window.Gantt.rows(tasks);

    var chart = el('div', 'gantt');
    var names = el('ul', 'gantt-names');
    names.setAttribute('aria-label', 'Tasks');
    rows.forEach(function (row) {
      var li = el('li', row.task.id === selectedId ? 'selected' : '', row.task.title);
      li.setAttribute('data-row', row.task.id);
      li.style.paddingLeft = 0.25 + row.depth * 0.75 + 'rem';
      li.title = row.task.title;
      li.addEventListener('click', function () { selectInGantt(row.task.id); });
      names.appendChild(li);
    });
    chart.appendChild(names);

    var scroll = el('div', 'gantt-scroll');
    scroll.tabIndex = 0;
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', 'Timeline');
    scroll.setAttribute('data-from', range.from);
    scroll.setAttribute('data-to', range.to);
    var canvas = el('div', 'gantt-canvas');
    canvas.style.width = days * DAY_W + 'px';
    canvas.appendChild(ganttHeader(range.from, days));

    var body = el('div', 'gantt-body');
    body.style.height = rows.length * ROW_H + 'px';
    for (var i = 0; i < days; i++) {
      var date = window.Calendar.addDays(range.from, i);
      if (window.Gantt.weekday(date) < 5) continue;
      var weekend = el('div', 'gantt-weekend');
      weekend.style.left = i * DAY_W + 'px';
      body.appendChild(weekend);
    }
    rows.forEach(function (row, i) {
      var line = el('div', 'gantt-row' + (row.task.id === selectedId ? ' selected' : ''));
      line.setAttribute('data-row', row.task.id);
      line.style.top = i * ROW_H + 'px';
      body.appendChild(line);
    });
    var now = el('div', 'gantt-today');
    now.setAttribute('data-date', todayStr);
    now.style.left = (window.Calendar.daysBetween(range.from, todayStr) + 0.5) * DAY_W + 'px';
    body.appendChild(now);
    body.appendChild(ganttArrows(rows, range.from, days * DAY_W));
    rows.forEach(function (row, i) { body.appendChild(ganttBar(row.task, i, range.from)); });
    addGanttDropHandlers(body, rows);

    canvas.appendChild(body);
    scroll.appendChild(canvas);
    chart.appendChild(scroll);
    container.appendChild(chart);

    if (ganttShowToday || !oldFrom) {
      scroll.scrollLeft = (window.Calendar.daysBetween(range.from, todayStr) - 3) * DAY_W;
      ganttShowToday = false;
    } else {
      // Keep the same days in view when the timeline has grown or shrunk at its start.
      scroll.scrollLeft = left + window.Calendar.daysBetween(range.from, oldFrom) * DAY_W;
    }
    if (focusedId) {
      var bar = container.querySelector('.gantt-bar[data-id="' + CSS.escape(focusedId) + '"]');
      if (bar) bar.focus();
    } else if (scrollFocused) scroll.focus({ preventScroll: true });
  }

  function render() {
    if (currentView === 'gantt') renderGantt();
    else if (currentView === 'calendar') renderCalendar();
    else if (currentView === 'board') renderBoard();
    else renderList();
    renderDetails();
  }

  function setView(view) {
    currentView = view;
    document.getElementById('list-panel').hidden = view !== 'list';
    document.getElementById('calendar-panel').hidden = view !== 'calendar';
    document.getElementById('board-panel').hidden = view !== 'board';
    document.getElementById('gantt-panel').hidden = view !== 'gantt';
    ganttShowToday = view === 'gantt';
    document.getElementById('layout').classList.toggle('wide', view !== 'list');
    document.getElementById('view-list').setAttribute('aria-pressed', String(view === 'list'));
    document.getElementById('view-calendar').setAttribute('aria-pressed', String(view === 'calendar'));
    document.getElementById('view-board').setAttribute('aria-pressed', String(view === 'board'));
    document.getElementById('view-gantt').setAttribute('aria-pressed', String(view === 'gantt'));
    render();
  }

  function showMonthOf(date) {
    var p = date.split('-');
    calYear = Number(p[0]);
    calMonth = Number(p[1]) - 1;
  }

  function goToToday() {
    showMonthOf(today());
  }

  function shiftMonth(delta) {
    var m = window.Calendar.addMonths(calYear, calMonth, delta);
    calYear = m.year;
    calMonth = m.month;
    renderCalendar();
  }

  function select(id) {
    selectedId = id;
    render();
  }

  function askDelete(task) {
    deletingId = task.id;
    document.getElementById('confirm-text').textContent = 'Delete task "' + task.title + '"?';
    document.getElementById('confirm-dialog').showModal();
  }

  function doDelete(id) {
    return window.Tasks.remove(id).then(function () {
      showAppError('');
    }, function (e) {
      showAppError(e.message);
    }).then(function () {
      if (selectedId === id && !window.Tasks.get(id)) selectedId = null;
      if (editingId === id && !window.Tasks.get(id)) taskDialog.close();
      render();
    });
  }

  function showAppError(message) {
    document.getElementById('app-error').textContent = message || '';
  }

  // Reloads the tasks from the server; redraws only when something changed.
  function reload() {
    return window.Tasks.refresh().then(function (changed) {
      showAppError('');
      if (!changed) return;
      // Redrawing would take away what is being dragged; dragend catches up.
      if (ganttDrag && document.contains(ganttDrag.node)) ganttStale = true;
      else render();
    }, function (e) {
      showAppError(e.message);
    });
  }

  function fillDependencies(id, selected) {
    var select = form.elements.dependsOn;
    select.textContent = '';
    var none = el('option', null, 'None');
    none.value = '';
    select.appendChild(none);
    window.Tasks.candidates(id).forEach(function (task) {
      var option = el('option', null, task.title);
      option.value = task.id;
      select.appendChild(option);
    });
    select.value = selected || '';
    showDependencyHint();
  }

  function showDependencyHint() {
    var id = form.elements.dependsOn.value;
    var earliest = window.Tasks.earliestStart(id);
    document.getElementById('dependsOn-hint').textContent =
      earliest ? 'Earliest start ' + earliest + ', after ' + window.Tasks.get(id).title : '';
    if (earliest) form.elements.startDate.min = earliest;
    else form.elements.startDate.removeAttribute('min');
  }

  function applyDependencyDates() {
    var start = form.elements.startDate;
    var due = form.elements.dueDate;
    var dates = window.Tasks.shiftedDates(start.value, due.value, form.elements.dependsOn.value);
    if (!dates) return;
    start.value = dates.startDate;
    due.value = dates.dueDate;
    showErrors({});
  }

  function resetForm() {
    editingId = null;
    form.reset();
    statusSelect.value = window.Tasks.DEFAULT_STATUS;
    form.elements.startDate.value = today();
    form.elements.dueDate.value = today();
    showErrors({});
    formError.textContent = '';
    fillDependencies(null, '');
    submitBtn.textContent = 'Add task';
    formHeading.textContent = 'Create task';
  }

  function startEdit(id) {
    var task = window.Tasks.get(id);
    if (!task) return;
    showErrors({});
    formError.textContent = '';
    editingId = id;
    form.elements.title.value = task.title;
    form.elements.startDate.value = task.startDate;
    form.elements.dueDate.value = task.dueDate || '';
    form.elements.description.value = task.description;
    form.elements.status.value = task.status;
    form.elements.storyPoints.value = task.storyPoints == null ? '' : String(task.storyPoints);
    fillDependencies(id, task.dependsOn);
    submitBtn.textContent = 'Save changes';
    formHeading.textContent = 'Edit task';
    taskDialog.showModal();
    form.elements.title.focus();
  }

  function startCreate() {
    resetForm();
    taskDialog.showModal();
    form.elements.title.focus();
  }

  function warn(message) {
    document.getElementById('warning-text').textContent = message;
    document.getElementById('warning-dialog').showModal();
  }

  function alertError(message) {
    formError.textContent = message;
  }

  function showErrors(errors) {
    FIELDS.forEach(function (name) {
      var input = form.elements[name];
      var msg = document.getElementById(name + '-error');
      msg.textContent = errors[name] || '';
      if (errors[name]) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    });
  }

  function showDueError(message) {
    document.getElementById('dueDate-error').textContent = message;
    if (!message) form.elements.dueDate.removeAttribute('aria-invalid');
  }

  function onSubmit(e) {
    e.preventDefault();
    if (submitBtn.disabled) return;
    formError.textContent = '';
    var input = {
      title: form.elements.title.value,
      startDate: form.elements.startDate.value,
      dueDate: form.elements.dueDate.value,
      description: form.elements.description.value,
      status: form.elements.status.value,
      storyPoints: form.elements.storyPoints.value,
      dependsOn: form.elements.dependsOn.value
    };
    submitBtn.disabled = true;
    var saving = editingId ? window.Tasks.update(editingId, input) : window.Tasks.create(input);
    saving.then(function (task) {
      submitBtn.disabled = false;
      resetForm();
      taskDialog.close();
      selectedId = task.id;
      render();
    }, function (err) {
      submitBtn.disabled = false;
      if (err.validation) {
        showErrors(err.validation);
        if (!input.storyPoints) { warn(err.validation.storyPoints); return; }
        var first = FIELDS.filter(function (n) { return err.validation[n]; })[0];
        if (first) form.elements[first].focus();
      } else {
        alertError(err.message);
      }
    });
  }

  function init() {
    form = document.getElementById('task-form');
    listEl = document.getElementById('task-list');
    emptyEl = document.getElementById('empty-list');
    detailsEl = document.getElementById('task-details');
    statusSelect = document.getElementById('status');
    formError = document.getElementById('form-error');
    submitBtn = document.getElementById('submit-btn');
    cancelBtn = document.getElementById('cancel-edit');
    formHeading = document.getElementById('create-heading');
    taskDialog = document.getElementById('task-dialog');
    cancelBtn.addEventListener('click', function () { taskDialog.close(); });
    taskDialog.addEventListener('close', resetForm);
    document.getElementById('new-task-btn').addEventListener('click', startCreate);
    goToToday();
    document.getElementById('view-list').addEventListener('click', function () { setView('list'); });
    document.getElementById('view-calendar').addEventListener('click', function () { setView('calendar'); });
    document.getElementById('view-board').addEventListener('click', function () { setView('board'); });
    document.getElementById('cal-prev').addEventListener('click', function () { shiftMonth(-1); });
    document.getElementById('cal-next').addEventListener('click', function () { shiftMonth(1); });
    document.getElementById('cal-today').addEventListener('click', function () { goToToday(); renderCalendar(); });
    document.getElementById('view-gantt').addEventListener('click', function () { setView('gantt'); });
    document.getElementById('confirm-unlink').addEventListener('click', function () {
      document.getElementById('unlink-dialog').close();
      var id = unlinkingId;
      unlinkingId = null;
      if (id) setDependency(id, '');
    });
    document.getElementById('cancel-unlink').addEventListener('click', function () {
      unlinkingId = null;
      document.getElementById('unlink-dialog').close();
    });
    turnMonthOnDragOver(document.getElementById('cal-prev'), -1);
    turnMonthOnDragOver(document.getElementById('cal-next'), 1);
    document.getElementById('confirm-delete').addEventListener('click', function () {
      document.getElementById('confirm-dialog').close();
      var id = deletingId;
      deletingId = null;
      if (id) doDelete(id);
    });
    document.getElementById('confirm-cancel').addEventListener('click', function () {
      deletingId = null;
      document.getElementById('confirm-dialog').close();
    });
    document.getElementById('warning-ok').addEventListener('click', function () {
      document.getElementById('warning-dialog').close();
      form.elements.storyPoints.focus();
    });

    var spSelect = document.getElementById('storyPoints');
    var placeholder = el('option', null, 'Select…');
    placeholder.value = '';
    spSelect.appendChild(placeholder);
    window.Tasks.STORY_POINTS.forEach(function (n) {
      var o = el('option', null, String(n));
      o.value = String(n);
      spSelect.appendChild(o);
    });

    window.Tasks.STATUSES.forEach(function (s) {
      var opt = el('option', null, s);
      opt.value = s;
      statusSelect.appendChild(opt);
    });
    statusSelect.value = window.Tasks.DEFAULT_STATUS;

    form.addEventListener('submit', onSubmit);
    form.elements.startDate.addEventListener('change', function () {
      var start = form.elements.startDate.value;
      var due = form.elements.dueDate;
      if (start && due.value && due.value < start) {
        due.value = start;
        showDueError('');
      }
    });
    // Too early a start date is moved when the field is left, not while it is being typed.
    form.elements.startDate.addEventListener('blur', applyDependencyDates);
    form.elements.dependsOn.addEventListener('change', function () {
      showDependencyHint();
      applyDependencyDates();
    });
    form.addEventListener('input', function (e) {
      var name = e.target.name;
      if (!name) return;
      var msg = document.getElementById(name + '-error');
      if (msg) msg.textContent = '';
      e.target.removeAttribute('aria-invalid');
    });

    // Other tabs and clients change the same database: reload now and then.
    setInterval(reload, REFRESH_MS);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) reload();
    });

    form.elements.startDate.value = today();
    form.elements.dueDate.value = today();
    render();
    reload();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
