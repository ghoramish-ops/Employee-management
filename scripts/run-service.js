'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const root = path.resolve(__dirname, '..');
function required(name) {
  const value = String(process.env[name] || '').trim();
  if (!value) throw new Error(name + ' must be set in the root .env file or process environment.');
  return value;
}

const dataDir = path.resolve(root, required('DATA_DIR'));
fs.mkdirSync(dataDir, { recursive: true });
const employeeDb = path.resolve(process.env.EMPLOYEE_DB_PATH || path.join(dataDir, 'employee.db'));
const inventoryDb = path.resolve(process.env.INVENTORY_DB_PATH || path.join(dataDir, 'inventory.db'));
if (process.platform === 'win32'
  ? employeeDb.toLowerCase() === inventoryDb.toLowerCase()
  : employeeDb === inventoryDb) {
  throw new Error('Employee and inventory databases must be different files.');
}

const employeePort = required('EMPLOYEE_PORT');
const inventoryPort = required('INVENTORY_PORT');
const gatewayPort = required('GATEWAY_PORT');
const service = process.argv[2];
const services = {
  employee: {
    entry: path.join(root, 'apps', 'employee-management', 'server.js'),
    cwd: path.join(root, 'apps', 'employee-management'),
    env: { HOST: '127.0.0.1', PORT: employeePort, DB_PATH: employeeDb }
  },
  inventory: {
    entry: path.join(root, 'apps', 'inventory2', 'server.js'),
    cwd: path.join(root, 'apps', 'inventory2'),
    env: { HOST: '127.0.0.1', PORT: inventoryPort, DB_PATH: inventoryDb, ALLOW_PUBLIC: 'false' }
  },
  gateway: {
    entry: path.join(root, 'gateway', 'server.js'),
    cwd: path.join(root, 'gateway'),
    env: {
      GATEWAY_HOST: required('GATEWAY_HOST'),
      GATEWAY_PORT: gatewayPort,
      EMPLOYEE_HOST: '127.0.0.1',
      EMPLOYEE_PORT: employeePort,
      INVENTORY_HOST: '127.0.0.1',
      INVENTORY_PORT: inventoryPort,
      DATA_DIR: dataDir,
      EMPLOYEE_DB_PATH: employeeDb,
      INVENTORY_DB_PATH: inventoryDb
    }
  }
};

if (!Object.hasOwn(services, service)) throw new Error('Usage: node scripts/run-service.js employee|inventory|gateway');
const selected = services[service];
const child = spawn(process.execPath, [selected.entry], {
  cwd: selected.cwd,
  env: { ...process.env, ...selected.env },
  stdio: 'inherit'
});

let stopping = false;
function stop(signal) {
  if (stopping) return;
  stopping = true;
  if (child.exitCode === null) child.kill(signal);
}
process.on('SIGINT', () => stop('SIGINT'));
process.on('SIGTERM', () => stop('SIGTERM'));
child.on('error', (error) => {
  process.stderr.write(error.stack + '\n');
  process.exitCode = 1;
});
child.on('exit', (code, signal) => {
  if (signal && !stopping) process.exitCode = 1;
  else process.exitCode = code === null ? 1 : code;
});
