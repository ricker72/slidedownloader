import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { detectCurrentPage, pageContextSignature } from '../src/detection/page-detector.js';

const testsDir = path.dirname(fileURLToPath(import.meta.url));
const contentPath = path.resolve(testsDir, '../src/content/content.js');

test('detecta páginas compatibles y normaliza a HTTPS sin fragmento', () => {
  assert.deepEqual(
    detectCurrentPage({ href: 'http://es.slideshare.net/slideshow/demo/123#slide-4' }),
    {
      supported: true,
      source: 'slideshare',
      url: 'https://es.slideshare.net/slideshow/demo/123'
    }
  );

  assert.deepEqual(detectCurrentPage({ href: 'https://www.scribd.com/document/123/demo' }), {
    supported: true,
    source: 'scribd',
    url: 'https://www.scribd.com/document/123/demo'
  });
});

test('marca como no compatibles dominios falsos, rutas no válidas y valores vacíos', () => {
  const cases = [
    ['https://evilslideshare.net/slideshow/demo/1', 'unsupported_host'],
    ['https://slideshare.net.evil.test/slideshow/demo/1', 'unsupported_host'],
    ['https://slideshare.net/', 'unsupported_presentation_path'],
    ['https://scribd.com/document/abc', 'unsupported_document_path'],
    ['javascript:alert(1)', 'unsupported_protocol'],
    ['', 'invalid_url']
  ];

  for (const [href, reason] of cases) {
    assert.deepEqual(detectCurrentPage({ href }), { supported: false, reason }, href);
  }

  assert.deepEqual(detectCurrentPage({}), { supported: false, reason: 'invalid_url' });
});

test('la firma distingue documentos y agrupa páginas no compatibles por origen', () => {
  const detected = detectCurrentPage({ href: 'https://es.slideshare.net/slideshow/demo/123' });
  assert.equal(pageContextSignature(detected), 'slideshare:https://es.slideshare.net/slideshow/demo/123');

  const unsupported = detectCurrentPage({ href: 'https://example.test/x' });
  assert.equal(
    pageContextSignature(unsupported, { origin: 'https://example.test' }),
    'unsupported:https://example.test'
  );
  assert.equal(
    pageContextSignature(unsupported, { origin: 'https://example.test' }),
    pageContextSignature(unsupported, { origin: 'https://example.test' })
  );
});

test('el content script no llama a la API ni lee cookies o storage', async () => {
  const source = await fs.readFile(contentPath, 'utf8');

  assert.doesNotMatch(source, /\bfetch\s*\(/);
  assert.doesNotMatch(source, /XMLHttpRequest/);
  assert.doesNotMatch(source, /\/api\//);
  assert.doesNotMatch(source, /api-client/);
  assert.doesNotMatch(source, /document\.cookie/);
  assert.doesNotMatch(source, /localStorage|sessionStorage/);
  assert.doesNotMatch(source, /indexedDB/);
  assert.match(source, /\.catch\(/);
});

test('el content script no inyecta UI en la página', async () => {
  const source = await fs.readFile(contentPath, 'utf8');

  assert.doesNotMatch(source, /appendChild|insertAdjacentHTML|innerHTML|createElement/);
  assert.doesNotMatch(source, /\.style\./);
});
