import { expect } from '@playwright/test';
import { test as base, createBdd } from 'playwright-bdd';
import { parse as parseYaml } from 'yaml';

// ctx keeps what the API steps need to remember within one scenario.
export const test = base.extend({
  // eslint-disable-next-line no-empty-pattern
  ctx: async ({}, use) => {
    await use({ response: null, body: null, ids: {}, created: {} });
  },
});

async function apiTasks(request) {
  const res = await request.get('/api/tasks');
  return res.json();
}

async function clearTasks(request) {
  for (const t of await apiTasks(request)) await request.delete(`/api/tasks/${t.id}`);
}

const { Given, When, Then } = createBdd(test);

function rowOf(page, title) {
  return page.locator('#task-list .task-row', {
    has: page.getByRole('button', { name: title, exact: true }),
  });
}

async function seed(page, request, tasks) {
  // Created one after the other, so the creation order is the order given.
  const ids = {};
  for (const t of tasks) {
    const res = await request.post('/api/tasks', {
      data: {
        title: t.title,
        startDate: t.startDate || '2026-12-10',
        dueDate: t.dueDate || '',
        description: t.description || '',
        status: t.status || 'To Do',
        storyPoints: t.storyPoints ? Number(t.storyPoints) : 3,
        dependsOn: t.dependsOn ? ids[t.dependsOn] : '',
      },
    });
    expect(res.status()).toBe(201);
    ids[t.title] = (await res.json()).id;
  }
  await page.reload();
}

async function fillForm(page, data) {
  await page.getByLabel('Title').fill(data.title ?? '');
  if (data['start date'] !== undefined) await page.getByLabel('Start date').fill(data['start date']);
  if (data['due date'] !== undefined) await page.getByLabel('Due date').fill(data['due date']);
  if (data.description !== undefined) await page.getByLabel('Description').fill(data.description);
  if (data.status !== undefined) await page.getByLabel('Status', { exact: true }).selectOption(data.status);
  if (data['story points'] !== undefined) await page.getByLabel('Story points', { exact: true }).selectOption(data['story points']);
}

async function submit(page) {
  await page.locator('#task-form button[type=submit]').click();
}

async function openNew(page) {
  await page.getByRole('button', { name: 'New task' }).click();
}

async function openEdit(page, title) {
  await rowOf(page, title).getByRole('button', { name: `Edit ${title}` }).click();
}

// ---- Background ----
Given('I am on the task management application', async ({ page, request }) => {
  await clearTasks(request);
  await page.goto('/index.html');
});

Given('today is {string}', async ({ page }, date) => {
  await page.clock.setFixedTime(new Date(`${date}T09:00:00`));
  await page.reload();
});

// ---- Given: data setup ----
Given('the following tasks exist:', async ({ page, request }, table) => {
  await seed(page, request, table.hashes().map((r) => ({
    title: r.title, startDate: r['start date'], dueDate: r['due date'], description: r.description, status: r.status, storyPoints: r['story points'], dependsOn: r['depends on'],
  })));
});

Given('a task exists with title {string}', async ({ page, request }, title) => {
  await seed(page, request, [{ title }]);
});

Given(
  'a task exists with title {string}, start date {string}, due date {string}, description {string}, status {string} and story points {string}',
  async ({ page, request }, title, startDate, dueDate, description, status, storyPoints) => {
    await seed(page, request, [{ title, startDate, dueDate, description, status, storyPoints }]);
  },
);

// ---- Create ----
When('I click New task', async ({ page }) => {
  await openNew(page);
});

When('I cancel the task pop up', async ({ page }) => {
  await page.locator('#task-dialog').getByRole('button', { name: 'Cancel' }).click();
});

When('I click edit on the task {string}', async ({ page }, title) => {
  await openEdit(page, title);
});

When('I create a task with the following data:', async ({ page }, table) => {
  const row = table.hashes()[0];
  await openNew(page);
  await fillForm(page, row);
  await submit(page);
});

When('I create a task with an empty title', async ({ page }) => {
  await openNew(page);
  await fillForm(page, { title: '', 'story points': '3' });
  await submit(page);
});

When('I create a task with no story points', async ({ page }) => {
  await openNew(page);
  await fillForm(page, { title: 'Write spec' });
  await submit(page);
});

// ---- Calendar ----
const STATUS_COLOURS = {
  'To Do': { cls: 'todo', bg: 'rgb(225, 240, 255)' },
  'In Progress': { cls: 'in-progress', bg: 'rgb(255, 233, 226)' },
  Done: { cls: 'done', bg: 'rgb(238, 233, 255)' },
};

function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
}

