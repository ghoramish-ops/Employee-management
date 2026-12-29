'use strict';

const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { spawn } = require('node:child_process');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const root = path.resolve(__dirname, '..');
const app = process.argv[2];
const targets = {
  employee: { cwd: path.join(root, 'apps', 'employee-management'), test: 'tests/smoke.test.js' },
  inventory: { cwd: path.join(root, 'apps', 'inventory2'), test: 'tests/integration.test.js' }
};
if (!Object.hasOwn(targets, app)) throw new Error('Usage: node scripts/run-tests.js employee|inventory');
const selected = targets[app];
const testDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'horalo-module-test-'));
const env = { ...process.env, NODE_ENV: 'test' };
if (app === 'employee') {
  env.ACCESS_USERNAME = '';
  env.ACCESS_PASSWORD = '';
  env.DB_PATH = path.join(testDataDir, 'employee.sqlite');
}
const child = spawn(process.execPath, ['--test', selected.test], { cwd: selected.cwd, env, stdio: 'inherit' });
child.on('error', (error) => { process.stderr.write(error.stack + '\n'); process.exitCode = 1; });
child.on('exit', (code) => {
  fs.rmSync(testDataDir, { recursive: true, force: true });
  process.exitCode = code === null ? 1 : code;
});
