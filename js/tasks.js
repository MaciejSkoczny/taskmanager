(function () {
  'use strict';

  var STATUSES = ['To Do', 'In Progress', 'Done'];
  var DEFAULT_STATUS = 'To Do';
  var STORY_POINTS = [1, 2, 3, 5, 8, 13, 21];
  var TITLE_MAX = 100;
  var DESC_MAX = 500;

  function newId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }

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
      storyPoints: String(input.storyPoints == null ? '' : input.storyPoints).trim()
    };
  }

  function validate(input) {
    var v = clean(input);
    var errors = {};
    if (!v.title) errors.title = 'Title is mandatory';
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

  function create(input) {
    var result = validate(input);
    if (!result.valid) {
      var err = new Error('Validation failed');
      err.validation = result.errors;
      throw err;
    }
    var v = clean(input);
    var task = {
      id: newId(),
      title: v.title,
      startDate: v.startDate,
      dueDate: v.dueDate,
      description: v.description,
      status: v.status,
      storyPoints: Number(v.storyPoints)
    };
    var tasks = window.Storage_.load();
    tasks.push(task);
    window.Storage_.save(tasks);
    return task;
  }

  function update(id, input) {
    var result = validate(input);
    if (!result.valid) {
      var err = new Error('Validation failed');
      err.validation = result.errors;
      throw err;
    }
    var v = clean(input);
    var tasks = window.Storage_.load();
    var task = tasks.filter(function (t) { return t.id === id; })[0];
    if (!task) throw new Error('Task not found');
    task.title = v.title;
    task.startDate = v.startDate;
    task.dueDate = v.dueDate;
    task.description = v.description;
    task.status = v.status;
    task.storyPoints = Number(v.storyPoints);
    window.Storage_.save(tasks);
    return task;
  }

  function list() {
    return window.Storage_.load()
      .map(function (t, i) { return { t: t, i: i }; })
      .sort(function (a, b) {
        if (a.t.startDate < b.t.startDate) return -1;
        if (a.t.startDate > b.t.startDate) return 1;
        return a.i - b.i;
      })
      .map(function (x) { return x.t; });
  }

  function get(id) {
    return window.Storage_.load().filter(function (t) { return t.id === id; })[0];
  }

  function remove(id) {
    var tasks = window.Storage_.load();
    var rest = tasks.filter(function (t) { return t.id !== id; });
    if (rest.length === tasks.length) return false;
    window.Storage_.save(rest);
    return true;
  }

  window.Tasks = {
    STATUSES: STATUSES,
    DEFAULT_STATUS: DEFAULT_STATUS,
    STORY_POINTS: STORY_POINTS,
    validate: validate,
    create: create,
    update: update,
    list: list,
    get: get,
    remove: remove
  };
})();