function chipsOn(page, date, title) {
  return page.locator(`#calendar-grid td[data-date="${date}"] .chip`).filter({ hasText: title });
}

When('I switch to the {word} view', async ({ page }, view) => {
  await page.getByRole('button', { name: view, exact: true }).click();
});

When('I go to the next month', async ({ page }) => {
  await page.getByRole('button', { name: 'Next month' }).click();
});

When('I go to the previous month', async ({ page }) => {
  await page.getByRole('button', { name: 'Previous month' }).click();
});

When('I return to today', async ({ page }) => {
  await page.getByRole('button', { name: 'Today', exact: true }).click();
});

When('I click the task {string} on {string}', async ({ page }, title, date) => {
  await chipsOn(page, date, title).click();
});

Then('I see the calendar for {string}', async ({ page }, label) => {
  await expect(page.locator('#calendar-heading')).toHaveText(label);
});

Then('the day {string} is marked as today', async ({ page }, date) => {
  const cell = page.locator(`#calendar-grid td[data-date="${date}"]`);
  await expect(cell).toHaveClass(/today/);
  await expect(cell).toHaveAttribute('aria-current', 'date');
});

Then('the task {string} appears on {string}', async ({ page }, title, date) => {
  await expect(chipsOn(page, date, title)).toHaveCount(1);
});

Then('the task {string} does not appear on {string}', async ({ page }, title, date) => {
  await expect(page.locator(`#calendar-grid td[data-date="${date}"]`)).toBeVisible();
  await expect(chipsOn(page, date, title)).toHaveCount(0);
});

Then('the task {string} is not shown in the calendar', async ({ page }, title) => {
  await expect(page.locator('#calendar-grid td[data-date]').first()).toBeVisible();
  await expect(page.locator('#calendar-grid .chip').filter({ hasText: title })).toHaveCount(0);
});

Then('the task {string} is shown with the {string} colour', async ({ page }, title, status) => {
  const { cls, bg } = STATUS_COLOURS[status];
  const chip = page.locator('#calendar-grid .chip').filter({ hasText: title }).first();
  await expect(chip).toHaveClass(new RegExp(`\\b${cls}\\b`));
  await expect(chip).toHaveCSS('background-color', bg);
  await expect(chip).toHaveAttribute('aria-label', `${title}, ${status}`);
});

Then('the {string} button has the background colour {string}', async ({ page }, name, hex) => {
  await expect(page.getByRole('button', { name, exact: true })).toHaveCSS('background-color', hexToRgb(hex));
});

Then('the list badge of the task {string} is shown with the {string} colour', async ({ page }, title, status) => {
  const { cls, bg } = STATUS_COLOURS[status];
  const badge = rowOf(page, title).locator('.badge:not(.points)');
  await expect(badge).toHaveText(status);
  await expect(badge).toHaveClass(new RegExp(`\\b${cls}\\b`));
  await expect(badge).toHaveCSS('background-color', bg);
});

Then('the task list is shown', async ({ page }) => {
  await expect(page.locator('#list-panel')).toBeVisible();
  await expect(page.locator('#calendar-panel')).toBeHidden();
  await expect(page.locator('#board-panel')).toBeHidden();
});

// ---- Calendar: drag and drop ----
function dayCell(page, date) {
  return page.locator(`#calendar-grid td[data-date="${date}"]`);
}

function handleOf(page, edge, title) {
  return page.locator('#calendar-grid .chip-wrap', { hasText: title }).locator(`.cal-handle.${edge}`);
}

// Waits for the app to announce the saved dates.
async function expectSaved(page) {
  await expect(page.locator('#calendar-status')).not.toHaveText('');
}

When('I drag the task {string} from {string} to {string}', async ({ page }, title, from, to) => {
  await chipsOn(page, from, title).dragTo(dayCell(page, to));
});

When(/^I drag the (start|end) of the task "(.*)" to "(.*)"$/, async ({ page }, edge, title, date) => {
  await handleOf(page, edge, title).dragTo(dayCell(page, date));
  await expectSaved(page);
});

When(/^I drag the task "(.*)" from "(.*)" over (Next|Previous) month and drop it on "(.*)"$/, async ({ page }, title, from, which, to) => {
  const heading = page.locator('#calendar-heading');
  const before = await heading.textContent();
  await chipsOn(page, from, title).hover();
  await page.mouse.down();
  const box = await page.getByRole('button', { name: `${which} month` }).boundingBox();
  let nudge = 0;
  // The browser only reports the drag while the mouse moves, so keep moving a little.
  await expect.poll(async () => {
    nudge = (nudge + 1) % 2;
    await page.mouse.move(box.x + box.width / 2 + nudge, box.y + box.height / 2);
    return heading.textContent();
  }, { intervals: [100] }).not.toBe(before);
  await dayCell(page, to).hover();
  await dayCell(page, to).hover();
  await page.mouse.up();
  await expectSaved(page);
});

