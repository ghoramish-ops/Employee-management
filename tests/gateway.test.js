'use strict';

const { after, before, test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const net = require('node:net');

const root = path.resolve(__dirname, '..');
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'horalo-gateway-'));
const username = 'gateway-test';
const password = 'gateway-test-password-strong';
const auth = 'Basic ' + Buffer.from(username + ':' + password).toString('base64');
const children = new Map();
const ports = {};

function freePort() {
  return new Promise((resolve, reject) => {
    const listener = net.createServer();
    listener.once('error', reject);
    listener.listen(0, '127.0.0.1', () => {
      const address = listener.address();
      listener.close((error) => error ? reject(error) : resolve(address.port));
    });
  });
}

function start(service) {
  const child = spawn(process.execPath, ['scripts/run-service.js', service], {
    cwd: root,
    env: {
      ...process.env,
      NODE_ENV: 'test',
      DATA_DIR: dataDir,
      ACCESS_USERNAME: username,
      ACCESS_PASSWORD: password,
      GATEWAY_HOST: '127.0.0.1',
      EMPLOYEE_PORT: String(ports.employee),
      INVENTORY_PORT: String(ports.inventory),
      GATEWAY_PORT: String(ports.gateway)
    },
    stdio: ['ignore', 'ignore', 'pipe']
  });
  let stderr = '';
  child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
  children.set(service, { child, getStderr: () => stderr });
  return child;
}

async function stop(service) {
  const entry = children.get(service);
  if (!entry) return;
  const { child } = entry;
  if (child.exitCode === null && child.signalCode === null) {
    child.kill('SIGTERM');
    await Promise.race([
      new Promise((resolve) => child.once('exit', resolve)),
      new Promise((resolve) => setTimeout(resolve, 5000))
    ]);
  }
  children.delete(service);
}

async function waitFor(url, headers = {}) {
  const deadline = Date.now() + 20000;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { headers });
      if (response.status < 500) return response;
    } catch (error) { lastError = error; }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  const errors = [...children.values()].map((entry) => entry.getStderr()).join('\n');
  throw new Error('Service did not become ready: ' + url + '; ' + (lastError || '') + '\n' + errors);
}

const gateway = () => `http://127.0.0.1:${ports.gateway}`;
const employeeHeaders = () => ({ Authorization: auth });

async function getEmployeeToken() {
  const response = await fetch(gateway() + '/employee/api/csrf-token', { headers: employeeHeaders() });
  assert.equal(response.status, 200);
  const data = await response.json();
  const setCookie = response.headers.get('set-cookie') || '';
  assert.match(setCookie, /Path=\/employee/i);
  return { token: data.csrfToken, cookie: setCookie.split(';')[0] };
}

async function getInventoryToken() {
  const response = await fetch(gateway() + '/inventory/api/csrf-token');
  assert.equal(response.status, 200);
  const data = await response.json();
  const setCookie = response.headers.get('set-cookie') || '';
  assert.match(setCookie, /Path=\/inventory/i);
  return { token: data.csrfToken, cookie: setCookie.split(';')[0] };
}

function jsonHeaders(cookie, token, withAuth) {
  return {
    'Content-Type': 'application/json',
    Cookie: cookie,
    'X-CSRF-Token': token,
    ...(withAuth ? employeeHeaders() : {})
  };
}

before(async () => {
  ports.employee = await freePort();
  ports.inventory = await freePort();
  ports.gateway = await freePort();
  if (new Set(Object.values(ports)).size !== 3) throw new Error('Test port collision.');

  start('employee');
  start('inventory');
  start('gateway');

  await waitFor(gateway() + '/gateway/health', employeeHeaders());
});

after(async () => {
  await Promise.all(['gateway', 'inventory', 'employee'].map(stop));
  fs.rmSync(dataDir, { recursive: true, force: true });
});

test('gateway rejects identical employee and inventory database files', () => {
  const sharedPath = path.join(dataDir, 'same-database.sqlite');
  const result = spawnSync(process.execPath, ['gateway/server.js'], {
    cwd: root,
    env: {
      ...process.env,
      GATEWAY_PORT: String(ports.gateway),
      EMPLOYEE_PORT: String(ports.employee),
      INVENTORY_PORT: String(ports.inventory),
      DATA_DIR: dataDir,
      EMPLOYEE_DB_PATH: sharedPath,
      INVENTORY_DB_PATH: sharedPath
    },
    encoding: 'utf8'
  });
  assert.notEqual(result.status, 0);
  assert.match((result.stderr || '') + (result.stdout || ''), /resolve to the same file/);
});

