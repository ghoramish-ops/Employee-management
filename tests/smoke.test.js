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

test('time entries search, sort, pagination, and CSV export work', async () => {
  const list = await req('GET', '/api/time?page=1&limit=5&sort=duration_minutes&order=desc');
  assert.equal(list.status, 200);
  assert.ok(list.json.items.length > 0 && list.json.items.length <= 5);
  assert.ok(list.json.total >= list.json.items.length);

  const csv = await req('GET', '/api/reports/export?dataset=time_entries&format=csv');
  assert.equal(csv.status, 200);
  assert.ok(csv.raw.includes('Employee,Project,Task'));
});
