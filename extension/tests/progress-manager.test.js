import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createProgressClient,
  createProgressId,
  createProgressPoller,
  describeProgress,
  isTerminalProgress,
  DEFAULT_POLL_INTERVAL_MS,
  MIN_POLL_INTERVAL_MS,
  MAX_POLL_INTERVAL_MS
} from '../src/core/progress-manager.js';

const UUID = '123e4567-e89b-12d3-a456-426614174000';

function jsonResponse(body, { status = 200 } = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' }
  });
}

function createTimers() {
  let nextId = 1;
  const jobs = new Map();
  const scheduled = [];

  return {
    setTimeout(fn, delayMs) {
      const id = nextId++;
      jobs.set(id, { fn, delayMs });
      scheduled.push(delayMs);
      return id;
    },
    clearTimeout(id) {
      jobs.delete(id);
    },
    async runNext() {
      const entry = jobs.entries().next().value;
      if (!entry) throw new Error('no_timer_scheduled');
      const [id, job] = entry;
      jobs.delete(id);
      job.fn();
      await new Promise((resolve) => setImmediate(resolve));
      return job.delayMs;
    },
    pending: () => jobs.size,
    scheduled
  };
}

test('createProgressId exige crypto.randomUUID y valida el formato', () => {
  assert.equal(createProgressId({ randomUUID: () => UUID }), UUID);

  assert.throws(() => createProgressId({}), /secure_random_uuid_unavailable/);
  assert.throws(() => createProgressId({ randomUUID: () => 'no-es-uuid' }), /invalid_progress_id/);
  assert.throws(() => createProgressId({ randomUUID: () => 42 }), /invalid_progress_id/);
});

test('isTerminalProgress solo acepta done y failed', () => {
  assert.equal(isTerminalProgress({ stage: 'done' }), true);
  assert.equal(isTerminalProgress({ stage: 'failed' }), true);
  assert.equal(isTerminalProgress({ stage: 'downloading-images' }), false);
  assert.equal(isTerminalProgress(null), false);
});

test('describeProgress produce mensajes acotados y sin datos sensibles', () => {
  assert.match(describeProgress({ stage: 'preparing' }), /Preparando/);
  assert.match(describeProgress({ stage: 'analyzing', percent: 10 }), /10 %/);
  assert.match(
    describeProgress({ stage: 'downloading-images', current: 3, total: 8, percent: 42 }),
    /3\/8.*42 %/
  );
  assert.match(describeProgress({ stage: 'downloading-images', percent: 12 }), /Descargando imágenes… 12 %/);
  assert.match(describeProgress({ stage: 'generating-file', percent: 90 }), /Generando el archivo… 90 %/);
  assert.match(describeProgress({ stage: 'done' }), /Archivo generado/);
  assert.match(describeProgress({ stage: 'failed' }), /generación falló/);
  assert.match(describeProgress(null), /Generando/);
  assert.match(describeProgress({ stage: 'analyzing', percent: 999 }), /100 %/);
});

test('createProgressClient consulta el endpoint con el id codificado', async () => {
  const calls = [];
  const client = createProgressClient({
    baseUrl: 'https://api.test/',
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      return jsonResponse({ success: true, progress: { stage: 'analyzing', percent: 10 } });
    }
  });

  const result = await client.get(UUID);

  assert.deepEqual(result, {
    available: true,
    progress: { stage: 'analyzing', percent: 10 }
  });
  assert.equal(calls[0].url, `https://api.test/api/progress/${UUID}`);
  assert.deepEqual(calls[0].options.headers, { Accept: 'application/json' });
});

test('createProgressClient trata 404 como progreso no disponible', async () => {
  const client = createProgressClient({
    baseUrl: 'https://api.test',
    fetchImpl: async () => jsonResponse({ success: false, error: 'Progreso no disponible' }, { status: 404 })
  });

  assert.deepEqual(await client.get(UUID), { available: false });
});

test('createProgressClient propaga errores HTTP y tolera JSON inválido', async () => {
  const limited = createProgressClient({
    baseUrl: 'https://api.test',
    fetchImpl: async () =>
      jsonResponse({ success: false, error: 'Demasiadas', code: 'RATE_LIMITED' }, { status: 429 })
  });
  await assert.rejects(limited.get(UUID), (error) => {
    assert.equal(error.status, 429);
    assert.equal(error.code, 'RATE_LIMITED');
    assert.equal(error.message, 'Demasiadas');
    return true;
  });

  const broken = createProgressClient({
    baseUrl: 'https://api.test',
    fetchImpl: async () => new Response('no-json', { status: 200 })
  });
  await assert.rejects(broken.get(UUID), (error) => {
    assert.equal(error.status, 200);
    assert.match(error.message, /progress_http_200/);
    return true;
  });
});

