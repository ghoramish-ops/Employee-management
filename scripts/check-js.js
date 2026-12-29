'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const targets = process.argv.slice(2);
if (!targets.length) throw new Error('Pass one or more folders or JavaScript files to check.');

const files = [];
function collect(target) {
  if (!fs.existsSync(target)) throw new Error('Missing lint target: ' + target);
  const stat = fs.statSync(target);
  if (stat.isFile()) {
    if (target.endsWith('.js')) files.push(target);
    return;
  }
  for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'data') continue;
    const full = path.join(target, entry.name);
    if (entry.isDirectory()) collect(full);
    else if (entry.isFile() && entry.name.endsWith('.js')) files.push(full);
  }
}
targets.forEach((target) => collect(path.resolve(process.cwd(), target)));

let failed = false;
for (const file of [...new Set(files)]) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) {
    failed = true;
    process.stderr.write(result.stderr || result.stdout || ('Syntax check failed: ' + file + '\n'));
  }
}
if (failed) process.exitCode = 1;
else process.stdout.write('Syntax checks passed for ' + new Set(files).size + ' JavaScript files.\n');
