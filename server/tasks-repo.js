import { query, transaction, toTask, COLUMNS } from './db.js';

const ORDER = 'ORDER BY start_date, created_at';
// Same order as the board: placed cards first, then the rest by start date.
const COLUMN_ORDER = 'ORDER BY board_order NULLS LAST, start_date, created_at';

export async function list() {
  const { rows } = await query(`SELECT ${COLUMNS} FROM tasks ${ORDER}`);
  return rows.map(toTask);
}

export async function get(id) {
  const { rows } = await query(`SELECT ${COLUMNS} FROM tasks WHERE id = $1`, [id]);
  return rows[0] ? toTask(rows[0]) : undefined;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
// Any constant: all writes that read or change dependencies take this lock, so they run one at a time.
const DEPENDENCY_LOCK = 7301;

function ruleError(field, message) {
  return Object.assign(new Error('Validation failed'), { status: 400, errors: { [field]: message } });
}

function locked(fn) {
  return transaction(async (client) => {
    await client.query('SELECT pg_advisory_xact_lock($1)', [DEPENDENCY_LOCK]);
    return fn(client);
  });
}

async function find(client, id) {
  const { rows } = await client.query(`SELECT ${COLUMNS} FROM tasks WHERE id = $1`, [id]);
  return rows[0];
}

function addDays(date, days) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// The dates moved forward (never back) so that they begin after the dependency ends.
function afterDependency(dependency, startDate, dueDate) {
  const earliest = addDays(dependency.due_date || dependency.start_date, 1);
  if (startDate >= earliest) return { startDate, dueDate };
  const days = (Date.parse(earliest) - Date.parse(startDate)) / 86400000;
  return { startDate: earliest, dueDate: dueDate ? addDays(dueDate, days) : dueDate };
}

// The task that `dependsOn` names, after checking that it exists and does not lead back to `id`.
async function findDependency(client, id, dependsOn) {
  if (!dependsOn) return undefined;
  const dependency = UUID.test(dependsOn) ? await find(client, dependsOn) : undefined;
  if (!dependency) throw ruleError('dependsOn', 'Dependency task not found');
  for (let next = dependency; next; next = next.depends_on && (await find(client, next.depends_on))) {
    if (next.id === id) throw ruleError('dependsOn', 'Dependency would create a cycle');
  }
  return dependency;
}

function requireDone(dependency, status) {
  if (dependency && status !== 'To Do' && dependency.status !== 'Done') {
    throw ruleError('status', `Cannot start before ${dependency.title} is done`);
  }
}

// Pushes everything further down the chain that now starts too early.
async function shiftDependents(client, id) {
  const dependency = await find(client, id);
  const { rows } = await client.query(`SELECT ${COLUMNS} FROM tasks WHERE depends_on = $1`, [id]);
  for (const task of rows) {
    const dates = afterDependency(dependency, task.start_date, task.due_date);
    if (dates.startDate === task.start_date) continue;
    await client.query('UPDATE tasks SET start_date = $2, due_date = $3 WHERE id = $1', [task.id, dates.startDate, dates.dueDate]);
    await shiftDependents(client, task.id);
  }
}

export async function create(v) {
  return locked(async (client) => {
    const dependency = await findDependency(client, null, v.dependsOn);
    requireDone(dependency, v.status);
    const dates = dependency ? afterDependency(dependency, v.startDate, v.dueDate) : v;
    const { rows } = await client.query(
      `INSERT INTO tasks (title, start_date, due_date, description, status, story_points, depends_on)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ${COLUMNS}`,
      [v.title, dates.startDate, dates.dueDate || null, v.description, v.status, Number(v.storyPoints), v.dependsOn || null],
    );
    return toTask(rows[0]);
  });
}

export async function update(id, v) {
  return locked(async (client) => {
    const old = await find(client, id);
    if (!old) return undefined;
    const dependency = await findDependency(client, old.id, v.dependsOn);
    if (old.status !== v.status || (old.depends_on || '') !== v.dependsOn) requireDone(dependency, v.status);
    const dates = dependency ? afterDependency(dependency, v.startDate, v.dueDate) : v;
    // A status change drops the board position (as the form always did).
    const { rows } = await client.query(
      `UPDATE tasks SET title = $2, start_date = $3, due_date = $4, description = $5,
         board_order = CASE WHEN status = $6 THEN board_order ELSE NULL END,
         status = $6, story_points = $7, depends_on = $8
       WHERE id = $1 RETURNING ${COLUMNS}`,
      [id, v.title, dates.startDate, dates.dueDate || null, v.description, v.status, Number(v.storyPoints), v.dependsOn || null],
    );
    await shiftDependents(client, id);
    return toTask(rows[0]);
  });
}

export async function remove(id) {
  const { rowCount } = await query('DELETE FROM tasks WHERE id = $1', [id]);
  return rowCount > 0;
}

// index is the position among the other tasks of the target status.
export async function move(id, status, index) {
  return locked(async (client) => {
    const task = await find(client, id);
    if (!task) return undefined;
    if (task.status !== status && task.depends_on) requireDone(await find(client, task.depends_on), status);
    const current = await client.query(`SELECT id FROM tasks WHERE status = $1 ${COLUMN_ORDER}`, [status]);
    const before = current.rows.map((r) => r.id);
    const ids = before.filter((x) => x !== id);
    ids.splice(Math.max(0, Math.min(index, ids.length)), 0, id);
    const unchanged = task.status === status && ids.join() === before.join();
    if (!unchanged) {
      await client.query('UPDATE tasks SET status = $2 WHERE id = $1', [id, status]);
      await client.query(
        `UPDATE tasks t SET board_order = v.pos - 1
         FROM unnest($1::uuid[]) WITH ORDINALITY AS v(id, pos) WHERE t.id = v.id`,
        [ids],
      );
    }
    const { rows } = await client.query(`SELECT ${COLUMNS} FROM tasks WHERE id = $1`, [id]);
    return toTask(rows[0]);
  });
}