When('I drag the task {string} from {string} outside the days', async ({ page }, title, from) => {
  await chipsOn(page, from, title).dragTo(page.locator('#calendar-heading'));
});

When(/^I press (\S+) on the task "(.*)" on "(.*)"$/, async ({ page }, key, title, date) => {
  const status = page.locator('#calendar-status');
  const before = await status.textContent();
  await chipsOn(page, date, title).press(key);
  await expect(status).not.toHaveText(before);
});

// Read back through the API, which reads the database.
Then('the task {string} is stored with start date {string} and due date {string}', async ({ request }, title, startDate, dueDate) => {
  await expect.poll(async () => {
    const task = (await apiTasks(request)).find((t) => t.title === title);
    return [task.startDate, task.dueDate];
  }).toEqual([startDate, dueDate]);
});

Then('I see the application error {string}', async ({ page }, message) => {
  await expect(page.locator('#app-error')).toHaveText(message);
});

// ---- Board ----
function columnOf(page, heading) {
  return page.locator('#board').getByRole('region', { name: heading, exact: true });
}

function cardOf(page, title) {
  return page.locator('#board .card', { has: page.getByText(title, { exact: true }) });
}

Then('I see the board columns {string}, {string} and {string}', async ({ page }, a, b, c) => {
  await expect(page.locator('#board h3')).toHaveText([a, b, c]);
  await expect(page.locator('#board-panel')).toBeVisible();
  await expect(page.locator('#list-panel')).toBeHidden();
});

Then('the column {string} contains only the tasks {string}', async ({ page }, heading, titles) => {
  await expect(columnOf(page, heading).locator('.card .task-title')).toHaveText(titles.split(', '));
});

Then('the column {string} shows the count {string}', async ({ page }, heading, count) => {
  await expect(columnOf(page, heading).locator('.board-count')).toHaveText(count);
});

Then('the column {string} shows the text {string}', async ({ page }, heading, text) => {
  await expect(columnOf(page, heading).getByText(text, { exact: true })).toBeVisible();
});

Then('the card {string} shows {string}', async ({ page }, title, text) => {
  await expect(cardOf(page, title).getByText(text, { exact: true })).toBeVisible();
});

When('I click the card {string}', async ({ page }, title) => {
  await cardOf(page, title).click();
  await expect(cardOf(page, title)).toBeFocused();
});

// ---- Board: drag and drop ----
When(/^I drag the card (.+) above the card (.+)$/, async ({ page }, title, other) => {
  await cardOf(page, title).dragTo(cardOf(page, other), { targetPosition: { x: 20, y: 5 } });
});

// The column heading is not between cards, so dropping there means the bottom.
When(/^I drag the card (.+) to the column (.+)$/, async ({ page }, title, heading) => {
  await cardOf(page, title).dragTo(columnOf(page, heading).locator('h3'));
});

When(/^I drag the card (.+) outside the columns$/, async ({ page }, title) => {
  await cardOf(page, title).dragTo(page.locator('#board-heading'));
});

When(/^I press (\S+) on the card (.+)$/, async ({ page }, key, title) => {
  await cardOf(page, title).press(key);
  await expect(cardOf(page, title)).toBeFocused();
});

When('I reload the page', async ({ page }) => {
  await page.reload();
});

const secondTabs = new WeakMap();

Given('the application is also open in a second browser tab on the Board view', async ({ page, context }) => {
  const other = await context.newPage();
  await other.goto('/index.html');
  await other.getByRole('button', { name: 'Board', exact: true }).click();
  secondTabs.set(page, other);
});

Then('in the second tab the column {string} contains only the tasks {string}', async ({ page }, heading, titles) => {
  await expect(columnOf(secondTabs.get(page), heading).locator('.card .task-title')).toHaveText(titles.split(', '), { timeout: 15000 });
});

// ---- View ----
When('I open the task list', async ({ page }) => {
  await expect(page.locator('#task-list')).toBeVisible();
});

When('I open the task {string}', async ({ page }, title) => {
  await rowOf(page, title).getByRole('button', { name: title, exact: true }).click();
});

// ---- Update ----
When('I edit the task {string} and change it to:', async ({ page }, title, table) => {
  const row = table.hashes()[0];
  await openEdit(page, title);
  await fillForm(page, row);
  await submit(page);
});

