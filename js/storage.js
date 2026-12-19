(function () {
  'use strict';

  var KEY = 'taskadmin.tasks';

  function load() {
    try {
      var raw = window.localStorage.getItem(KEY);
      if (raw === null) return [];
      var data = JSON.parse(raw);
      return Array.isArray(data) ? data : [];
    } catch (e) {
      return [];
    }
  }

  function save(tasks) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(tasks));
    } catch (e) {
      throw new Error('Could not save tasks: browser storage is unavailable or full.');
    }
  }

  window.Storage_ = { KEY: KEY, load: load, save: save };
})();
