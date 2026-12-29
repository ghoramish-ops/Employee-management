'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');

const required = [
  'apps/employee-management/server.js',
  'apps/employee-management/src/database/schema.sql',
  'apps/inventory2/server.js',
  'apps/inventory2/db/schema.sql',
  'gateway/server.js',
  'gateway/public/index.html'
];
for (const file of required) {
  if (!fs.existsSync(path.join(root, file))) throw new Error('Build input is missing: ' + file);
}
const result = spawnSync(process.execPath, [path.join(__dirname, 'check-js.js'), 'apps/employee-management', 'apps/inventory2', 'gateway', 'scripts', 'tests'], { cwd: root, stdio: 'inherit' });
if (result.status !== 0) process.exitCode = result.status || 1;
else process.stdout.write('Unified application build checks passed (Node services require no asset compilation).\n');
