import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_PREFERENCES,
  createStateStore,
  configureStateStore,
  saveTabContext,
  getTabContext,
  clearTabContext,
  getPreferences,
  savePreferences
} from '../src/core/state-store.js';

function createArea(initial = {}) {
  const data = new Map(Object.entries(structuredClone(initial)));
  return {
    data,
    async get(key) {
      if (typeof key === 'string') {
        return data.has(key) ? { [key]: structuredClone(data.get(key)) } : {};
      }
      if (Array.isArray(key)) {
        const result = {};
        for (const item of key) if (data.has(item)) result[item] = structuredClone(data.get(item));
        return result;
      }
      if (key && typeof key === 'object') {
        const result = {};
        for (const [item, fallback] of Object.entries(key)) {
          result[item] = data.has(item) ? structuredClone(data.get(item)) : fallback;
        }
        return result;
      }
      return {};
    },
    async set(values) {
      for (const [key, value] of Object.entries(values)) data.set(key, structuredClone(value));
    },
    async remove(key) {
      for (const item of Array.isArray(key) ? key : [key]) data.delete(item);
    }
  };
}

test('guarda y lee contexto por pestaña sin campos extra', async () => {
  const sessionArea = createArea();
  const store = createStateStore({ sessionArea, localArea: createArea() });

  const saved = await store.saveTabContext(7, {
    supported: true,
    source: 'slideshare',
    url: 'https://es.slideshare.net/slideshow/demo/1',
    title: 'no permitido',
    html: '<p>no permitido</p>'
  });

  assert.equal(saved, true);
  assert.deepEqual(await store.getTabContext(7), {
    supported: true,
    source: 'slideshare',
    url: 'https://es.slideshare.net/slideshow/demo/1'
  });
  assert.deepEqual(sessionArea.data.get('tabContext:7'), {
    supported: true,
    source: 'slideshare',
    url: 'https://es.slideshare.net/slideshow/demo/1'
  });
  assert.equal(await store.getTabContext(8), null);
});

test('acepta contexto no compatible y limpia por pestaña', async () => {
  const sessionArea = createArea();
  const store = createStateStore({ sessionArea, localArea: createArea() });

  assert.equal(await store.saveTabContext(3, { supported: false, extra: 'x' }), true);
  assert.deepEqual(await store.getTabContext(3), { supported: false });

  await store.clearTabContext(3);
  assert.equal(await store.getTabContext(3), null);
});

test('rechaza contextos no aprobados y tabIds inválidos', async () => {
  const store = createStateStore({ sessionArea: createArea(), localArea: createArea() });

  for (const payload of [
    null,
    {},
    { supported: true },
    { supported: true, source: 'otra', url: 'https://es.slideshare.net/slideshow/demo/1' },
    { supported: true, source: 'slideshare', url: '' },
    { supported: true, source: 'slideshare', url: `https://es.slideshare.net/${'a'.repeat(2100)}` }
  ]) {
    assert.equal(await store.saveTabContext(1, payload), false);
  }

  await assert.rejects(store.saveTabContext('1', { supported: false }), /invalid_tab_id/);
  await assert.rejects(store.getTabContext(-1), /invalid_tab_id/);
  await assert.rejects(store.clearTabContext(1.5), /invalid_tab_id/);
});

test('el estado sobrevive al recrear el background con las mismas áreas', async () => {
  const sessionArea = createArea();
  const localArea = createArea();
  const first = createStateStore({ sessionArea, localArea });
  await first.saveTabContext(11, {
    supported: true,
    source: 'scribd',
    url: 'https://www.scribd.com/document/1/x'
  });
  await first.savePreferences({ quality: 'hd' });

  const second = createStateStore({ sessionArea, localArea });
  assert.deepEqual(await second.getTabContext(11), {
    supported: true,
    source: 'scribd',
    url: 'https://www.scribd.com/document/1/x'
  });
  assert.equal((await second.getPreferences()).quality, 'hd');
});

test('las preferencias parten de valores seguros y validan cada campo', async () => {
  const localArea = createArea();
  const store = createStateStore({ sessionArea: createArea(), localArea });

  assert.deepEqual(await store.getPreferences(), DEFAULT_PREFERENCES);

  assert.deepEqual(await store.savePreferences({ format: 'md', quality: 'hd', saveAs: true }), {
    language: 'auto',
    format: 'md',
    quality: 'hd',
    saveAs: true
  });

  assert.deepEqual(
    await store.savePreferences({ format: 'exe', quality: 'ultra', saveAs: 'sí', language: 'fr', extra: 1 }),
    { language: 'auto', format: 'md', quality: 'hd', saveAs: true }
  );

  assert.deepEqual(await store.getPreferences(), {
    language: 'auto',
    format: 'md',
    quality: 'hd',
    saveAs: true
  });
  assert.deepEqual(localArea.data.get('preferences'), {
    language: 'auto',
    format: 'md',
    quality: 'hd',
    saveAs: true
  });

  assert.equal((await store.savePreferences({ language: 'pt' })).language, 'pt');
  assert.equal((await store.savePreferences({ language: 'de' })).language, 'pt');
});

test('las preferencias por defecto no se pueden mutar', () => {
  assert.equal(Object.isFrozen(DEFAULT_PREFERENCES), true);
});

test('las funciones exportadas usan el store configurado', async () => {
  const sessionArea = createArea();
  const localArea = createArea();
  configureStateStore(createStateStore({ sessionArea, localArea }));

  assert.equal(
    await saveTabContext(5, {
      supported: true,
      source: 'slideshare',
      url: 'https://es.slideshare.net/slideshow/demo/1'
    }),
    true
  );
  assert.equal((await getTabContext(5)).source, 'slideshare');
  await clearTabContext(5);
  assert.equal(await getTabContext(5), null);
  assert.deepEqual(await getPreferences(), DEFAULT_PREFERENCES);
  assert.equal((await savePreferences({ saveAs: true })).saveAs, true);

  configureStateStore(null);
  await assert.rejects(getTabContext(5), /state_store_not_configured/);
});

test('exige áreas de almacenamiento compatibles', () => {
  assert.throws(() => createStateStore({}), /session_area_required/);
  assert.throws(
    () => createStateStore({ sessionArea: createArea() }),
    /local_area_required/
  );
  assert.throws(
    () => createStateStore({ sessionArea: { get() {} }, localArea: createArea() }),
    /session_area_required/
  );
});
