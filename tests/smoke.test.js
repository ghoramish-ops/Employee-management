'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../server');

let server;
let baseUrl;
let csrfToken;
let csrfCookie;

function req(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(path, baseUrl);
    const payload = body !== null ? JSON.stringify(body) : null;
    const opts = {
      hostname: u.hostname,
      port: u.port,
      path: u.pathname + u.search,
      method,
      headers: {
        ...headers,
        ...(payload !== null ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {})
      }
    };
    const r = http.request(opts, (res) => {
      let raw = '';
      res.on('data', (c) => { raw += c; });
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(raw); } catch (_) {}
        resolve({ status: res.statusCode, headers: res.headers, raw, json });
      });
    });
    r.on('error', reject);
    if (payload !== null) r.write(payload);
    r.end();
  });
}

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
  const tok = await req('GET', '/api/csrf-token');
  csrfToken = tok.json.csrfToken;
  const setCookie = String(tok.headers['set-cookie'] || '');
  csrfCookie = setCookie.split(';')[0];
});

test.after(() => {
  if (server) server.close();
});

test('health endpoint reports loginRequired false', async () => {
  const res = await req('GET', '/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.json.status, 'ok');
  assert.equal(res.json.loginRequired, false);
});

test('security headers and CSP are present', async () => {
  const res = await req('GET', '/dashboard');
  assert.equal(res.status, 200);
  assert.ok(res.headers['content-security-policy']);
  assert.equal(res.headers['x-content-type-options'], 'nosniff');
  assert.equal(res.headers['x-frame-options'], 'DENY');
});

test('no login, registration, or password markup exists in index.html', async () => {
  const res = await req('GET', '/dashboard');
  assert.equal(res.status, 200);
  assert.equal(/type=["']password["']/i.test(res.raw), false);
  assert.equal(/sign[\s-]?in|log[\s-]?in|register/i.test(res.raw.replace(/login-free/gi, '')), false);
});

test('mutating request without CSRF token is rejected with 403', async () => {
  const res = await req('POST', '/api/employees', { name: 'Bad Req' });
  assert.equal(res.status, 403);
});

test('employee validation returns 400 with field errors', async () => {
  const res = await req('POST', '/api/employees', { name: 'A', email: 'invalid' }, {
    'x-csrf-token': csrfToken,
    Cookie: csrfCookie
  });
  assert.equal(res.status, 400);
  assert.ok(res.json.errors.name);
  assert.ok(res.json.errors.email);
});

test('employee CRUD create, read, update, delete persists in SQLite', async () => {
  const headers = { 'x-csrf-token': csrfToken, Cookie: csrfCookie };
  const uniqueEmail = `smoke-${Date.now()}@fernhill.studio`;
  const created = await req('POST', '/api/employees', {
    name: 'Smoke Test User',
    title: 'QA Engineer',
    team: 'Engineering',
    location: 'Fernhill',
    email: uniqueEmail,
    status: 'Working'
  }, headers);
  assert.equal(created.status, 201);
  const id = created.json.id;
  assert.ok(id > 0);

  const fetched = await req('GET', `/api/employees/${id}`);
  assert.equal(fetched.status, 200);
  assert.equal(fetched.json.email, uniqueEmail);

  const updated = await req('PATCH', `/api/employees/${id}`, { title: 'Senior QA Engineer' }, headers);
  assert.equal(updated.status, 200);
  assert.equal(updated.json.title, 'Senior QA Engineer');

  const deleted = await req('DELETE', `/api/employees/${id}`, null, headers);
  assert.equal(deleted.status, 200);
  assert.equal(deleted.json.deleted, true);
});

test('attendance rejects impossible calendar dates with 400', async () => {
  const res = await req('GET', '/api/attendance?date=2026-99-99');
  assert.equal(res.status, 400);
});

test('project tracked hours stay in sync when time entries are created, edited, and deleted', async () => {
  const headers = { 'x-csrf-token': csrfToken, Cookie: csrfCookie };
  const suffix = Date.now();
  const employee = await req('POST', '/api/employees', {
    name: 'Hours QA User', title: 'QA Engineer', team: 'Engineering',
    email: `hours-${suffix}@fernhill.studio`, status: 'Working'
  }, headers);
  assert.equal(employee.status, 201);
  const project = await req('POST', '/api/projects', {
    name: `Hours QA Project ${suffix}`, client: 'QA Client', budget_hours: 100
  }, headers);
  assert.equal(project.status, 201);
  const entry = await req('POST', '/api/time', {
    employee_id: employee.json.id, project_id: project.json.id,
    task_title: 'Tracked hours regression test', entry_date: '2026-12-30',
    start_time: '09:00', duration_minutes: 60, category: 'Productive', status: 'Draft'
  }, headers);
  assert.equal(entry.status, 201);
  let storedProject = await req('GET', `/api/projects/${project.json.id}`);
  assert.equal(storedProject.json.tracked_hours, 1);
  const edited = await req('PATCH', `/api/time/${entry.json.id}`, { duration_minutes: 30 }, headers);
  assert.equal(edited.status, 200);
  storedProject = await req('GET', `/api/projects/${project.json.id}`);
  assert.equal(storedProject.json.tracked_hours, 0.5);
  const deleted = await req('DELETE', `/api/time/${entry.json.id}`, null, headers);
  assert.equal(deleted.status, 200);
  storedProject = await req('GET', `/api/projects/${project.json.id}`);
  assert.equal(storedProject.json.tracked_hours, 0);
  await req('DELETE', `/api/projects/${project.json.id}`, null, headers);
  await req('DELETE', `/api/employees/${employee.json.id}`, null, headers);
});

test('starting a second timer finalizes the first timer instead of losing its work', async () => {
  const headers = { 'x-csrf-token': csrfToken, Cookie: csrfCookie };
  const suffix = Date.now();
  const employee = await req('POST', '/api/employees', {
    name: 'Timer QA User', title: 'QA Engineer', team: 'Engineering',
    email: `timer-${suffix}@fernhill.studio`, status: 'Working'
  }, headers);
  assert.equal(employee.status, 201);
  const project = await req('POST', '/api/projects', {
    name: `Timer QA Project ${suffix}`, client: 'QA Client', budget_hours: 10
  }, headers);
  assert.equal(project.status, 201);
  const missingEmployee = await req('POST', '/api/time/timer/start', { task_title: 'No employee' }, headers);
  assert.equal(missingEmployee.status, 400);
  const first = await req('POST', '/api/time/timer/start', {
    employee_id: employee.json.id, project_id: project.json.id, task_title: `Timer first ${suffix}`
  }, headers);
  assert.equal(first.status, 201);
  const second = await req('POST', '/api/time/timer/start', {
    employee_id: employee.json.id, task_title: `Timer second ${suffix}`
  }, headers);
  assert.equal(second.status, 201);
  const logged = await req('GET', `/api/time?q=Timer%20first%20${suffix}`);
  assert.equal(logged.status, 200);
  assert.equal(logged.json.items.length, 1);
  assert.match(logged.json.items[0].start_time, /^\\d{2}:\\d{2}$/);
  const tracked = await req('GET', `/api/projects/${project.json.id}`);
  assert.ok(tracked.json.tracked_hours > 0);
  const stopped = await req('POST', '/api/time/timer/stop', {}, headers);
  assert.equal(stopped.status, 200);
  assert.match(stopped.json.entry.start_time, /^\\d{2}:\\d{2}$/);
  const allEntries = await req('GET', `/api/time?q=Timer%20${suffix}`);
  for (const item of allEntries.json.items) await req('DELETE', `/api/time/${item.id}`, null, headers);
  await req('DELETE', `/api/projects/${project.json.id}`, null, headers);
  await req('DELETE', `/api/employees/${employee.json.id}`, null, headers);
});

test('time entries search, sort, pagination, and CSV export work', async () => {
  const list = await req('GET', '/api/time?page=1&limit=5&sort=duration_minutes&order=desc');
  assert.equal(list.status, 200);
  assert.ok(list.json.items.length > 0 && list.json.items.length <= 5);
  assert.ok(list.json.total >= list.json.items.length);

  const csv = await req('GET', '/api/reports/export?dataset=time_entries&format=csv');
  assert.equal(csv.status, 200);
  assert.ok(csv.raw.includes('Employee,Project,Task'));
});
