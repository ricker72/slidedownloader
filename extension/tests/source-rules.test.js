import test from 'node:test';
import assert from 'node:assert/strict';

import {
  SOURCE_RULES,
  classifyHost,
  isSourceHost,
  matchesSourcePath
} from '../src/detection/source-rules.js';

test('clasifica el dominio exacto y subdominios regionales', () => {
  assert.equal(classifyHost('slideshare.net'), 'slideshare');
  assert.equal(classifyHost('es.slideshare.net'), 'slideshare');
  assert.equal(classifyHost('www.scribd.com'), 'scribd');
  assert.equal(classifyHost('pt.scribd.com'), 'scribd');
});

test('no clasifica dominios parecidos ni sufijos falsos', () => {
  for (const host of [
    'evilslideshare.net',
    'slideshare.net.evil.test',
    'scribd.com.evil',
    'notscribd.com',
    '',
    null
  ]) {
    assert.equal(classifyHost(host), null, String(host));
  }
});

test('isSourceHost no cruza fuentes', () => {
  assert.equal(isSourceHost('slideshare', 'es.slideshare.net'), true);
  assert.equal(isSourceHost('slideshare', 'www.scribd.com'), false);
  assert.equal(isSourceHost('scribd', 'www.scribd.com'), true);
  assert.equal(isSourceHost('scribd', 'slideshare.net'), false);
  assert.equal(isSourceHost('otra', 'slideshare.net'), false);
});

test('acepta solo rutas públicas de documento', () => {
  assert.equal(matchesSourcePath('slideshare', '/slideshow/demo/123'), true);
  assert.equal(matchesSourcePath('slideshare', '/presentation/demo/123'), true);
  assert.equal(matchesSourcePath('slideshare', '/'), false);
  assert.equal(matchesSourcePath('slideshare', '/user/demo'), false);

  assert.equal(matchesSourcePath('scribd', '/document/123/demo'), true);
  assert.equal(matchesSourcePath('scribd', '/doc/123'), true);
  assert.equal(matchesSourcePath('scribd', '/presentation/123/demo'), true);
  assert.equal(matchesSourcePath('scribd', '/document/abc'), false);
  assert.equal(matchesSourcePath('scribd', '/'), false);
});

test('las reglas están congeladas', () => {
  assert.equal(Object.isFrozen(SOURCE_RULES), true);
  assert.equal(Object.isFrozen(SOURCE_RULES.slideshare), true);
  assert.equal(Object.isFrozen(SOURCE_RULES.scribd.pathPatterns), true);
});
