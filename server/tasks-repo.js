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

export async function create(v) {
  const { rows } = await query(
    `INSERT INTO tasks (title, start_date, due_date, description, status, story_points)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING ${COLUMNS}`,
    [v.title, v.startDate, v.dueDate || null, v.description, v.status, Number(v.storyPoints)],
  );
  return toTask(rows[0]);
}

export async function update(id, v) {
  // A status change drops the board position (as the form always did).
  const { rows } = await query(
    `UPDATE tasks SET title = $2, start_date = $3, due_date = $4, description = $5,
       board_order = CASE WHEN status = $6 THEN board_order ELSE NULL END,
       status = $6, story_points = $7
     WHERE id = $1 RETURNING ${COLUMNS}`,
    [id, v.title, v.startDate, v.dueDate || null, v.description, v.status, Number(v.storyPoints)],
  );
  return rows[0] ? toTask(rows[0]) : undefined;
}

export async function remove(id) {
  const { rowCount } = await query('DELETE FROM tasks WHERE id = $1', [id]);
  return rowCount > 0;
}

// index is the position among the other tasks of the target status.
export async function move(id, status, index) {
  return transaction(async (client) => {
    const found = await client.query('SELECT id FROM tasks WHERE id = $1 FOR UPDATE', [id]);
    if (!found.rowCount) return undefined;
    const current = await client.query(`SELECT id FROM tasks WHERE status = $1 ${COLUMN_ORDER}`, [status]);
    const before = current.rows.map((r) => r.id);
    const ids = before.filter((x) => x !== id);
    ids.splice(Math.max(0, Math.min(index, ids.length)), 0, id);
    const statusOf = await client.query('SELECT status FROM tasks WHERE id = $1', [id]);
    const unchanged = statusOf.rows[0].status === status && ids.join() === before.join();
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
