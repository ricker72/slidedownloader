import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import {
  buildTarget,
  distRoot,
  validateBuiltPackage
} from '../scripts/build.mjs';

async function listFiles(dir) {
  const found = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const absolute = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await listFiles(absolute)));
    else found.push(path.relative(dir, absolute).split(path.sep).join('/'));
  }
  return found.sort();
}

async function makePackage(manifest, files = {}) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'sd-ext-build-'));
  await fs.writeFile(path.join(dir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  for (const [relative, content] of Object.entries(files)) {
    const absolute = path.join(dir, relative);
    await fs.mkdir(path.dirname(absolute), { recursive: true });
    await fs.writeFile(absolute, content);
  }
  return dir;
}

const MINIMAL = {
  manifest_version: 3,
  name: 'SlideDownloader',
  version: '0.1.0',
  description: 'Extensión de navegador de SlideDownloader.'
};

test('el build de Chromium produce una salida limpia y válida', async () => {
  const outputDir = path.join(distRoot, 'chromium');
  await fs.mkdir(outputDir, { recursive: true });
  await fs.writeFile(path.join(outputDir, 'stale.txt'), 'stale');

  await buildTarget('chromium');

  await assert.rejects(fs.access(path.join(outputDir, 'stale.txt')));
  const manifest = JSON.parse(await fs.readFile(path.join(outputDir, 'manifest.json'), 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.version, '0.1.0');
});

test('el build de Firefox incluye el ID Gecko', async () => {
  const outputDir = await buildTarget('firefox');
  const manifest = JSON.parse(await fs.readFile(path.join(outputDir, 'manifest.json'), 'utf8'));
  assert.equal(manifest.browser_specific_settings.gecko.id, 'slidedownloader@ricker72');
});

test('dos builds consecutivos no duplican archivos', async () => {
  const first = await buildTarget('chromium');
  const filesFirst = await listFiles(first);
  const second = await buildTarget('chromium');
  const filesSecond = await listFiles(second);
  assert.deepEqual(filesSecond, filesFirst);
});

test('el validador de paquete rechaza un archivo declarado inexistente', async () => {
  const dir = await makePackage({ ...MINIMAL, action: { default_popup: 'popup.html' } });
  try {
    await assert.rejects(validateBuiltPackage(dir, 'chromium'), /manifiesto de salida inválido/);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('el validador de paquete rechaza un polyfill sin empaquetar', async () => {
  const dir = await makePackage(MINIMAL, {
    'app.js': 'import browser from "webextension-polyfill";\n'
  });
  try {
    await assert.rejects(validateBuiltPackage(dir, 'chromium'), /webextension-polyfill/);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('el validador de paquete rechaza scripts remotos en HTML', async () => {
  const dir = await makePackage(MINIMAL, {
    'panel.html': '<script src="https://cdn.example/app.js"></script>\n'
  });
  try {
    await assert.rejects(validateBuiltPackage(dir, 'chromium'), /script remoto no permitido/);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('el build copia la interfaz, los iconos y las opciones en ambos targets', async () => {
  const expected = [
    'panel.html',
    'panel.css',
    'panel.js',
    'popup.html',
    'popup.css',
    'popup.js',
    'sidebar.html',
    'sidebar.css',
    'sidebar.js',
    'options.html',
    'options.css',
    'options.js',
    'icons/icon-16.png',
    'icons/icon-32.png',
    'icons/icon-48.png',
    'icons/icon-128.png'
  ];

  for (const target of ['chromium', 'firefox']) {
    const outputDir = await buildTarget(target);
    for (const relative of expected) {
      await fs.access(path.join(outputDir, relative));
    }

    const manifest = JSON.parse(await fs.readFile(path.join(outputDir, 'manifest.json'), 'utf8'));
    const panel = await fs.readFile(path.join(outputDir, 'panel.html'), 'utf8');
    const sidebar = await fs.readFile(path.join(outputDir, 'sidebar.html'), 'utf8');

    assert.equal(manifest.action.default_popup, 'popup.html');
    assert.match(panel, /href="panel\.css"/);
    assert.match(panel, /src="panel\.js"/);
    assert.doesNotMatch(panel, /<script[^>]+src=["']https?:/i);
    assert.match(sidebar, /href="sidebar\.css"/);
    assert.match(sidebar, /src="sidebar\.js"/);

    if (target === 'chromium') {
      assert.equal(manifest.side_panel.default_path, 'panel.html');
      assert.equal(manifest.sidebar_action, undefined);
    } else {
      assert.equal(manifest.sidebar_action.default_panel, 'sidebar.html');
      assert.equal(manifest.side_panel, undefined);
    }
  }
});
