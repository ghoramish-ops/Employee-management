'use strict';

const path = require('node:path');
const { spawn } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const app = process.argv[2];
const directories = {
  employee: path.join(root, 'apps', 'employee-management'),
  inventory: path.join(root, 'apps', 'inventory2')
};
if (!Object.hasOwn(directories, app)) throw new Error('Usage: node scripts/run-playwright.js employee|inventory');
const child = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['playwright', 'test'], { cwd: directories[app], env: process.env, stdio: 'inherit' });
child.on('error', (error) => { process.stderr.write(error.stack + '\n'); process.exitCode = 1; });
child.on('exit', (code) => { process.exitCode = code === null ? 1 : code; });