When('I edit the task {string} and clear the title', async ({ page }, title) => {
  await openEdit(page, title);
  await page.getByLabel('Title').fill('');
  await submit(page);
});

When(
  'I edit the task {string}, change the title to {string} and cancel',
  async ({ page }, title, newTitle) => {
    await openEdit(page, title);
    await page.getByLabel('Title').fill(newTitle);
    await page.locator('#task-dialog').getByRole('button', { name: 'Cancel' }).click();
  },
);

// ---- Delete ----
When('I click delete on the task {string}', async ({ page }, title) => {
  await rowOf(page, title).getByRole('button', { name: `Delete ${title}` }).click();
});

When('I delete the task {string} and confirm', async ({ page }, title) => {
  await rowOf(page, title).getByRole('button', { name: `Delete ${title}` }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
});

When('I delete the task {string} and cancel', async ({ page }, title) => {
  await rowOf(page, title).getByRole('button', { name: `Delete ${title}` }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
});

// ---- Then ----
Then('I see the task pop up titled {string}', async ({ page }, heading) => {
  await expect(page.locator('#task-dialog')).toBeVisible();
  await expect(page.locator('#task-dialog h2')).toHaveText(heading);
});

Then('the task pop up is closed', async ({ page }) => {
  await expect(page.locator('#task-dialog')).not.toBeVisible();
});

Then('the task pop up stays open', async ({ page }) => {
  await expect(page.locator('#task-dialog')).toBeVisible();
});

Then('the title field shows {string}', async ({ page }, value) => {
  await expect(page.getByLabel('Title')).toHaveValue(value);
});

Then('the task {string} is saved', async ({ page, request }, title) => {
  await expect(rowOf(page, title)).toBeVisible();
  const stored = await apiTasks(request);
  expect(stored.map((t) => t.title)).toContain(title);
});

Then('the task has start date {string}', async ({ page }, value) => {
  await expect(page.locator('#task-details')).toContainText(value);
});

Then('the start date field shows {string}', async ({ page }, value) => {
  await expect(page.getByLabel('Start date')).toHaveValue(value);
  await expect(page.getByLabel('Start date')).toBeEditable();
});

When('I set the start date to {string}', async ({ page }, value) => {
  await page.getByLabel('Start date').fill(value);
});

When('I create a task with an empty start date', async ({ page }) => {
  await openNew(page);
  await fillForm(page, { title: 'Write spec', 'start date': '', 'story points': '3' });
  await submit(page);
});

Then('I see the start date error {string}', async ({ page }, message) => {
  await expect(page.locator('#startDate-error')).toHaveText(message);
});

Then('the due date field shows {string}', async ({ page }, value) => {
  await expect(page.getByLabel('Due date')).toHaveValue(value);
});

Then('the task has due date {string}', async ({ page }, value) => {
  await expect(page.locator('#task-details')).toContainText(value);
});

Then('the task has no due date', async ({ page }) => {
  await expect(page.locator('#task-details')).toContainText('No due date');
});

Then('the task has story points {string}', async ({ page }, value) => {
  await expect(page.locator('#task-details')).toContainText(value);
});

Then('I see the warning {string}', async ({ page }, message) => {
  await expect(page.getByRole('alertdialog')).toContainText(message);
});

Then('the task has description {string}', async ({ page }, value) => {
  await expect(page.locator('#task-details')).toContainText(value);
});

Then('the task has status {string}', async ({ page }, value) => {
  await expect(page.locator('#task-details .badge')).toHaveText(value);
});

Then('the task is not saved', async ({ page, request }) => {
  const stored = await apiTasks(request);
  expect(stored).toHaveLength(0);
});

Then('the changes are not saved', async ({ page, request }) => {
  await expect(page.getByRole('button', { name: 'Save changes' })).toBeVisible();
  const stored = await apiTasks(request);
  expect(stored.map((t) => t.title)).not.toContain('');
});

Then('I see the error {string}', async ({ page }, message) => {
  await expect(page.locator('#title-error')).toHaveText(message);
});

Then('I see the due date error {string}', async ({ page }, message) => {
  await expect(page.locator('#dueDate-error')).toHaveText(message);
});

Then('I see the tasks {string} and {string}', async ({ page }, a, b) => {
  await expect(rowOf(page, a)).toBeVisible();
  await expect(rowOf(page, b)).toBeVisible();
});

Then('I see the title {string}', async ({ page }, value) => {
  await expect(page.locator('#task-details dd').nth(0)).toHaveText(value);
});

Then('I see the start date {string}', async ({ page }, value) => {
  await expect(page.locator('#task-details dd').nth(1)).toHaveText(value);
});

Then('I see the due date {string}', async ({ page }, value) => {
  await expect(page.locator('#task-details dd').nth(2)).toHaveText(value);
});

Then('I see the description {string}', async ({ page }, value) => {
  await expect(page.locator('#task-details dd').nth(3)).toHaveText(value);
});

Then('I see the status {string}', async ({ page }, value) => {
  await expect(page.locator('#task-details dd').nth(4)).toHaveText(value);
});

Then('I see the story points {string}', async ({ page }, value) => {
  await expect(page.locator('#task-details dd').nth(5)).toHaveText(value);
});

Then('I see the delete confirmation for the task {string}', async ({ page }, title) => {
  await expect(page.getByRole('alertdialog')).toHaveText(new RegExp(`Delete task "${title}"\\?`));
});

Then('the task {string} still appears in the task list', async ({ page }, title) => {
  await expect(rowOf(page, title)).toBeVisible();
});

Then('the task {string} shows story points {string} in the list', async ({ page }, title, value) => {
  await expect(rowOf(page, title).locator('.badge.points')).toHaveText(`${value} pts`);
  await expect(rowOf(page, title).getByLabel(`${value} story points`)).toBeVisible();
});

Then('the task {string} no longer appears in the task list', async ({ page }, title) => {
  await expect(rowOf(page, title)).toHaveCount(0);
});

Then('the task {string} keeps its original data', async ({ page, request }, title) => {
  await expect(rowOf(page, title)).toBeVisible();
  const stored = await apiTasks(request);
  expect(stored.find((t) => t.title === title)).toBeTruthy();
});

// ---- REST API ----
Given('the task API is running with no tasks', async ({ request }) => {
  await clearTasks(request);
  expect(await apiTasks(request)).toHaveLength(0);
});

function taskBody(row) {
  return {
    title: row.title,
    startDate: row.startDate,
    dueDate: row.dueDate,
    description: row.description,
    status: row.status,
    storyPoints: row.storyPoints === '' ? '' : Number(row.storyPoints),
  };
}

async function send(ctx, request, method, url, options) {
  ctx.response = await request.fetch(url, { method, ...options });
  const text = await ctx.response.text();
  ctx.text = text;
  try { ctx.body = JSON.parse(text); } catch { ctx.body = null; }
}

Given('these tasks exist:', async ({ request, ctx }, table) => {
  for (const row of table.hashes()) {
    const data = taskBody(row);
    const res = await request.post('/api/tasks', { data });
    expect(res.status()).toBe(201);
    ctx.ids[row.title] = (await res.json()).id;
    ctx.created[row.title] = data;
  }
});

When('I request the page {string}', async ({ request, ctx }, url) => {
  await send(ctx, request, 'GET', url);
});

When('I request the path {string}', async ({ request, ctx }, url) => {
  await send(ctx, request, 'GET', url);
});

When(/^I send (GET|DELETE) (\/\S*)$/, async ({ request, ctx }, method, url) => {
  await send(ctx, request, method, url);
});

When(/^I send (POST|PUT) (\/\S+) with the following task:$/, async ({ request, ctx }, method, url, table) => {
  await send(ctx, request, method, url, { data: taskBody(table.hashes()[0]) });
});

When(/^I send POST \/api\/tasks with the body "(.*)"$/, async ({ request, ctx }, raw) => {
  await send(ctx, request, 'POST', '/api/tasks', { data: raw, headers: { 'content-type': 'application/json' } });
});

When('I send GET for the task {string}', async ({ request, ctx }, title) => {
  await send(ctx, request, 'GET', `/api/tasks/${ctx.ids[title]}`);
});

When('I send PUT for the task {string} with the following task:', async ({ request, ctx }, title, table) => {
  await send(ctx, request, 'PUT', `/api/tasks/${ctx.ids[title]}`, { data: taskBody(table.hashes()[0]) });
});

When('I send DELETE for the task {string}', async ({ request, ctx }, title) => {
  await send(ctx, request, 'DELETE', `/api/tasks/${ctx.ids[title]}`);
});

When(/^I send POST move for the task "(.*)" with status "(.*)" and index (\d+)$/, async ({ request, ctx }, title, status, index) => {
  await send(ctx, request, 'POST', `/api/tasks/${ctx.ids[title]}/move`, { data: { status, index: Number(index) } });
});

Then('the response status is {int}', async ({ ctx }, status) => {
  expect(ctx.response.status()).toBe(status);
});

Then('the response is an HTML page', async ({ ctx }) => {
  expect(ctx.response.headers()['content-type']).toContain('text/html');
  expect(ctx.text).toContain('<title>');
});

Then('the OpenAPI document lists these operations:', async ({ ctx }, table) => {
  const doc = parseYaml(ctx.text);
  expect(doc.openapi).toMatch(/^3\./);
  for (const { method, path } of table.hashes()) {
    expect(doc.paths[path], `${method} ${path}`).toBeTruthy();
    expect(doc.paths[path][method], `${method} ${path}`).toBeTruthy();
  }
});

Then('the response task has an id', async ({ ctx }) => {
  expect(ctx.body.id).toMatch(/^[0-9a-f-]{36}$/);
});

Then('the response task has these values:', async ({ ctx }, table) => {
  expect(ctx.body).toMatchObject(taskBody(table.hashes()[0]));
});

Then('the response task has due date {string}', async ({ ctx }, value) => {
  expect(ctx.body.dueDate).toBe(value);
});

Then('the response task has status {string}', async ({ ctx }, value) => {
  expect(ctx.body.status).toBe(value);
});

Then('the response error for {string} is {string}', async ({ ctx }, field, message) => {
  expect(ctx.body.errors[field]).toBe(message);
});

Then('there is/are {int} task(s)', async ({ request }, count) => {
  expect(await apiTasks(request)).toHaveLength(count);
});

Then('the response lists these titles in order: {string}', async ({ ctx }, titles) => {
  expect(ctx.body.map((t) => t.title)).toEqual(titles ? titles.split(', ') : []);
});

Then('the status {string} lists the tasks in order: {string}', async ({ request }, status, titles) => {
  const rank = (t) => (typeof t.boardOrder === 'number' ? t.boardOrder : Infinity);
  const inStatus = (await apiTasks(request)).filter((t) => t.status === status);
  inStatus.sort((a, b) => (rank(a) === rank(b) ? 0 : rank(a) < rank(b) ? -1 : 1));
  expect(inStatus.map((t) => t.title)).toEqual(titles.split(', '));
});

Then('the task {string} is unchanged', async ({ request, ctx }, title) => {
  const res = await request.get(`/api/tasks/${ctx.ids[title]}`);
  expect(await res.json()).toMatchObject(ctx.created[title]);
});

// ---- REST API: the web application ----
Then('the task list shows {string}', async ({ page }, title) => {
  await expect(rowOf(page, title)).toBeVisible();
});

Then('the API has a task titled {string}', async ({ request }, title) => {
  expect((await apiTasks(request)).map((t) => t.title)).toContain(title);
});

Given('the server does not answer API requests', async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort());
});

