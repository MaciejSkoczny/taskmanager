(function () {
  'use strict';

  var STATUSES = ['To Do', 'In Progress', 'Done'];
  var DEFAULT_STATUS = 'To Do';
  var STORY_POINTS = [1, 2, 3, 5, 8, 13, 21];
  var TITLE_MAX = 100;
  var DESC_MAX = 500;

  function isRealDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    var p = value.split('-').map(Number);
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    return d.getUTCFullYear() === p[0] && d.getUTCMonth() === p[1] - 1 && d.getUTCDate() === p[2];
  }

  function clean(input) {
    input = input || {};
    return {
      title: String(input.title == null ? '' : input.title).trim(),
      startDate: String(input.startDate == null ? '' : input.startDate).trim(),
      dueDate: String(input.dueDate == null ? '' : input.dueDate).trim(),
      description: String(input.description == null ? '' : input.description).trim(),
      status: String(input.status == null ? DEFAULT_STATUS : input.status),
      storyPoints: String(input.storyPoints == null ? '' : input.storyPoints).trim(),
      dependsOn: String(input.dependsOn == null ? '' : input.dependsOn)
    };
  }

  function validate(input) {
    var v = clean(input);
    var errors = {};
    if (!v.title) errors.title = 'Title is required';
    else if (v.title.length > TITLE_MAX) errors.title = 'Title must be at most ' + TITLE_MAX + ' characters';
    if (!v.startDate) errors.startDate = 'Start date is required';
    else if (!isRealDate(v.startDate)) errors.startDate = 'Start date must be a valid date';
    if (v.dueDate) {
      if (!isRealDate(v.dueDate)) errors.dueDate = 'Due date must be a valid date';
      else if (!errors.startDate && v.dueDate < v.startDate) errors.dueDate = 'Due date must not be before the start date';
    }
    if (STATUSES.indexOf(v.status) === -1) errors.status = 'Status is not valid';
    if (!v.storyPoints) errors.storyPoints = 'Story points are required';
    else if (STORY_POINTS.map(String).indexOf(v.storyPoints) === -1) errors.storyPoints = 'Story points must be one of ' + STORY_POINTS.join(', ');
    if (v.description.length > DESC_MAX) errors.description = 'Description must be at most ' + DESC_MAX + ' characters';
    return { valid: Object.keys(errors).length === 0, errors: errors };
  }

  var SERVER_ERROR = 'Could not reach the server';
  var cache = [];

  // One call to the API. Resolves with the parsed JSON (or null for 204).
  // Rejects with err.validation for a 400 with field errors, otherwise with a plain Error.
  function request(method, url, body) {
    var options = { method: method, cache: 'no-store', headers: {} };
    if (body !== undefined) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
    return window.fetch(url, options).then(function (res) {
      if (res.status === 204) return null;
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (res.ok) return data;
        var err = new Error(data.error || SERVER_ERROR);
        if (res.status === 400 && data.errors) err.validation = data.errors;
        else if (res.status !== 404) err.message = SERVER_ERROR;
        err.status = res.status;
        throw err;
      });
    }, function () {
      throw new Error(SERVER_ERROR);
    });
  }

  // Reloads the task list from the server into the cache. Resolves with true when it changed.
  function refresh() {
    return request('GET', '/api/tasks').then(function (tasks) {
      var changed = JSON.stringify(tasks) !== JSON.stringify(cache);
      cache = tasks;
      return changed;
    });
  }

  function body(input) {
    var v = clean(input);
    return {
      title: v.title, startDate: v.startDate, dueDate: v.dueDate,
      description: v.description, status: v.status, storyPoints: v.storyPoints,
      dependsOn: v.dependsOn
    };
  }

  function invalid(input) {
    var result = validate(input);
    if (result.valid) return null;
    var err = new Error('Validation failed');
    err.validation = result.errors;
    return Promise.reject(err);
  }

  function create(input) {
    return invalid(input) || request('POST', '/api/tasks', body(input)).then(function (task) {
      return refresh().then(function () { return task; });
    });
  }

  function update(id, input) {
    return invalid(input) || request('PUT', '/api/tasks/' + encodeURIComponent(id), body(input)).then(function (task) {
      return refresh().then(function () { return task; });
    });
  }

  // Changes only the dates (see Calendar.reschedule). Reads the task again first, so a change made
  // elsewhere is not overwritten. Resolves with false when nothing changes or the task is gone.
  function reschedule(id, mode, days) {
    return refresh().then(function () {
      var task = get(id);
      if (!task) return false;
      var dates = window.Calendar.reschedule(task, mode, days);
      // The start edge stops at the earliest start; otherwise the server would push the due date later.
      var earliest = earliestStart(task.dependsOn);
      if (mode === 'start' && earliest && dates.startDate < earliest) dates.startDate = earliest;
      if (dates.startDate === task.startDate && dates.dueDate === (task.dueDate || '')) return false;
      return update(id, Object.assign({}, task, dates));
    });
  }

  // Makes task `id` depend on `dependsOn` ('' removes the link). Resolves with false when nothing changes.
  function setDependency(id, dependsOn) {
    return refresh().then(function () {
      var task = get(id);
      if (!task || (task.dependsOn || '') === dependsOn) return false;
      return update(id, Object.assign({}, task, { dependsOn: dependsOn }));
    });
  }

  function list() {
    return cache.map(function (t, i) { return { t: t, i: i }; })
      .sort(function (a, b) {
        if (a.t.startDate < b.t.startDate) return -1;
        if (a.t.startDate > b.t.startDate) return 1;
        return a.i - b.i;
      })
      .map(function (x) { return x.t; });
  }

  // Board order: hand-placed cards first, then the rest by start date.
  function column(status) {
    function rank(t) { return typeof t.boardOrder === 'number' ? t.boardOrder : Infinity; }
    return list()
      .filter(function (t) { return t.status === status; })
      .sort(function (a, b) {
        var x = rank(a), y = rank(b);
        return x === y ? 0 : (x < y ? -1 : 1);
      });
  }

  // index is the position among the other cards of the target column.
  // Resolves with false when nothing would change, so an untouched column stays sorted by date.
  function move(id, status, index) {
    var task = get(id);
    if (!task || STATUSES.indexOf(status) === -1) return Promise.resolve(false);
    var before = column(status).map(function (t) { return t.id; });
    var ids = before.filter(function (x) { return x !== id; });
    ids.splice(Math.max(0, Math.min(index, ids.length)), 0, id);
    if (task.status === status && ids.join() === before.join()) return Promise.resolve(false);
    return request('POST', '/api/tasks/' + encodeURIComponent(id) + '/move', { status: status, index: index })
      .then(function () { return refresh(); })
      .then(function () { return true; });
  }

  function get(id) {
    return cache.filter(function (t) { return t.id === id; })[0];
  }

  function addDays(date, days) {
    var d = new Date(date + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  }

  // The day after the dependency ends (its due date, else its start date); '' without one.
  function earliestStart(dependsOn) {
    var task = get(dependsOn);
    return task ? addDays(task.dueDate || task.startDate, 1) : '';
  }

  // Dates moved forward to the earliest start, keeping the length; null when they are fine as they are.
  // The server applies the same rule (server/tasks-repo.js).
  function shiftedDates(startDate, dueDate, dependsOn) {
    var earliest = earliestStart(dependsOn);
    if (!earliest || !isRealDate(startDate) || startDate >= earliest) return null;
    var days = (Date.parse(earliest) - Date.parse(startDate)) / 86400000;
    return { startDate: earliest, dueDate: isRealDate(dueDate) ? addDays(dueDate, days) : dueDate };
  }

  // Tasks that task `id` may depend on: not itself, nor anything that already depends on it.
  function candidates(id) {
    return list().filter(function (task) {
      var seen = {};
      for (var t = task; t && !seen[t.id]; t = get(t.dependsOn)) {
        if (t.id === id) return false;
        seen[t.id] = true;
      }
      return true;
    });
  }

  // Resolves with true when the task was deleted (false when it was already gone).
  function remove(id) {
    return request('DELETE', '/api/tasks/' + encodeURIComponent(id))
      .then(function () { return true; }, function (err) {
        if (err.status === 404) return false;
        throw err;
      })
      .then(function (removed) {
        return refresh().then(function () { return removed; });
      });
  }

  window.Tasks = {
    STATUSES: STATUSES,
    DEFAULT_STATUS: DEFAULT_STATUS,
    STORY_POINTS: STORY_POINTS,
    SERVER_ERROR: SERVER_ERROR,
    validate: validate,
    refresh: refresh,
    create: create,
    update: update,
    reschedule: reschedule,
    setDependency: setDependency,
    list: list,
    column: column,
    move: move,
    get: get,
    earliestStart: earliestStart,
    shiftedDates: shiftedDates,
    candidates: candidates,
    remove: remove
  };
})();