test('gateway health aggregates both private upstream health endpoints', async () => {
  const response = await fetch(gateway() + '/gateway/health', { headers: employeeHeaders() });
  assert.equal(response.status, 200);
  const health = await response.json();
  assert.equal(health.status, 'ok');
  assert.equal(health.employee.status, 200);
  assert.equal(health.inventory.status, 200);
});

test('employee Basic auth and CSRF are preserved while inventory remains unauthenticated', async () => {
  assert.equal((await fetch(gateway() + '/employee/api/health')).status, 401);
  assert.equal((await fetch(gateway() + '/employee/api/health', { headers: employeeHeaders() })).status, 200);
  assert.equal((await fetch(gateway() + '/inventory/api/health')).status, 200);

  const denied = await fetch(gateway() + '/employee/api/employees', { headers: employeeHeaders() });
  assert.equal(denied.status, 200);
  const badEmployeeMutation = await fetch(gateway() + '/employee/api/employees', {
    method: 'POST',
    headers: { ...employeeHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'CSRF check', title: 'Test', team: 'QA', email: 'csrf-check@example.test' })
  });
  assert.equal(badEmployeeMutation.status, 403);

  const badInventoryMutation = await fetch(gateway() + '/inventory/api/categories', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'No token category' })
  });
  assert.equal(badInventoryMutation.status, 403);
});