Then('I see the server error {string}', async ({ page }, message) => {
  await expect(page.locator('#form-error')).toHaveText(message);
});

// ---- Task dependencies ----
const dependsOnField = (page) => page.getByLabel('Depends on', { exact: true });

Then('the Depends on field is below the Story points field', async ({ page }) => {
  const points = await page.getByLabel('Story points', { exact: true }).boundingBox();
  const depends = await dependsOnField(page).boundingBox();
  expect(depends.y).toBeGreaterThan(points.y + points.height);
});

Then('the Depends on field offers {string} and {string}', async ({ page }, a, b) => {
  await expect(dependsOnField(page).locator('option')).toHaveText([a, b]);
});

Then('the Depends on field shows {string}', async ({ page }, text) => {
  await expect(dependsOnField(page).locator('option:checked')).toHaveText(text);
});

When('I set the due date to {string}', async ({ page }, value) => {
  await page.getByLabel('Due date').fill(value);
});

When('I choose the dependency {string}', async ({ page }, title) => {
  await dependsOnField(page).selectOption({ label: title });
});

When('I leave the start date field', async ({ page }) => {
  await page.getByLabel('Start date').blur();
});

Then('I see the hint {string}', async ({ page }, text) => {
  await expect(page.locator('#dependsOn-hint')).toHaveText(text);
});

