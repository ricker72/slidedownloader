import test from 'node:test';
import assert from 'node:assert/strict';

import { isRetryableError, normalizeError } from '../src/core/error-normalizer.js';

const STATUS_CASES = [
  [400, 'invalid_request', false],
  [403, 'forbidden', false],
  [404, 'not_found', false],
  [413, 'too_large', false],
  [422, 'unprocessable', false],
  [429, 'rate_limited', true],
  [500, 'server_error', true],
  [502, 'bad_gateway', true],
  [503, 'unavailable', true],
  [504, 'timeout', true]
];

test('normaliza los estados HTTP del contrato', () => {
  for (const [status, code, retryable] of STATUS_CASES) {
    const result = normalizeError({ status });
    assert.equal(result.code, code, String(status));
    assert.equal(result.status, status, String(status));
    assert.equal(result.retryable, retryable, String(status));
    assert.equal(result.retryAfter, null, String(status));
    assert.ok(result.message.length > 0, String(status));
  }
});

test('conserva retryAfter en 429 y 503', () => {
  assert.equal(normalizeError({ status: 429, retryAfter: 45 }).retryAfter, 45);
  assert.equal(normalizeError({ status: 429, retryAfter: '12' }).retryAfter, 12);
  assert.equal(normalizeError({ status: 503, retryAfter: 2.2 }).retryAfter, 3);
  assert.equal(normalizeError({ status: 503, retryAfter: -1 }).retryAfter, null);
});

test('un error de red no tiene status y es reintentable', () => {
  const result = normalizeError(new TypeError('fetch failed'));
  assert.equal(result.code, 'network_error');
  assert.equal(result.status, null);
  assert.equal(result.retryable, true);
  assert.equal(result.retryAfter, null);
});

test('una cancelación no es reintentable', () => {
  const error = new Error('aborted');
  error.name = 'AbortError';
  const result = normalizeError(error);
  assert.equal(result.code, 'aborted');
  assert.equal(result.retryable, false);
});

test('un timeout es reintentable', () => {
  const error = new Error('timeout');
  error.name = 'TimeoutError';
  const result = normalizeError(error);
  assert.equal(result.code, 'timeout');
  assert.equal(result.retryable, true);
});

test('conserva el código del servidor cuando existe', () => {
  const result = normalizeError({ status: 400, code: 'INVALID_URL' });
  assert.equal(result.code, 'INVALID_URL');
  assert.equal(result.status, 400);
  assert.equal(result.retryable, false);
});

test('mapea estados desconocidos por familia', () => {
  assert.equal(normalizeError({ status: 418 }).code, 'client_error');
  assert.equal(normalizeError({ status: 418 }).retryable, false);
  assert.equal(normalizeError({ status: 599 }).code, 'server_error');
  assert.equal(normalizeError({ status: 599 }).retryable, true);
});

test('propaga la fuente sin incluir URLs', () => {
  const result = normalizeError({ status: 500 }, { source: 'scribd' });
  assert.equal(result.source, 'scribd');
  assert.doesNotMatch(result.message, /https?:\/\//);
});

test('isRetryableError usa la misma normalización', () => {
  assert.equal(isRetryableError({ status: 500 }), true);
  assert.equal(isRetryableError({ status: 403 }), false);
  assert.equal(isRetryableError(new TypeError('fetch failed')), true);
});