test('employee CRUD and inventory CRUD stay in their own API namespaces', async () => {
  const employeeCsrf = await getEmployeeToken();
  const createEmployee = await fetch(gateway() + '/employee/api/employees', {
    method: 'POST',
    headers: jsonHeaders(employeeCsrf.cookie, employeeCsrf.token, true),
    body: JSON.stringify({
      name: 'Gateway Test Employee',
      title: 'Integration Engineer',
      team: 'Platform',
      location: 'Dhaka',
      email: 'gateway.employee@example.test',
      phone: '01700000000'
    })
  });
  assert.equal(createEmployee.status, 201);
  const employee = await createEmployee.json();
  const updateEmployee = await fetch(gateway() + '/employee/api/employees/' + employee.id, {
    method: 'PATCH',
    headers: jsonHeaders(employeeCsrf.cookie, employeeCsrf.token, true),
    body: JSON.stringify({ name: 'Gateway Test Employee Updated' })
  });
  assert.equal(updateEmployee.status, 200);
  assert.equal((await updateEmployee.json()).name, 'Gateway Test Employee Updated');

  const inventoryCsrf = await getInventoryToken();
  const productsResponse = await fetch(gateway() + '/inventory/api/products');
  assert.equal(productsResponse.status, 200);
  const products = await productsResponse.json();
  assert.ok(products.rows.length > 0, 'inventory fixtures should seed products');
  const sample = products.rows[0];
  const sku = 'GW-' + Date.now().toString(36).toUpperCase();
  const createProduct = await fetch(gateway() + '/inventory/api/products', {
    method: 'POST',
    headers: jsonHeaders(inventoryCsrf.cookie, inventoryCsrf.token, false),
    body: JSON.stringify({
      sku,
      name: 'Gateway Test Product',
      category_id: sample.category_id,
      brand_id: sample.brand_id,
      supplier_id: sample.supplier_id,
      cost_price: sample.cost_price,
      retail_price: sample.retail_price,
      reorder_point: 2,
      initial_qty: 1
    })
  });
  assert.equal(createProduct.status, 201);
  const createdProduct = await createProduct.json();
  const updateProduct = await fetch(gateway() + '/inventory/api/products/' + createdProduct.id, {
    method: 'PATCH',
    headers: jsonHeaders(inventoryCsrf.cookie, inventoryCsrf.token, false),
    body: JSON.stringify({ name: 'Gateway Test Product Updated' })
  });
  assert.equal(updateProduct.status, 200);

  const after = await (await fetch(gateway() + '/inventory/api/products')).json();
  assert.ok(after.rows.some((row) => row.id === createdProduct.id && row.name === 'Gateway Test Product Updated'));

  const employeeDb = new DatabaseSync(path.join(dataDir, 'employee.db'));
  const inventoryDb = new DatabaseSync(path.join(dataDir, 'inventory.db'));
  try {
    const employeeRow = employeeDb.prepare('SELECT name FROM employees WHERE email = ?').get('gateway.employee@example.test');
    assert.equal(employeeRow.name, 'Gateway Test Employee Updated');
    const inventoryRow = inventoryDb.prepare('SELECT name FROM products WHERE sku = ?').get(sku);
    assert.equal(inventoryRow.name, 'Gateway Test Product Updated');
    assert.equal(employeeDb.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name='products'").get().n, 0);
    assert.equal(inventoryDb.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name='employees'").get().n, 0);
  } finally {
    employeeDb.close();
    inventoryDb.close();
  }

  const deleteEmployee = await fetch(gateway() + '/employee/api/employees/' + employee.id, {
    method: 'DELETE',
    headers: jsonHeaders(employeeCsrf.cookie, employeeCsrf.token, true)
  });
  assert.equal(deleteEmployee.status, 200);

  await stop('inventory');
  start('inventory');
  await waitFor(gateway() + '/inventory/api/health');
  const persisted = await (await fetch(gateway() + '/inventory/api/products')).json();
  assert.ok(persisted.rows.some((row) => row.sku === sku && row.name === 'Gateway Test Product Updated'));
  const deleteProduct = await fetch(gateway() + '/inventory/api/products/' + createdProduct.id, {
    method: 'DELETE',
    headers: jsonHeaders(inventoryCsrf.cookie, inventoryCsrf.token, false)
  });
  assert.equal(deleteProduct.status, 200);
});

test('dashboard payloads remain distinct and front-end paths are scoped by the gateway', async () => {
  const employee = await fetch(gateway() + '/employee/api/dashboard', { headers: employeeHeaders() });
  const inventory = await fetch(gateway() + '/inventory/api/dashboard');
  assert.equal(employee.status, 200);
  assert.equal(inventory.status, 200);
  const employeePayload = await employee.json();
  const inventoryPayload = await inventory.json();
  assert.notDeepEqual(Object.keys(employeePayload).sort(), Object.keys(inventoryPayload).sort());

  const employeePage = await fetch(gateway() + '/employee/dashboard', { headers: employeeHeaders() });
  const inventoryPage = await fetch(gateway() + '/inventory/dashboard');
  assert.equal(employeePage.status, 200);
  assert.equal(inventoryPage.status, 200);
  const employeeHtml = await employeePage.text();
  const inventoryHtml = await inventoryPage.text();
  assert.match(employeeHtml, /Horalo/);
  assert.match(inventoryHtml, /Stovra/);
  assert.ok(employeeHtml.includes('href="/employee/css/'));
  assert.ok(employeeHtml.includes('src="/employee/js/'));
  assert.ok(inventoryHtml.includes('href="/inventory/css/'));
  assert.ok(inventoryHtml.includes('src="/inventory/js/'));

  const employeeAppJs = await (await fetch(gateway() + '/employee/js/app.js', { headers: employeeHeaders() })).text();
  const inventoryAppJs = await (await fetch(gateway() + '/inventory/js/app.js')).text();
  assert.ok(employeeAppJs.includes("window.history.pushState({}, '', '/employee' + target)"));
  assert.ok(inventoryAppJs.includes("window.history.pushState({}, '', '/inventory' + normalized)"));
  assert.ok(employeeAppJs.includes("window.location.pathname.replace(/^\\/employee/, '')"));
  assert.ok(inventoryAppJs.includes("window.location.pathname.replace(/^\\/inventory/, '')"));

  const employeeApiJs = await (await fetch(gateway() + '/employee/js/api.js', { headers: employeeHeaders() })).text();
  const inventoryApiJs = await (await fetch(gateway() + '/inventory/js/api.js')).text();
  assert.match(employeeApiJs, /\/employee\/api\/csrf-token/);
  assert.match(inventoryApiJs, /\/inventory\/api\/csrf-token/);
});