When('I create the task {string} that depends on {string}', async ({ page }, title, other) => {
  await openNew(page);
  await fillForm(page, { title, 'story points': '3' });
  await dependsOnField(page).selectOption({ label: other });
  await submit(page);
});

Then('the details show that it depends on {string}', async ({ page }, title) => {
  await expect(page.locator('#task-details dd').nth(6)).toHaveText(title);
});

Then('the details show that it has no dependency', async ({ page }) => {
  await expect(page.locator('#task-details dd').nth(6)).toHaveText('None');
});

When('I change the due date of the task {string} to {string}', async ({ page }, title, value) => {
  await openEdit(page, title);
  await page.getByLabel('Due date').fill(value);
  await submit(page);
  await expect(page.locator('#task-dialog')).not.toBeVisible();
});

When('I change the status of the task {string} to {string}', async ({ page }, title, status) => {
  await openEdit(page, title);
  await page.getByLabel('Status', { exact: true }).selectOption(status);
  await submit(page);
});

Then('the task {string} runs from {string} to {string}', async ({ request }, title, startDate, dueDate) => {
  await expect.poll(async () => (await apiTasks(request)).find((t) => t.title === title)).toMatchObject({ startDate, dueDate });
});

Then('I see the status error {string}', async ({ page }, message) => {
  await expect(page.locator('#status-error')).toHaveText(message);
});

