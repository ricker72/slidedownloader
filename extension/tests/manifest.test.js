import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import {
  collectDeclaredFiles,
  extensionRoot,
  isApprovedHostPattern,
  parseManifestText,
  validateManifest
} from '../scripts/validate-manifests.mjs';

function minimal(overrides = {}) {
  return {
    manifest_version: 3,
    name: 'SlideDownloader',
    version: '0.1.0',
    description: 'Extensión de navegador de SlideDownloader.',
    ...overrides
  };
}

test('el manifiesto mínimo de Chromium es válido', () => {
  assert.deepEqual(validateManifest(minimal(), { target: 'chromium' }), []);
});

test('el validador rechaza JSON inválido', () => {
  assert.throws(() => parseManifestText('{', 'test'), /JSON inválido/);
});

test('el validador rechaza un permiso prohibido', () => {
  const errors = validateManifest(minimal({ permissions: ['cookies'] }), { target: 'chromium' });
  assert.match(errors.join('\n'), /permiso prohibido: cookies/);
});

test('el validador rechaza un host_permission desconocido', () => {
  const errors = validateManifest(
    minimal({ host_permissions: ['https://evil.example/*'] }),
    { target: 'chromium' }
  );
  assert.match(errors.join('\n'), /host_permission no aprobado/);
});

test('el validador rechaza <all_urls>', () => {
  const errors = validateManifest(
    minimal({ host_permissions: ['<all_urls>'] }),
    { target: 'chromium' }
  );
  assert.match(errors.join('\n'), /no se permite <all_urls>/);
});

test('el validador detecta un archivo declarado inexistente en el paquete', async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sd-ext-manifest-'));
  try {
    const errors = validateManifest(
      minimal({ action: { default_popup: 'popup.html' } }),
      { target: 'chromium', builtDir: tempDir }
    );
    assert.match(errors.join('\n'), /archivo declarado inexistente en el paquete: popup\.html/);
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
});

test('Firefox exige un ID Gecko estable', () => {
  const errors = validateManifest(minimal(), { target: 'firefox' });
  assert.match(errors.join('\n'), /gecko\.id/);
});

test('Chromium no debe declarar sidebar_action', () => {
  const errors = validateManifest(
    minimal({ sidebar_action: { default_panel: 'sidebar.html' } }),
    { target: 'chromium' }
  );
  assert.match(errors.join('\n'), /Chromium no debe declarar sidebar_action/);
});

test('Firefox no debe declarar side_panel', () => {
  const errors = validateManifest(
    minimal({ side_panel: { default_path: 'panel.html' } }),
    { target: 'firefox' }
  );
  assert.match(errors.join('\n'), /Firefox no debe declarar side_panel/);
});

test('los patrones de host aprobados se aceptan y el resto se rechaza', () => {
  const approved = [
    'https://slide-downloader.vercel.app/*',
    'https://slideshare.net/*',
    'https://*.slideshare.net/*',
    'https://scribd.com/*',
    'https://*.scribd.com/*'
  ];
  for (const pattern of approved) {
    assert.equal(isApprovedHostPattern(pattern), true, pattern);
  }
  assert.equal(isApprovedHostPattern('https://evil.example/*'), false);
  assert.equal(isApprovedHostPattern('http://slideshare.net/*'), false);
});

test('los manifiestos fuente del repositorio son válidos', async () => {
  for (const target of ['chromium', 'firefox']) {
    const file = path.join(extensionRoot, 'manifests', `${target}.json`);
    const manifest = parseManifestText(await fs.readFile(file, 'utf8'), file);
    assert.deepEqual(validateManifest(manifest, { target }), [], target);
  }
});

test('los manifiestos declaran la UI, los iconos y las opciones', async () => {
  const chromium = parseManifestText(
    await fs.readFile(path.join(extensionRoot, 'manifests', 'chromium.json'), 'utf8')
  );
  assert.equal(chromium.action.default_popup, 'popup.html');
  assert.equal(chromium.side_panel.default_path, 'panel.html');
  assert.equal(chromium.options_ui.page, 'options.html');
  assert.deepEqual(Object.keys(chromium.icons), ['16', '32', '48', '128']);

  const firefox = parseManifestText(
    await fs.readFile(path.join(extensionRoot, 'manifests', 'firefox.json'), 'utf8')
  );
  assert.equal(firefox.action.default_popup, 'popup.html');
  assert.equal(firefox.sidebar_action.default_panel, 'sidebar.html');
  assert.equal(firefox.options_ui.page, 'options.html');
  assert.deepEqual(Object.keys(firefox.icons), ['16', '32', '48', '128']);
  assert.equal(firefox.side_panel, undefined);

  const declared = collectDeclaredFiles(chromium);
  for (const relative of [
    'popup.html',
    'panel.html',
    'options.html',
    'icons/icon-16.png',
    'icons/icon-128.png'
  ]) {
    assert.equal(declared.has(relative), true, relative);
  }

  const firefoxDeclared = collectDeclaredFiles(firefox);
  assert.equal(firefoxDeclared.has('sidebar.html'), true);
  assert.equal(firefoxDeclared.has('sidebar_action'), false);
});
