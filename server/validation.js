// Same rules and messages as validate() in js/tasks.js (the browser copy is used for instant inline errors).
export const STATUSES = ['To Do', 'In Progress', 'Done'];
export const DEFAULT_STATUS = 'To Do';
export const STORY_POINTS = [1, 2, 3, 5, 8, 13, 21];
const TITLE_MAX = 100;
const DESC_MAX = 500;

function isRealDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function text(value, fallback = '') {
  return String(value == null ? fallback : value).trim();
}

export function clean(input) {
  const body = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  return {
    title: text(body.title),
    startDate: text(body.startDate),
    dueDate: text(body.dueDate),
    description: text(body.description),
    status: String(body.status == null ? DEFAULT_STATUS : body.status),
    storyPoints: text(body.storyPoints),
    dependsOn: text(body.dependsOn).toLowerCase(),
  };
}

export function validate(input) {
  const v = clean(input);
  const errors = {};
  if (!v.title) errors.title = 'Title is required';
  else if (v.title.length > TITLE_MAX) errors.title = `Title must be at most ${TITLE_MAX} characters`;
  if (!v.startDate) errors.startDate = 'Start date is required';
  else if (!isRealDate(v.startDate)) errors.startDate = 'Start date must be a valid date';
  if (v.dueDate) {
    if (!isRealDate(v.dueDate)) errors.dueDate = 'Due date must be a valid date';
    else if (!errors.startDate && v.dueDate < v.startDate) errors.dueDate = 'Due date must not be before the start date';
  }
  if (!STATUSES.includes(v.status)) errors.status = 'Status is not valid';
  if (!v.storyPoints) errors.storyPoints = 'Story points are required';
  else if (!STORY_POINTS.map(String).includes(v.storyPoints)) errors.storyPoints = `Story points must be one of ${STORY_POINTS.join(', ')}`;
  if (v.description.length > DESC_MAX) errors.description = `Description must be at most ${DESC_MAX} characters`;
  return { valid: Object.keys(errors).length === 0, errors, values: v };
}