Then('I see the message {string}', async ({ page }, message) => {
  await expect(page.locator('#app-error')).toHaveText(message);
});

const apiBody = (title, startDate, dueDate, dependsOn = '') => ({ title, startDate, dueDate, storyPoints: 3, dependsOn });

async function createThroughApi(ctx, request, body) {
  await send(ctx, request, 'POST', '/api/tasks', { data: body });
  if (ctx.body && ctx.body.id) ctx.ids[body.title] = ctx.body.id;
}

Given('a task {string} created through the API from {string} to {string}', async ({ request, ctx }, title, startDate, dueDate) => {
  ctx.created[title] = apiBody(title, startDate, dueDate);
  await createThroughApi(ctx, request, ctx.created[title]);
});

Given('a task {string} created through the API that depends on {string}', async ({ request, ctx }, title, other) => {
  await createThroughApi(ctx, request, apiBody(title, '2026-12-20', '2026-12-21', ctx.ids[other]));
  expect(ctx.response.status()).toBe(201);
});

When('I create through the API a task from {string} to {string} that depends on {string}', async ({ request, ctx }, startDate, dueDate, other) => {
  await createThroughApi(ctx, request, apiBody('Follow-up', startDate, dueDate, ctx.ids[other]));
});

When('I create through the API a task that depends on an unknown task', async ({ request, ctx }) => {
  await createThroughApi(ctx, request, apiBody('Follow-up', '2026-12-10', '', '00000000-0000-4000-8000-000000000000'));
});

When('I make {string} depend on {string} through the API', async ({ request, ctx }, title, other) => {
  await send(ctx, request, 'PUT', `/api/tasks/${ctx.ids[title]}`, { data: { ...ctx.created[title], dependsOn: ctx.ids[other] } });
});

Then('the returned task runs from {string} to {string}', async ({ ctx }, startDate, dueDate) => {
  expect(ctx.body).toMatchObject({ startDate, dueDate });
});

Then('the response has the error {string} for {string}', async ({ ctx }, message, field) => {
  expect(ctx.body.errors[field]).toBe(message);
});

// ---- Gantt ----
const ganttBar = (page, title) => page.locator('#gantt .gantt-item', { has: page.getByText(title, { exact: true }) }).locator('.gantt-bar');
const ganttItem = (page, title) => page.locator('#gantt .gantt-item', { has: page.getByText(title, { exact: true }) });

async function taskByTitle(request, title) {
  return (await apiTasks(request)).find((t) => t.title === title);
}

async function arrow(page, request, from, to) {
  const a = await taskByTitle(request, from);
  const b = await taskByTitle(request, to);
  return page.locator(`#gantt .gantt-arrow[data-from="${a.id}"][data-to="${b.id}"]`);
}

async function centre(locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function dragBetween(page, from, to) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
}

async function dragByDays(page, locator, days) {
  const from = await centre(locator);
  await dragBetween(page, from, { x: from.x + days * 32, y: from.y });
}

Then('the Gantt chart lists the tasks in order {string}', async ({ page }, titles) => {
  await expect(page.locator('#gantt .gantt-names li')).toHaveText(titles.split(', '));
});

Then('the Gantt view shows the text {string}', async ({ page }, text) => {
  await expect(page.locator('#gantt').getByText(text, { exact: true })).toBeVisible();
});

Then('the Gantt bar of {string} runs from {string} to {string}', async ({ page }, title, from, to) => {
  // Longer than the app's 5 s refresh, which is how a change made elsewhere arrives.
  await expect(ganttBar(page, title)).toHaveAttribute('data-start', from, { timeout: 8000 });
  await expect(ganttBar(page, title)).toHaveAttribute('data-end', to);
});

Then('the timeline runs from {string} to {string}', async ({ page }, from, to) => {
  await expect(page.locator('#gantt .gantt-scroll')).toHaveAttribute('data-from', from);
  await expect(page.locator('#gantt .gantt-scroll')).toHaveAttribute('data-to', to);
});

