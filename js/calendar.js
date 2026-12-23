(function () {
  'use strict';

  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'];

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function iso(year, month, day) {
    return year + '-' + pad(month + 1) + '-' + pad(day);
  }

  // Weeks (Monday first) of YYYY-MM-DD strings; null for days outside the month.
  function monthGrid(year, month) {
    var first = new Date(Date.UTC(year, month, 1));
    var offset = (first.getUTCDay() + 6) % 7;
    var days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    var cells = [];
    var i;
    for (i = 0; i < offset; i++) cells.push(null);
    for (i = 1; i <= days; i++) cells.push(iso(year, month, i));
    while (cells.length % 7 !== 0) cells.push(null);
    var weeks = [];
    for (i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    return weeks;
  }

  // Tasks whose [startDate, dueDate] range contains the date (start only without a valid due date).
  function tasksOn(tasks, date) {
    return tasks.filter(function (t) {
      var end = t.dueDate && t.dueDate >= t.startDate ? t.dueDate : t.startDate;
      return t.startDate <= date && date <= end;
    });
  }

  var DAY_MS = 86400000;

  function toUtc(date) {
    var p = date.split('-').map(Number);
    return Date.UTC(p[0], p[1] - 1, p[2]);
  }

  function addDays(date, days) {
    var d = new Date(toUtc(date) + days * DAY_MS);
    return iso(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  }

  function daysBetween(from, to) {
    return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
  }

  // New dates for a task: mode 'move' shifts both, 'start' and 'end' shift one without passing the other.
  function reschedule(task, mode, days) {
    var start = task.startDate;
    var due = task.dueDate || '';
    var end = due && due >= start ? due : start;
    if (mode === 'move') {
      return { startDate: addDays(start, days), dueDate: due && addDays(due, days) };
    }
    if (mode === 'start') {
      var newStart = addDays(start, days);
      if (newStart > end) newStart = end;
      return { startDate: newStart, dueDate: due || (newStart === start ? '' : start) };
    }
    var newEnd = addDays(end, days);
    if (newEnd < start) newEnd = start;
    return { startDate: start, dueDate: !due && newEnd === start ? '' : newEnd };
  }

  function addMonths(year, month, delta) {
    var total = year * 12 + month + delta;
    return { year: Math.floor(total / 12), month: ((total % 12) + 12) % 12 };
  }

  function monthLabel(year, month) {
    return MONTHS[month] + ' ' + year;
  }

  window.Calendar = {
    monthGrid: monthGrid,
    tasksOn: tasksOn,
    addDays: addDays,
    daysBetween: daysBetween,
    reschedule: reschedule,
    addMonths: addMonths,
    monthLabel: monthLabel
  };
})();
