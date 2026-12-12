import test from 'node:test';
import assert from 'node:assert/strict';

import { classifySourceUrl } from '../src/core/url-validator.js';

test('acepta el dominio exacto de SlideShare', () => {
  const result = classifySourceUrl('https://slideshare.net/slideshow/demo/123456');
  assert.equal(result.ok, true);
  assert.equal(result.source, 'slideshare');
});

test('acepta un subdominio regional de SlideShare', () => {
  const result = classifySourceUrl('https://es.slideshare.net/presentation/demo/123456');
  assert.equal(result.ok, true);
  assert.equal(result.source, 'slideshare');
});

test('acepta documento y presentación públicos de Scribd', () => {
  for (const url of [
    'https://www.scribd.com/document/123456789/demo',
    'https://es.scribd.com/doc/123456789/demo',
    'https://pt.scribd.com/presentation/123456789/demo'
  ]) {
    const result = classifySourceUrl(url);
    assert.equal(result.ok, true, url);
    assert.equal(result.source, 'scribd', url);
  }
});

test('rechaza dominios que solo contienen el nombre del sitio', () => {
  for (const url of [
    'https://evilslideshare.net/slideshow/demo/1',
    'https://slideshare.net.evil.test/slideshow/demo/1',
    'https://scribd.com.evil.test/document/1',
    'https://evil.test/?next=https://slideshare.net/slideshow/demo/1'
  ]) {
    const result = classifySourceUrl(url);
    assert.equal(result.ok, false, url);
    assert.equal(result.error, 'unsupported_host', url);
  }
});

test('rechaza puertos y credenciales', () => {
  assert.deepEqual(classifySourceUrl('https://slideshare.net:8443/slideshow/demo/1'), {
    ok: false,
    error: 'invalid_authority'
  });
  assert.deepEqual(classifySourceUrl('https://user:pass@slideshare.net/slideshow/demo/1'), {
    ok: false,
    error: 'invalid_authority'
  });
  assert.deepEqual(classifySourceUrl('https://user@scribd.com/document/1'), {
    ok: false,
    error: 'invalid_authority'
  });
});

test('rechaza protocolos no HTTP(S)', () => {
  assert.deepEqual(classifySourceUrl('javascript:alert(1)'), {
    ok: false,
    error: 'unsupported_protocol'
  });
  assert.deepEqual(classifySourceUrl('file:///C:/documento.pdf'), {
    ok: false,
    error: 'unsupported_protocol'
  });
  assert.deepEqual(classifySourceUrl('data:text/html,<h1>x</h1>'), {
    ok: false,
    error: 'unsupported_protocol'
  });
});

test('rechaza URLs demasiado largas y valores no válidos', () => {
  const longUrl = `https://slideshare.net/slideshow/demo/1?x=${'a'.repeat(2100)}`;
  assert.deepEqual(classifySourceUrl(longUrl), { ok: false, error: 'invalid_url' });
  assert.deepEqual(classifySourceUrl(null), { ok: false, error: 'invalid_url' });
  assert.deepEqual(classifySourceUrl(''), { ok: false, error: 'invalid_url' });
  assert.deepEqual(classifySourceUrl('no es una url'), { ok: false, error: 'invalid_url' });
});

test('rechaza rutas que no son documentos', () => {
  assert.deepEqual(classifySourceUrl('https://slideshare.net/'), {
    ok: false,
    error: 'unsupported_presentation_path'
  });
  assert.deepEqual(classifySourceUrl('https://es.scribd.com/'), {
    ok: false,
    error: 'unsupported_document_path'
  });
  assert.deepEqual(classifySourceUrl('https://es.scribd.com/document/abc'), {
    ok: false,
    error: 'unsupported_document_path'
  });
});

test('normaliza a HTTPS y elimina el fragmento', () => {
  const result = classifySourceUrl('http://slideshare.net/slideshow/demo/123#pagina-4');
  assert.equal(result.ok, true);
  assert.equal(result.url, 'https://slideshare.net/slideshow/demo/123');
});
