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
  // Date changes are saved one after the other, so quick key presses add up.
  var calSaving = Promise.resolve();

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

  // Saves new dates and redraws. Resolves with the saved task, or false when nothing was saved.
  function reschedule(id, mode, days) {
    calSaving = calSaving.then(function () {
      return window.Tasks.reschedule(id, mode, days).then(function (task) {
        showAppError('');
        if (task) selectedId = id;
        render();
        if (task) {
          document.getElementById('calendar-status').textContent = task.title + ': start ' + task.startDate +
            (task.dueDate ? ', due ' + task.dueDate : ', no due date');
        }
        return task;
      }, function (e) {
        showAppError(e.message);
        return false;
      });
    });
    return calSaving;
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

  function render() {
    if (currentView === 'calendar') renderCalendar();
    else if (currentView === 'board') renderBoard();
    else renderList();
    renderDetails();
  }

  function setView(view) {
    currentView = view;
    document.getElementById('list-panel').hidden = view !== 'list';
    document.getElementById('calendar-panel').hidden = view !== 'calendar';
    document.getElementById('board-panel').hidden = view !== 'board';
    document.getElementById('layout').classList.toggle('wide', view !== 'list');
    document.getElementById('view-list').setAttribute('aria-pressed', String(view === 'list'));
    document.getElementById('view-calendar').setAttribute('aria-pressed', String(view === 'calendar'));
    document.getElementById('view-board').setAttribute('aria-pressed', String(view === 'board'));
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
      if (changed) render();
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
