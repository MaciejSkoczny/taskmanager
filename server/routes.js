import { Router } from 'express';
import { validate, STATUSES } from './validation.js';
import * as repo from './tasks-repo.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function httpError(status, message, extra) {
  return Object.assign(new Error(message), { status, ...extra });
}

const router = Router();

router.param('id', (req, res, next, id) => {
  if (!UUID.test(id)) return next(httpError(404, 'Task not found'));
  next();
});

router.get('/tasks', async (req, res) => {
  res.json(await repo.list());
});

router.post('/tasks', async (req, res) => {
  const result = validate(req.body);
  if (!result.valid) throw httpError(400, 'Validation failed', { errors: result.errors });
  const task = await repo.create(result.values);
  res.status(201).location(`/api/tasks/${task.id}`).json(task);
});

router.get('/tasks/:id', async (req, res) => {
  const task = await repo.get(req.params.id);
  if (!task) throw httpError(404, 'Task not found');
  res.json(task);
});

router.put('/tasks/:id', async (req, res) => {
  const result = validate(req.body);
  if (!result.valid) throw httpError(400, 'Validation failed', { errors: result.errors });
  const task = await repo.update(req.params.id, result.values);
  if (!task) throw httpError(404, 'Task not found');
  res.json(task);
});

router.delete('/tasks/:id', async (req, res) => {
  if (!(await repo.remove(req.params.id))) throw httpError(404, 'Task not found');
  res.status(204).end();
});

router.post('/tasks/:id/move', async (req, res) => {
  const { status, index } = req.body && typeof req.body === 'object' ? req.body : {};
  const errors = {};
  if (!STATUSES.includes(status)) errors.status = 'Status is not valid';
  if (!Number.isInteger(index)) errors.index = 'Index must be an integer';
  if (Object.keys(errors).length) throw httpError(400, 'Validation failed', { errors });
  const task = await repo.move(req.params.id, status, index);
  if (!task) throw httpError(404, 'Task not found');
  res.json(task);
});

export default router;
