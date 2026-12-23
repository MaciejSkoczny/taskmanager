import pg from 'pg';

// DATE columns come back as plain 'YYYY-MM-DD' strings (no timezone shifting).
pg.types.setTypeParser(1082, (value) => value);

const SCHEMA = `
CREATE TABLE IF NOT EXISTS tasks (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title        varchar(100) NOT NULL,
  start_date   date NOT NULL,
  due_date     date,
  description  varchar(500) NOT NULL DEFAULT '',
  status       text NOT NULL CHECK (status IN ('To Do','In Progress','Done')),
  story_points integer NOT NULL CHECK (story_points IN (1,2,3,5,8,13,21)),
  board_order  integer,
  created_at   timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK (due_date IS NULL OR due_date >= start_date)
);
-- Added later, so existing tables are upgraded too.
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS depends_on uuid REFERENCES tasks(id) ON DELETE SET NULL`;

let pool = null;
let schemaReady = null;

function getPool() {
  if (!pool) {
    pool = new pg.Pool({
      connectionString: process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/taskmanager',
      connectionTimeoutMillis: 2000,
    });
    pool.on('error', () => {});
  }
  return pool;
}

// Errors that did not come from PostgreSQL itself (refused connection, timeout, ...) mean "database unavailable".
function wrap(err) {
  if (err && (err.severity || err.status)) return err;
  const unavailable = new Error('Database unavailable');
  unavailable.status = 503;
  return unavailable;
}

async function ensureSchema() {
  if (!schemaReady) {
    schemaReady = getPool().query(SCHEMA).catch((err) => {
      schemaReady = null;
      throw err;
    });
  }
  return schemaReady;
}

export async function query(text, params) {
  try {
    await ensureSchema();
    return await getPool().query(text, params);
  } catch (err) {
    throw wrap(err);
  }
}

// Runs fn(client) inside a transaction.
export async function transaction(fn) {
  let client;
  try {
    await ensureSchema();
    client = await getPool().connect();
  } catch (err) {
    throw wrap(err);
  }
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw wrap(err);
  } finally {
    client.release();
  }
}

export async function closePool() {
  if (pool) await pool.end();
  pool = null;
  schemaReady = null;
}

const COLUMNS = `id, title, start_date, due_date, description, status, story_points, board_order, depends_on`;
export { COLUMNS };

export function toTask(row) {
  const task = {
    id: row.id,
    title: row.title,
    startDate: row.start_date,
    dueDate: row.due_date || '',
    description: row.description,
    status: row.status,
    storyPoints: row.story_points,
    dependsOn: row.depends_on || '',
  };
  if (row.board_order != null) task.boardOrder = row.board_order;
  return task;
}
