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
    addMonths: addMonths,
    monthLabel: monthLabel
  };
})();
