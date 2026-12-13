#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const testDirectory = path.join(root, 'tests');

// The root suite is intentionally isolated from extension/tests, which has its own package and CI.
const testFiles = fs.readdirSync(testDirectory, { withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith('.test.js'))
  .map((entry) => path.join('tests', entry.name))
  .sort();

if (testFiles.length === 0) {
  process.stderr.write('No se encontraron pruebas .test.js en tests/.\n');
  process.exit(1);
}

let failedFiles = 0;

for (const file of testFiles) {
  process.stdout.write('\n=== ' + file + ' ===\n');
  const result = spawnSync(process.execPath, ['--test', file], {
    cwd: root,
    stdio: 'inherit',
    timeout: 120000
  });

  if (result.error) {
    process.stderr.write(file + ': ' + result.error.message + '\n');
    failedFiles += 1;
  } else if (result.status !== 0) {
    process.stderr.write(file + ': terminó con código ' + String(result.status) + '\n');
    failedFiles += 1;
  }
}

if (failedFiles > 0) {
  process.stderr.write('\nFallaron ' + failedFiles + ' archivo(s) de prueba.\n');
  process.exitCode = 1;
} else {
  process.stdout.write('\nTodos los archivos de prueba finalizaron correctamente (' + testFiles.length + ').\n');
}
