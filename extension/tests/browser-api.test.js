import test from 'node:test';
import assert from 'node:assert/strict';

import {
  setBrowserApi,
  getBrowserApi,
  getUiCapabilities,
  openPreferredUi,
  configureSidePanel
} from '../src/core/browser-api.js';

function createApi(overrides = {}) {
  const calls = { sidePanel: [], sidebar: [], tabs: [], behavior: [] };
  const api = {
    sidePanel: undefined,
    sidebarAction: undefined,
    downloads: undefined,
    contextMenus: undefined,
    tabs: undefined,
    runtime: { getURL: (file) => `chrome-extension://abc/${file}` },
    ...overrides
  };
  api.calls = calls;
  return api;
}

test.afterEach(() => {
  setBrowserApi(null);
});

test('detecta las capacidades disponibles', () => {
  const api = createApi({
    sidePanel: { setPanelBehavior: async () => {}, open: async () => {} },
    downloads: { download: async () => {} },
    contextMenus: { create: async () => {} }
  });

  assert.deepEqual(getUiCapabilities(api), {
    sidePanel: true,
    sidebar: false,
    downloads: true,
    contextMenus: true
  });

  assert.deepEqual(getUiCapabilities(createApi()), {
    sidePanel: false,
    sidebar: false,
    downloads: false,
    contextMenus: false
  });
});

test('abre el side panel cuando existe', async () => {
  const payloads = [];
  const api = createApi({
    sidePanel: {
      setPanelBehavior: async () => {},
      open: async (payload) => {
        payloads.push(payload);
      }
    }
  });

  assert.equal(await openPreferredUi(42, api), 'sidePanel');
  assert.deepEqual(payloads, [{ tabId: 42 }]);
});

test('abre el sidebar de Firefox cuando existe', async () => {
  let opened = 0;
  const api = createApi({
    sidebarAction: {
      open: async () => {
        opened += 1;
      }
    }
  });

  assert.equal(await openPreferredUi(42, api), 'sidebar');
  assert.equal(opened, 1);
});

test('usa una pestaña con panel.html como fallback', async () => {
  const created = [];
  const api = createApi({
    tabs: {
      create: async (payload) => {
        created.push(payload);
      }
    }
  });

  assert.equal(await openPreferredUi(9, api), 'tab');
  assert.deepEqual(created, [{ url: 'chrome-extension://abc/panel.html' }]);
});

test('falla de forma controlada si no hay forma de abrir la UI', async () => {
  await assert.rejects(openPreferredUi(1, createApi()), /ui_open_unavailable/);
});

test('configura el side panel y tolera rechazos', async () => {
  let received = null;
  const okApi = createApi({
    sidePanel: {
      setPanelBehavior: async (payload) => {
        received = payload;
      }
    }
  });
  assert.equal(await configureSidePanel(okApi), true);
  assert.deepEqual(received, { openPanelOnActionClick: true });

  const failing = createApi({
    sidePanel: {
      setPanelBehavior: async () => {
        throw new Error('no permitido');
      }
    }
  });
  assert.equal(await configureSidePanel(failing), false);
  assert.equal(await configureSidePanel(createApi()), false);
});

test('setBrowserApi permite usar el adaptador en tests', () => {
  const api = createApi();
  setBrowserApi(api);
  assert.equal(getBrowserApi(), api);
});

test('getBrowserApi falla si no hay API de navegador', () => {
  setBrowserApi(null);
  const originalBrowser = globalThis.browser;
  const originalChrome = globalThis.chrome;
  delete globalThis.browser;
  delete globalThis.chrome;

  assert.throws(() => getBrowserApi(), /browser_api_unavailable/);

  if (originalBrowser !== undefined) globalThis.browser = originalBrowser;
  if (originalChrome !== undefined) globalThis.chrome = originalChrome;
});
