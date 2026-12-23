(function () {
  'use strict';

  // Tasks in tree order: each one is followed by the tasks that depend on it. The input order
  // (start date) is kept among roots and siblings.
  function rows(tasks) {
    var known = {};
    var children = {};
    var placed = {};
    var result = [];
    tasks.forEach(function (t) { known[t.id] = true; });
    tasks.forEach(function (t) {
      if (known[t.dependsOn]) (children[t.dependsOn] = children[t.dependsOn] || []).push(t);
    });
    function place(task, depth) {
      if (placed[task.id]) return;
      placed[task.id] = true;
      result.push({ task: task, depth: depth });
      (children[task.id] || []).forEach(function (child) { place(child, depth + 1); });
    }
    tasks.forEach(function (t) { if (!known[t.dependsOn]) place(t, 0); });
    // Only a cycle in stored data leaves anything over.
    tasks.forEach(function (t) { place(t, 0); });
    return result;
  }

  // The last day of a task's bar.
  function endOf(task) {
    return task.dueDate && task.dueDate >= task.startDate ? task.dueDate : task.startDate;
  }

  // 0 for Monday ... 6 for Sunday.
  function weekday(date) {
    return (new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7;
  }

  // Whole weeks around all tasks and today, with a spare week on each side to drag into.
  function range(tasks, today) {
    var first = today;
    var last = today;
    tasks.forEach(function (t) {
      if (t.startDate < first) first = t.startDate;
      if (endOf(t) > last) last = endOf(t);
    });
    return {
      from: window.Calendar.addDays(first, -weekday(first) - 7),
      to: window.Calendar.addDays(last, 6 - weekday(last) + 7)
    };
  }

  window.Gantt = { rows: rows, range: range, endOf: endOf, weekday: weekday };
})();