Then('today is marked in the timeline', async ({ page }) => {
  await expect(page.locator('#gantt .gantt-today')).toHaveAttribute('data-date', '2026-12-16');
});

Then('the chart has an arrow from {string} to {string}', async ({ page, request }, from, to) => {
  await expect(await arrow(page, request, from, to)).toHaveCount(1);
});

Then('the chart has {int} arrow(s)', async ({ page }, count) => {
  await expect(page.locator('#gantt .gantt-bar').first()).toBeVisible();
  await expect(page.locator('#gantt .gantt-arrow')).toHaveCount(count);
});

Then('the Gantt bar of {string} is described as depending on {string}', async ({ page }, title, other) => {
  await expect(ganttBar(page, title)).toHaveAttribute('aria-label', new RegExp(`depends on ${other}$`));
});

Then('the Gantt bar of {string} has the {string} colour', async ({ page }, title, status) => {
  await expect(ganttBar(page, title)).toHaveClass(new RegExp(`\\b${STATUS_COLOURS[status].cls}\\b`));
  await expect(ganttBar(page, title)).toHaveCSS('background-color', STATUS_COLOURS[status].bg);
});

When('I click the Gantt bar of {string}', async ({ page }, title) => {
  await ganttBar(page, title).click();
});

When('I double click the Gantt bar of {string}', async ({ page }, title) => {
  await ganttBar(page, title).dblclick();
});

When('the due date of the task {string} is changed to {string} elsewhere', async ({ request }, title, dueDate) => {
  const task = await taskByTitle(request, title);
  const res = await request.put(`/api/tasks/${task.id}`, { data: { ...task, dueDate } });
  expect(res.status()).toBe(200);
});

When('I drag the Gantt bar of {string} by {int} days', async ({ page }, title, days) => {
  await dragByDays(page, ganttBar(page, title), days);
});

When(/^I drag the (start|end) of the Gantt bar of "(.*)" by (-?\d+) days$/, async ({ page }, edge, title, days) => {
  await dragByDays(page, ganttItem(page, title).locator(`.gantt-handle.${edge}`), Number(days));
});

When('I drag the link handle of {string} onto the Gantt bar of {string}', async ({ page }, from, to) => {
  await ganttItem(page, from).hover();
  const start = await centre(ganttItem(page, from).locator('.gantt-link'));
  const box = await ganttBar(page, to).boundingBox();
  await dragBetween(page, start, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
});

When(/^I press (\S+) on the Gantt bar of "(.*)"$/, async ({ page }, key, title) => {
  await ganttBar(page, title).press(key);
});

When('I click the arrow from {string} to {string}', async ({ page, request }, from, to) => {
  const line = (await arrow(page, request, from, to)).locator('.hit');
  await expect(line).toHaveCount(1);
  // The middle of the bounding box is not on the line: find a point of the line that is uncovered.
  const point = await line.evaluate((path) => {
    path.closest('.gantt-arrow').scrollIntoView({ block: 'nearest', inline: 'nearest' });
    for (let at = 0; at <= path.getTotalLength(); at += 2) {
      const p = path.getPointAtLength(at).matrixTransform(path.getScreenCTM());
      if (document.elementFromPoint(p.x, p.y) === path) return { x: p.x, y: p.y };
    }
    return null;
  });
  expect(point).not.toBeNull();
  await page.mouse.click(point.x, point.y);
});

When('I confirm removing the dependency', async ({ page }) => {
  await page.locator('#unlink-dialog').getByRole('button', { name: 'Remove' }).click();
});

When('I cancel removing the dependency', async ({ page }) => {
  await page.locator('#unlink-dialog').getByRole('button', { name: 'Cancel' }).click();
});

When('I click Edit in the task details', async ({ page }) => {
  await page.locator('#task-details').getByRole('button', { name: 'Edit' }).click();
});

When('I change the status to {string} and save', async ({ page }, status) => {
  await page.getByLabel('Status', { exact: true }).selectOption(status);
  await submit(page);
});

When('I save the task', async ({ page }) => {
  await submit(page);
  await expect(page.locator('#task-dialog')).toBeHidden();
});

Then('the task {string} is stored as depending on {string}', async ({ request }, title, other) => {
  await expect.poll(async () => (await taskByTitle(request, title)).dependsOn).toBe((await taskByTitle(request, other)).id);
});

Then('the task {string} is stored with no dependency', async ({ request }, title) => {
  await expect.poll(async () => (await taskByTitle(request, title)).dependsOn).toBe('');
});

Then('the task {string} is stored with status {string}', async ({ request }, title, status) => {
  await expect.poll(async () => (await taskByTitle(request, title)).status).toBe(status);
});
