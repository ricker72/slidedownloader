#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const testDirectory = path.join(root, 'tests');

// La suite raíz permanece separada de extension/tests, que tiene su propio paquete y CI.
const testFiles = fs.readdirSync(testDirectory, { withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith('.test.js'))
  .map((entry) => path.join('tests', entry.name))
  .sort();

if (testFiles.length === 0) {
  process.stderr.write('No se encontraron pruebas .test.js en tests/.\n');
  process.exit(1);
}

const result = spawnSync(process.execPath, ['--test', ...testFiles], {
  cwd: root,
  stdio: 'inherit',
  timeout: 120000
});

if (result.error) {
  process.stderr.write(result.error.message + '\n');
  process.exitCode = 1;
} else {
  process.exitCode = result.status === null ? 1 : result.status;
}
