import test from 'node:test';
import assert from 'node:assert/strict';

import { DEFAULT_DEBOUNCE_MS, observeRouteChanges } from '../src/detection/route-observer.js';

function createHarness(href = 'https://es.slideshare.net/slideshow/demo/1') {
  const listeners = new Map();
  const windowLike = {
    location: { href },
    addEventListener(type, handler) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(handler);
    },
    removeEventListener(type, handler) {
      listeners.get(type)?.delete(handler);
    }
  };

  const observed = [];
  const mutationInstances = [];
  let disconnected = false;
  class FakeMutationObserver {
    constructor(callback) {
      this.callback = callback;
      mutationInstances.push(this);
    }
    observe(target, options) {
      observed.push({ target, options });
    }
    disconnect() {
      disconnected = true;
    }
    trigger() {
      this.callback([]);
    }
  }

  let pending = [];
  let nextId = 1;
  const timers = new Map();
  const setTimeoutImpl = (callback, ms) => {
    const id = nextId++;
    timers.set(id, { callback, ms });
    pending.push(id);
    return id;
  };
  const clearTimeoutImpl = (id) => {
    timers.delete(id);
    pending = pending.filter((item) => item !== id);
  };

  function emit(type) {
    for (const handler of listeners.get(type) || []) handler();
  }

  function runTimers() {
    const ids = pending;
    pending = [];
    for (const id of ids) {
      const entry = timers.get(id);
      if (!entry) continue;
      timers.delete(id);
      entry.callback();
    }
  }

  function setHref(nextHref) {
    windowLike.location.href = nextHref;
  }

  return {
    windowLike,
    observed,
    mutationInstances,
    listeners,
    emit,
    runTimers,
    setHref,
    isDisconnected: () => disconnected,
    pendingTimers: () => pending.length,
    FakeMutationObserver,
    setTimeoutImpl,
    clearTimeoutImpl
  };
}

function startObserver(harness, callback) {
  return observeRouteChanges(callback, {
    window: harness.windowLike,
    document: { documentElement: {} },
    MutationObserver: harness.FakeMutationObserver,
    setTimeout: harness.setTimeoutImpl,
    clearTimeout: harness.clearTimeoutImpl
  });
}

test('observa el documento una sola vez sin serializarlo', () => {
  const harness = createHarness();
  const root = {};
  const cleanup = observeRouteChanges(() => {}, {
    window: harness.windowLike,
    document: { documentElement: root },
    MutationObserver: harness.FakeMutationObserver,
    setTimeout: harness.setTimeoutImpl,
    clearTimeout: harness.clearTimeoutImpl
  });

  assert.equal(harness.observed.length, 1);
  assert.deepEqual(harness.observed[0].options, { childList: true, subtree: true });
  assert.equal(harness.observed[0].target, root);
  assert.equal(harness.mutationInstances.length, 1);

  cleanup();
});

test('popstate, hashchange y pageshow agrupan la comprobación con debounce', () => {
  const harness = createHarness();
  let calls = 0;
  startObserver(harness, () => {
    calls += 1;
  });

  harness.setHref('https://es.slideshare.net/slideshow/demo/2');
  harness.emit('popstate');
  harness.emit('hashchange');
  harness.emit('pageshow');

  assert.equal(harness.pendingTimers(), 1, 'un solo temporizador por ráfaga');
  harness.runTimers();
  assert.equal(calls, 1);
});

test('una mutación del DOM con nueva URL dispara el callback', () => {
  const harness = createHarness();
  let calls = 0;
  const observer = startObserver(harness, () => {
    calls += 1;
  });

  harness.setHref('https://www.scribd.com/document/999/demo');
  // El observador real se crea dentro de observeRouteChanges; se recupera de
  // la instancia que capturó el harness.
  const instance = harness.mutationInstances[0];
  assert.ok(instance, 'el observador debe haberse creado');
  instance.trigger();
  harness.runTimers();
  assert.equal(calls, 1);

  observer();
});

test('la misma URL no vuelve a disparar el callback', () => {
  const harness = createHarness();
  let calls = 0;
  startObserver(harness, () => {
    calls += 1;
  });

  harness.emit('popstate');
  harness.runTimers();
  assert.equal(calls, 0);

  harness.setHref('https://es.slideshare.net/slideshow/demo/2');
  harness.emit('popstate');
  harness.runTimers();
  assert.equal(calls, 1);

  harness.emit('hashchange');
  harness.runTimers();
  assert.equal(calls, 1);
});

test('una ráfaga con URL cambiante solo comprueba una vez por debounce', () => {
  const harness = createHarness();
  let calls = 0;
  startObserver(harness, () => {
    calls += 1;
  });

  harness.setHref('https://es.slideshare.net/slideshow/demo/2');
  harness.emit('popstate');
  harness.setHref('https://es.slideshare.net/slideshow/demo/3');
  harness.emit('hashchange');
  harness.runTimers();

  assert.equal(calls, 1);
});

test('la limpieza cancela el temporizador, quita listeners y desconecta el observer', () => {
  const harness = createHarness();
  const cleanup = startObserver(harness, () => {});

  harness.setHref('https://es.slideshare.net/slideshow/demo/2');
  harness.emit('popstate');
  assert.equal(harness.pendingTimers(), 1);

  cleanup();
  assert.equal(harness.pendingTimers(), 0);
  assert.equal(harness.isDisconnected(), true);
  assert.equal(harness.listeners.get('popstate').size, 0);
  assert.equal(harness.listeners.get('hashchange').size, 0);
  assert.equal(harness.listeners.get('pageshow').size, 0);
});

test('usa un debounce corto por defecto', () => {
  assert.equal(DEFAULT_DEBOUNCE_MS, 120);
});

test('exige un callback y APIs de temporizador disponibles', () => {
  assert.throws(() => observeRouteChanges(null), /callback_required/);
  assert.throws(
    () => observeRouteChanges(() => {}, { window: {}, document: {}, setTimeout: 0 }),
    /timer_api_required/
  );
});
