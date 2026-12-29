'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const net = require('node:net');

const root = path.resolve(__dirname, '..');
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'horalo-dev-smoke-'));
const username = 'dev-smoke';
const password = 'dev-smoke-password-strong';
const auth = 'Basic ' + Buffer.from(username + ':' + password).toString('base64');

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      server.close((error) => error ? reject(error) : resolve(port));
    });
  });
}

async function waitFor(url, headers) {
  const deadline = Date.now() + 30000;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { headers });
      if (response.status < 500) return response;
    } catch (error) { lastError = error; }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('npm run dev did not expose ' + url + ': ' + lastError);
}

(async () => {
  let child;
  let logs = '';
  try {
    const [employeePort, inventoryPort, gatewayPort] = await Promise.all([freePort(), freePort(), freePort()]);
    const ports = [employeePort, inventoryPort, gatewayPort];
    assert.equal(new Set(ports).size, ports.length, 'ephemeral port collision');
    const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    child = spawn(npm, ['run', 'dev'], {
      cwd: root,
      detached: process.platform !== 'win32',
      env: {
        ...process.env,
        NODE_ENV: 'test',
        DATA_DIR: tempDir,
        ACCESS_USERNAME: username,
        ACCESS_PASSWORD: password,
        GATEWAY_HOST: '127.0.0.1',
        EMPLOYEE_PORT: String(employeePort),
        INVENTORY_PORT: String(inventoryPort),
        GATEWAY_PORT: String(gatewayPort)
      },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    child.stdout.on('data', (chunk) => { logs += chunk.toString(); });
    child.stderr.on('data', (chunk) => { logs += chunk.toString(); });

    const base = 'http://127.0.0.1:' + gatewayPort;
    const health = await waitFor(base + '/gateway/health', { Authorization: auth });
    assert.equal(health.status, 200, 'aggregated health should pass');
    assert.equal((await waitFor(base + '/', {})).status, 200);
    assert.equal((await waitFor(base + '/employee/api/health', { Authorization: auth })).status, 200);
    assert.equal((await waitFor(base + '/inventory/api/health', {})).status, 200);
    process.stdout.write('npm run dev started employee, inventory, and gateway successfully.\n');
  } catch (error) {
    process.stderr.write(logs + '\n');
    throw error;
  } finally {
    if (child && child.exitCode === null) {
      try {
        if (process.platform !== 'win32') process.kill(-child.pid, 'SIGTERM');
        else child.kill('SIGTERM');
      } catch (_) {}
      await Promise.race([
        new Promise((resolve) => child.once('exit', resolve)),
        new Promise((resolve) => setTimeout(resolve, 5000))
      ]);
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