test('createProgressClient rechaza ids inválidos antes de hacer fetch', async () => {
  let calls = 0;
  const client = createProgressClient({
    baseUrl: 'https://api.test',
    fetchImpl: async () => {
      calls += 1;
      return jsonResponse({ success: true, progress: {} });
    }
  });

  await assert.rejects(client.get('../../etc/passwd'), /invalid_progress_id/);
  assert.equal(calls, 0);
});

test('el polling usa como máximo 2 segundos y se detiene en done', async () => {
  const timers = createTimers();
  const updates = [];
  const poller = createProgressPoller({
    client: { get: async () => ({ available: true, progress: { stage: 'analyzing', percent: 10 } }) },
    id: UUID,
    intervalMs: 5000,
    timers,
    onUpdate: (progress) => updates.push(progress)
  });

  await poller.start();
  assert.equal(poller.getPollCount(), 1);
  assert.equal(timers.scheduled[0], MAX_POLL_INTERVAL_MS);
  assert.equal(poller.isRunning(), true);

  await timers.runNext();
  assert.equal(poller.getPollCount(), 2);
  assert.equal(timers.scheduled[1], MAX_POLL_INTERVAL_MS);

  poller.stop();
  assert.equal(poller.isRunning(), false);
  assert.equal(timers.pending(), 0);
  assert.equal(updates.length, 2);
});

test('el polling respeta el mínimo y se detiene al recibir un estado terminal', async () => {
  const timers = createTimers();
  let calls = 0;
  const poller = createProgressPoller({
    client: {
      async get() {
        calls += 1;
        return { available: true, progress: { stage: calls === 1 ? 'analyzing' : 'done' } };
      }
    },
    id: UUID,
    intervalMs: 1,
    timers
  });

  await poller.start();
  assert.equal(timers.scheduled[0], MIN_POLL_INTERVAL_MS);
  await timers.runNext();

  assert.equal(calls, 2);
  assert.equal(poller.isRunning(), false);
  assert.equal(timers.pending(), 0);
});

test('un 404 notifica progreso no disponible una sola vez y no sigue consultando', async () => {
  const timers = createTimers();
  const unavailable = [];
  const poller = createProgressPoller({
    client: { get: async () => ({ available: false }) },
    id: UUID,
    intervalMs: DEFAULT_POLL_INTERVAL_MS,
    timers,
    onUnavailable: (detail) => unavailable.push(detail)
  });

  await poller.start();
  await poller.start();

  assert.deepEqual(unavailable, [{ code: 'progress_unavailable' }]);
  assert.equal(poller.getPollCount(), 1);
  assert.equal(poller.isRunning(), false);
  assert.equal(timers.pending(), 0);
});

test('un error de red no se reintenta y se reporta como no disponible', async () => {
  const timers = createTimers();
  const unavailable = [];
  const poller = createProgressPoller({
    client: {
      async get() {
        throw Object.assign(new Error('red'), { status: 503 });
      }
    },
    id: UUID,
    timers,
    onUnavailable: (detail) => unavailable.push(detail)
  });

  await poller.start();

  assert.equal(unavailable.length, 1);
  assert.equal(unavailable[0].code, 'progress_error');
  assert.equal(unavailable[0].error.status, 503);
  assert.equal(poller.isRunning(), false);
  assert.equal(timers.pending(), 0);
});

test('el polling está acotado por maxPolls y no crea intervalos infinitos', async () => {
  const timers = createTimers();
  const unavailable = [];
  const poller = createProgressPoller({
    client: { get: async () => ({ available: true, progress: { stage: 'analyzing' } }) },
    id: UUID,
    maxPolls: 2,
    timers,
    onUnavailable: (detail) => unavailable.push(detail)
  });

  await poller.start();
  await timers.runNext();

  assert.equal(poller.getPollCount(), 2);
  assert.equal(poller.isRunning(), false);
  assert.equal(timers.pending(), 0);
  assert.deepEqual(unavailable, [{ code: 'progress_exhausted' }]);
});

test('stop cancela un temporizador pendiente', async () => {
  const timers = createTimers();
  const poller = createProgressPoller({
    client: { get: async () => ({ available: true, progress: { stage: 'analyzing' } }) },
    id: UUID,
    timers
  });

  await poller.start();
  assert.equal(timers.pending(), 1);

  poller.stop();
  assert.equal(timers.pending(), 0);
  assert.equal(poller.isRunning(), false);
});

test('el poller exige un cliente válido', () => {
  assert.throws(() => createProgressPoller({ id: UUID }), /progress_client_required/);
  assert.throws(() => createProgressPoller({ client: {} }), /progress_client_required/);
});
