import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

import { createPanelController } from '../src/ui/panel/panel.js';
import { createPopupController } from '../src/ui/popup/popup.js';
import { createOptionsController } from '../src/ui/options/options.js';
import { createDownloadHandler } from '../src/core/download-manager.js';
import {
  createStateStore,
  DEFAULT_PREFERENCES
} from '../src/core/state-store.js';

const UI_ROOT = path.resolve(import.meta.dirname, '..', 'src', 'ui');
const EXTENSION_ROOT = path.resolve(import.meta.dirname, '..');
const PROGRESS_ID = '123e4567-e89b-12d3-a456-426614174000';

const SLIDESHARE_CONTEXT = {
  supported: true,
  source: 'slideshare',
  url: 'https://es.slideshare.net/slideshow/demo/1'
};
const SCRIBD_CONTEXT = {
  supported: true,
  source: 'scribd',
  url: 'https://www.scribd.com/document/1/demo'
};

function element(tagName) {
  return {
    tagName: tagName.toUpperCase(),
    children: [],
    listeners: {},
    hidden: false,
    disabled: false,
    checked: false,
    textContent: '',
    value: '',
    name: '',
    type: '',
    src: '',
    alt: '',
    loading: '',
    classList: {
      values: new Set(),
      toggle(name, force) {
        if (force) this.values.add(name);
        else this.values.delete(name);
      },
      contains(name) {
        return this.values.has(name);
      }
    },
    replaceChildren(...nodes) {
      this.children = [...nodes];
    },
    append(...nodes) {
      this.children.push(...nodes);
    },
    addEventListener(type, handler) {
      this.listeners[type] = handler;
    },
    click() {
      this.listeners.click?.();
    }
  };
}

function textNode(value) {
  return { nodeType: 3, textContent: value };
}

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

function descendants(node, predicate, found = []) {
  if (!node) return found;
  if (predicate(node)) found.push(node);
  for (const child of node.children || []) descendants(child, predicate, found);
  return found;
}

function createPanelHarness({
  tabs = async () => [{ id: 7 }],
  reply = async () => ({ ok: true, context: SLIDESHARE_CONTEXT }),
  api = {},
  preferences = { ...DEFAULT_PREFERENCES },
  href = 'chrome-extension://abc/panel.html',
  downloadHandler = null,
  onStateChange = null
} = {}) {
  const elements = {
    empty: element('section'),
    section: element('section'),
    title: element('h2'),
    source: element('p'),
    meta: element('p'),
    preview: element('div'),
    previewNote: element('p'),
    formats: element('div'),
    download: element('button'),
    progress: element('div'),
    error: element('div'),
    sourceLabel: element('p')
  };
  elements.section.hidden = true;
  elements.download.disabled = true;
  elements.error.hidden = true;

  const qualityRadios = [element('input'), element('input')];
  qualityRadios[0].type = 'radio';
  qualityRadios[0].name = 'quality';
  qualityRadios[0].value = 'hd';
  qualityRadios[1].type = 'radio';
  qualityRadios[1].name = 'quality';
  qualityRadios[1].value = 'sd';

  const documentLike = {
    documentElement: { dataset: {} },
    createElement: element,
    createTextNode: textNode,
    querySelector(selector) {
      if (selector === 'input[name="format"]:checked') {
        return (
          descendants(elements.formats, (node) => node.tagName === 'INPUT')
            .find((input) => input.name === 'format' && input.checked) || null
        );
      }
      if (selector === 'input[name="quality"]:checked') {
        return qualityRadios.find((input) => input.checked) || null;
      }
      return null;
    },
    querySelectorAll(selector) {
      if (selector === 'input[name="quality"]') return qualityRadios;
      return [];
    }
  };

  const browser = {
    tabs: { query: async (...args) => tabs(...args) },
    runtime: {
      sendMessage: async (message) => reply(message)
    }
  };

  const controller = createPanelController({
    elements,
    browser,
    api: {
      inspect: async () => ({ success: false }),
      preview: async () => ({ pages: [] }),
      ...api
    },
    documentLike,
    locationLike: { href },
    preferences,
    downloadHandler,
    onStateChange
  });

  return {
    elements,
    controller,
    qualityRadios,
    documentLike,
    formatInputs: () =>
      descendants(elements.formats, (node) => node.tagName === 'INPUT' && node.name === 'format')
  };
}

test('el panel sin pestaña compatible queda en unsupported y bloquea la descarga', async () => {
  const harness = createPanelHarness({ tabs: async () => [] });

  const result = await harness.controller.inspect();

  assert.equal(result, null);
  assert.equal(harness.controller.getState(), 'unsupported');
  assert.equal(harness.elements.empty.hidden, false);
  assert.equal(harness.elements.section.hidden, true);
  assert.equal(harness.elements.download.disabled, true);
  assert.match(harness.elements.progress.textContent, /No se encontró una pestaña activa/);
});

test('el panel tolera errores al consultar la pestaña o el background', async () => {
  const failingTabs = createPanelHarness({
    tabs: async () => {
      throw new Error('tabs_no_disponible');
    }
  });
  await failingTabs.controller.inspect();
  assert.equal(failingTabs.controller.getState(), 'unsupported');

  const failingReply = createPanelHarness({
    reply: async () => {
      throw new Error('background_no_disponible');
    }
  });
  await failingReply.controller.inspect();
  assert.equal(failingReply.controller.getState(), 'unsupported');
  assert.equal(failingReply.elements.download.disabled, true);
});

test('el panel con contexto no compatible pide abrir una página válida', async () => {
  const harness = createPanelHarness({
    reply: async () => ({ ok: true, context: { supported: false } })
  });

  await harness.controller.inspect();

  assert.equal(harness.controller.getState(), 'unsupported');
  assert.match(harness.elements.progress.textContent, /página pública de SlideShare o Scribd/);
  assert.equal(harness.elements.download.disabled, true);
});

test('el panel detecta la página y llega a ready solo tras una inspección válida', async () => {
  let releaseInspection;
  const pending = new Promise((resolve) => {
    releaseInspection = resolve;
  });
  const harness = createPanelHarness({
    api: {
      inspect: async () => pending
    }
  });

  const started = harness.controller.inspect();

  assert.equal(harness.elements.download.disabled, true);
  assert.equal(harness.controller.getState(), 'inspecting');
  await new Promise((resolve) => setImmediate(resolve));
  assert.match(harness.elements.progress.textContent, /Analizando documento/);

  releaseInspection({
    success: true,
    url: SLIDESHARE_CONTEXT.url,
    title: 'Demo',
    author: 'Autora',
    slideCount: 3,
    previewImages: ['https://cdn.example/1.jpg'],
    challengeDetected: false
  });
  await started;

  assert.equal(harness.controller.getState(), 'ready');
  assert.equal(harness.elements.download.disabled, false);
  assert.equal(harness.elements.section.hidden, false);
  assert.equal(harness.elements.title.textContent, 'Demo');
  assert.equal(harness.elements.meta.textContent, '3 diapositivas · Autora');
  assert.equal(harness.elements.sourceLabel.textContent, 'SlideShare detectado');
});

test('el estado detected es una transición explícita antes de inspeccionar', async () => {
  const transitions = [];
  const harness = createPanelHarness({
    onStateChange: (state) => transitions.push(state),
    api: {
      inspect: async () => ({
        success: true,
        url: SLIDESHARE_CONTEXT.url,
        title: 'Demo',
        slideCount: 1,
        previewImages: []
      })
    }
  });

  await harness.controller.inspect();

  assert.deepEqual(transitions, [
    'inspecting',
    'detected',
    'inspecting',
    'ready'
  ]);

  const unsupportedTransitions = [];
  const unsupported = createPanelHarness({
    reply: async () => ({ ok: true, context: { supported: false } }),
    onStateChange: (state) => unsupportedTransitions.push(state)
  });
  await unsupported.controller.inspect();

  assert.deepEqual(unsupportedTransitions, [
    'inspecting',
    'detected',
    'unsupported'
  ]);
});

test('el panel inserta textos y previews sin interpretar HTML de la API', async () => {
  const maliciousTitle = '<img src=x onerror="alert(1)">Demo';
  const harness = createPanelHarness({
    api: {
      inspect: async () => ({
        success: true,
        url: SLIDESHARE_CONTEXT.url,
        title: maliciousTitle,
        slideCount: 4,
        previewImages: [
          'https://cdn.example/ok-1.jpg',
          'javascript:alert(1)',
          'data:image/png;base64,cHJldmlldw==',
          'http://insecure.example/ok-2.jpg'
        ]
      })
    }
  });

  await harness.controller.inspect();

  assert.equal(harness.elements.title.textContent, maliciousTitle);
  assert.equal(harness.elements.title.children.length, 0);
  assert.equal(
    descendants(harness.elements.preview, (node) => node.tagName === 'IMG').length,
    1
  );

  const images = harness.elements.preview.children;
  assert.deepEqual(
    images.map((image) => image.src),
    ['https://cdn.example/ok-1.jpg']
  );
  for (const [index, image] of images.entries()) {
    assert.equal(image.alt, `Vista previa ${index + 1}`);
    assert.equal(image.width, 320);
    assert.equal(image.height, 200);
    assert.equal(image.loading, 'lazy');
  }
  assert.equal(harness.elements.previewNote.textContent, '');
});

test('el panel respeta el formato y la calidad preferidos', async () => {
  const harness = createPanelHarness({
    preferences: { ...DEFAULT_PREFERENCES, format: 'pptx', quality: 'hd' },
    api: {
      inspect: async () => ({
        success: true,
        url: SLIDESHARE_CONTEXT.url,
        title: 'Demo',
        slideCount: 1,
        previewImages: []
      })
    }
  });

  await harness.controller.inspect();

  const formats = harness.formatInputs();
  assert.equal(formats.length, 7);
  assert.deepEqual(
    formats.filter((input) => input.checked).map((input) => input.value),
    ['pptx']
  );
  assert.equal(harness.qualityRadios.find((radio) => radio.checked)?.value, 'hd');
});

test('las transiciones de estado son explícitas y rechazan saltos', () => {
  const harness = createPanelHarness();

  assert.throws(() => harness.controller.setState('desconocido'), /unknown_ui_state/);
  assert.throws(() => harness.controller.setState('saving'), /invalid_ui_transition/);
  assert.doesNotThrow(() => harness.controller.setState('unsupported'));
});

test('Scribd no descargable muestra el aviso y no habilita el botón', async () => {
  let previewCalls = 0;
  const harness = createPanelHarness({
    reply: async () => ({ ok: true, context: SCRIBD_CONTEXT }),
    api: {
      inspect: async () => ({
        documentId: '1',
        canonicalUrl: SCRIBD_CONTEXT.url,
        title: 'Documento',
        pageCount: 10,
        downloadable: false,
        maxPages: 60
      }),
      preview: async () => {
        previewCalls += 1;
        return { pages: [] };
      }
    }
  });

  await harness.controller.inspect();

  assert.equal(harness.controller.getState(), 'not_downloadable');
  assert.equal(previewCalls, 0);
  assert.equal(harness.elements.download.disabled, true);
  assert.match(harness.elements.progress.textContent, /no permite descargar/);
});

test('Scribd sobre el límite muestra limit_exceeded y deshabilita la descarga', async () => {
  const harness = createPanelHarness({
    reply: async () => ({ ok: true, context: SCRIBD_CONTEXT }),
    api: {
      inspect: async () => ({
        documentId: '1',
        canonicalUrl: SCRIBD_CONTEXT.url,
        title: 'Documento',
        pageCount: 61,
        downloadable: true,
        maxPages: 60
      }),
      preview: async () => ({ pages: [{ image: 'https://cdn.example/p1.jpg' }] })
    }
  });

  await harness.controller.inspect();

  assert.equal(harness.controller.getState(), 'limit_exceeded');
  assert.equal(harness.elements.download.disabled, true);
  assert.match(harness.elements.progress.textContent, /máximo de 60 páginas/);
});

test('la preview de Scribd se limita a 6 imágenes y pide 6 páginas', async () => {
  const previewCalls = [];
  const harness = createPanelHarness({
    reply: async () => ({ ok: true, context: SCRIBD_CONTEXT }),
    api: {
      inspect: async () => ({
        documentId: '1',
        canonicalUrl: SCRIBD_CONTEXT.url,
        title: 'Documento',
        pageCount: 10,
        downloadable: true,
        maxPages: 60
      }),
      preview: async (...args) => {
        previewCalls.push(args);
        return {
          pages: Array.from({ length: 8 }, (_, index) => ({
            image: `https://cdn.example/p${index + 1}.jpg`
          }))
        };
      }
    }
  });

  await harness.controller.inspect();

  assert.equal(harness.controller.getState(), 'ready');
  assert.deepEqual(previewCalls[0], ['scribd', SCRIBD_CONTEXT.url, { pages: 6 }]);
  assert.equal(harness.elements.preview.children.length, 6);
  assert.equal(harness.elements.preview.children[5].src, 'https://cdn.example/p6.jpg');
});

test('una preview de Scribd fallida deja warning y permite descargar', async () => {  const harness = createPanelHarness({
    reply: async () => ({ ok: true, context: SCRIBD_CONTEXT }),
    api: {
      inspect: async () => ({
        documentId: '1',
        canonicalUrl: SCRIBD_CONTEXT.url,
        title: 'Documento',
        pageCount: 10,
        downloadable: true,
        maxPages: 60
      }),
      preview: async () => {
        throw Object.assign(new Error('preview'), { status: 500 });
      }
    }
  });

  await harness.controller.inspect();

  assert.equal(harness.controller.getState(), 'warning');
  assert.equal(harness.elements.download.disabled, false);
  assert.match(harness.elements.progress.textContent, /No se pudo cargar la vista previa/);
  assert.equal(harness.elements.previewNote.textContent, 'Vista previa no disponible.');
});

test('un error de inspección muestra error recuperable y permite reintentar', async () => {
  let attempts = 0;
  const harness = createPanelHarness({
    api: {
      inspect: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw Object.assign(new Error('fallo'), { status: 500 });
        }
        return {
          success: true,
          url: SLIDESHARE_CONTEXT.url,
          title: 'Demo',
          slideCount: 1,
          previewImages: []
        };
      }
    }
  });

  await harness.controller.inspect();
  assert.equal(harness.controller.getState(), 'error');
  assert.equal(harness.elements.error.hidden, false);
  assert.match(harness.elements.error.textContent, /El servidor no pudo completar la operación/);
  assert.equal(harness.elements.download.disabled, true);

  await harness.controller.inspect();
  assert.equal(harness.controller.getState(), 'ready');
  assert.equal(harness.elements.error.hidden, true);
  assert.equal(harness.elements.download.disabled, false);
});

test('la descarga sigue generating → saving → completed y reporta el nombre', async () => {
  const calls = [];
  const harness = createPanelHarness({
    api: {
      inspect: async () => ({
        success: true,
        url: SLIDESHARE_CONTEXT.url,
        title: 'Demo',
        slideCount: 1,
        previewImages: []
      })
    },
    downloadHandler: async (args) => {
      calls.push({ state: harness.controller.getState(), format: args.format, quality: args.quality });
      args.setState('saving');
      return { filename: 'demo.pdf' };
    }
  });

  await harness.controller.inspect();
  const result = await harness.controller.handleDownload();

  assert.deepEqual(result, { filename: 'demo.pdf' });
  assert.deepEqual(calls, [{ state: 'generating', format: 'pdf', quality: 'sd' }]);
  assert.equal(harness.controller.getState(), 'completed');
  assert.match(harness.elements.progress.textContent, /Descarga iniciada: demo\.pdf/);
  assert.equal(harness.elements.download.disabled, true);
});

test('sin handler la descarga no se inicia; sin formato se muestra un error local', async () => {
  const harness = createPanelHarness({
    api: {
      inspect: async () => ({
        success: true,
        url: SLIDESHARE_CONTEXT.url,
        title: 'Demo',
        slideCount: 1,
        previewImages: []
      })
    }
  });

  await harness.controller.inspect();
  assert.equal(await harness.controller.handleDownload(), null);
  assert.equal(harness.controller.getState(), 'ready');
  assert.match(harness.elements.progress.textContent, /no está disponible en este navegador/);

  for (const input of harness.formatInputs()) input.checked = false;
  assert.equal(await harness.controller.handleDownload(), null);
  assert.equal(harness.controller.getState(), 'ready');
  assert.equal(harness.elements.error.textContent, 'Selecciona un formato.');
});

test('un 429 en la descarga termina en error con mensaje entendible', async () => {
  const harness = createPanelHarness({
    api: {
      inspect: async () => ({
        success: true,
        url: SLIDESHARE_CONTEXT.url,
        title: 'Demo',
        slideCount: 1,
        previewImages: []
      })
    },
    downloadHandler: async () => {
      throw Object.assign(new Error('rate_limited'), { status: 429, retryAfter: 30 });
    }
  });

  await harness.controller.inspect();
  assert.equal(await harness.controller.handleDownload(), null);
  assert.equal(harness.controller.getState(), 'error');
  assert.match(harness.elements.error.textContent, /Demasiadas solicitudes/);
  assert.match(harness.elements.error.textContent, /30 s/);
  assert.equal(harness.elements.download.disabled, true);
});

test('el panel conecta el handler real de descarga y libera el Blob al completar', async () => {
  const downloads = {
    listeners: new Set(),
    calls: [],
    onChanged: {
      addListener(listener) {
        downloads.listeners.add(listener);
      },
      removeListener(listener) {
        downloads.listeners.delete(listener);
      }
    },
    async download(options) {
      this.calls.push(options);
      return 77;
    }
  };
  const revoked = [];
  const urlApi = {
    createObjectURL: () => 'blob:panel-test',
    revokeObjectURL: (url) => revoked.push(url)
  };

  const handler = createDownloadHandler({
    api: {
      async download() {
        return new Response(new Uint8Array([1, 2, 3]), {
          headers: {
            'content-type': 'application/pdf',
            'X-Download-File-Name': 'Demo.pdf'
          }
        });
      }
    },
    browserApi: { downloads },
    progressClient: { get: async () => ({ available: true, progress: { stage: 'done' } }) },
    cryptoApi: { randomUUID: () => PROGRESS_ID },
    urlApi
  });

  const harness = createPanelHarness({
    api: {
      inspect: async () => ({
        success: true,
        url: SLIDESHARE_CONTEXT.url,
        title: 'Demo',
        slideCount: 1,
        previewImages: []
      })
    },
    downloadHandler: handler
  });

  await harness.controller.inspect();
  const result = await harness.controller.handleDownload();

  assert.equal(result.filename, 'Demo.pdf');
  assert.equal(harness.controller.getState(), 'completed');
  assert.match(harness.elements.progress.textContent, /Descarga iniciada: Demo\.pdf/);
  assert.equal(harness.elements.download.disabled, true);
  assert.equal(harness.elements.progress.classList.contains('is-indeterminate'), false);
  assert.deepEqual(downloads.calls, [
    {
      url: 'blob:panel-test',
      filename: 'SlideDownloader/Demo.pdf',
      conflictAction: 'uniquify',
      saveAs: false
    }
  ]);
  assert.deepEqual(revoked, []);

  for (const listener of [...downloads.listeners]) {
    listener({ id: 77, state: { current: 'complete' } });
  }

  assert.deepEqual(revoked, ['blob:panel-test']);
  assert.equal(harness.controller.getState(), 'completed');
});

test('una descarga interrumpida tras iniciarse actualiza el panel a error', async () => {
  const downloads = {
    listeners: new Set(),
    calls: [],
    onChanged: {
      addListener(listener) {
        downloads.listeners.add(listener);
      },
      removeListener(listener) {
        downloads.listeners.delete(listener);
      }
    },
    async download(options) {
      this.calls.push(options);
      return 78;
    }
  };
  const revoked = [];
  const urlApi = {
    createObjectURL: () => 'blob:panel-interrupted',
    revokeObjectURL: (url) => revoked.push(url)
  };

  const handler = createDownloadHandler({
    api: {
      async download() {
        return new Response(new Uint8Array([1]), {
          headers: {
            'content-type': 'application/pdf',
            'X-Download-File-Name': 'Demo.pdf'
          }
        });
      }
    },
    browserApi: { downloads },
    progressClient: { get: async () => ({ available: true, progress: { stage: 'done' } }) },
    cryptoApi: { randomUUID: () => PROGRESS_ID },
    urlApi
  });

  const harness = createPanelHarness({
    api: {
      inspect: async () => ({
        success: true,
        url: SLIDESHARE_CONTEXT.url,
        title: 'Demo',
        slideCount: 1,
        previewImages: []
      })
    },
    downloadHandler: handler
  });

  await harness.controller.inspect();
  await harness.controller.handleDownload();
  assert.equal(harness.controller.getState(), 'completed');

  for (const listener of [...downloads.listeners]) {
    listener({
      id: 78,
      state: { current: 'interrupted' },
      error: { current: 'USER_CANCELED' }
    });
  }

  assert.equal(harness.controller.getState(), 'error');
  assert.equal(harness.elements.error.hidden, false);
  assert.match(harness.elements.error.textContent, /se interrumpió/);
  assert.deepEqual(revoked, ['blob:panel-interrupted']);
});

function createPopupHarness({ tabs = async () => [{ id: 5, url: SLIDESHARE_CONTEXT.url }], reply, openUi } = {}) {
  const elements = {
    status: element('p'),
    detail: element('p'),
    openButton: element('button')
  };
  elements.openButton.disabled = true;

  const browser = {
    tabs: { query: async (...args) => tabs(...args) },
    runtime: {
      sendMessage: async (message) => {
        if (reply) return reply(message);
        return { ok: true, context: SLIDESHARE_CONTEXT };
      }
    }
  };

  const controller = createPopupController({ elements, browser, openUi });
  return { elements, controller, browser };
}

test('el popup actúa como lanzador: detecta la pestaña y abre el panel', async () => {
  const opened = [];
  const harness = createPopupHarness({
    openUi: async (tabId, browser) => {
      opened.push({ tabId, hasBrowser: Boolean(browser) });
      return 'tab';
    }
  });

  assert.equal(await harness.controller.start(), 'slideshare');
  assert.equal(harness.elements.openButton.disabled, false);
  assert.match(harness.elements.status.textContent, /SlideShare detectado/);
  assert.match(harness.elements.detail.textContent, /Abre el panel/);

  assert.equal(await harness.controller.openPanel(), 'tab');
  assert.deepEqual(opened, [{ tabId: 5, hasBrowser: true }]);
  assert.match(harness.elements.detail.textContent, /Panel abierto en una pestaña/);
});

test('el popup deshabilita el botón sin pestaña o con página no compatible', async () => {
  const withoutTab = createPopupHarness({ tabs: async () => [] });
  assert.equal(await withoutTab.controller.start(), null);
  assert.equal(withoutTab.elements.openButton.disabled, true);
  assert.match(withoutTab.elements.status.textContent, /No se encontró una pestaña activa/);

  const unsupported = createPopupHarness({
    tabs: async () => [{ id: 9, url: 'https://example.test/' }],
    reply: async () => ({ ok: true, context: { supported: false } })
  });
  assert.equal(await unsupported.controller.start(), null);
  assert.equal(unsupported.elements.openButton.disabled, true);
  assert.match(unsupported.elements.status.textContent, /Página no compatible/);
});

test('el popup informa si no puede abrir la UI y vuelve a habilitar el botón', async () => {
  const harness = createPopupHarness({
    openUi: async () => {
      throw new Error('ui_open_unavailable');
    }
  });

  await harness.controller.start();
  assert.equal(await harness.controller.openPanel(), null);
  assert.equal(harness.elements.openButton.disabled, false);
  assert.match(harness.elements.detail.textContent, /No se pudo conectar con el servidor/);
});

function createOptionsHarness({ store, documentLike } = {}) {
  const elements = {
    language: element('select'),
    format: element('select'),
    quality: element('select'),
    saveAs: element('input'),
    status: element('div')
  };
  elements.saveAs.type = 'checkbox';
  elements.saveAs.checked = false;

  const localArea = createArea();
  const actualStore =
    store ||
    createStateStore({
      sessionArea: createArea(),
      localArea
    });

  const doc = documentLike || {
    createElement: element
  };

  const controller = createOptionsController({ elements, store: actualStore, documentLike: doc });
  return { elements, controller, store: actualStore, localArea };
}

test('las opciones se cargan, se guardan y sobreviven a una nueva instancia', async () => {
  const localArea = createArea();
  const first = createOptionsHarness({
    store: createStateStore({ sessionArea: createArea(), localArea })
  });

  const initial = await first.controller.start();
  assert.deepEqual(initial, { ...DEFAULT_PREFERENCES });
  assert.equal(first.elements.language.value, 'auto');
  assert.equal(first.elements.format.value, 'pdf');
  assert.equal(first.elements.quality.value, 'sd');
  assert.equal(first.elements.saveAs.checked, false);
  assert.equal(first.elements.format.children.length, 7);
  assert.equal(first.elements.status.textContent, '');

  const saved = await first.controller.update({
    language: 'en',
    format: 'pptx',
    quality: 'hd',
    saveAs: true
  });
  assert.deepEqual(saved, {
    language: 'en',
    format: 'pptx',
    quality: 'hd',
    saveAs: true
  });
  assert.equal(first.elements.status.textContent, 'Preferencias guardadas.');
  assert.equal(first.elements.saveAs.checked, true);

  const second = createOptionsHarness({
    store: createStateStore({ sessionArea: createArea(), localArea })
  });
  assert.deepEqual(await second.controller.start(), {
    language: 'en',
    format: 'pptx',
    quality: 'hd',
    saveAs: true
  });
  assert.equal(second.elements.format.value, 'pptx');
  assert.equal(second.elements.quality.value, 'hd');
});

test('las opciones ignoran valores no permitidos y reportan fallos del almacenamiento', async () => {
  const harness = createOptionsHarness();
  await harness.controller.start();

  assert.deepEqual(
    await harness.controller.update({ format: 'exe', quality: 'ultra', language: 'fr' }),
    { ...DEFAULT_PREFERENCES }
  );
  assert.equal(harness.elements.format.value, 'pdf');

  const failing = createOptionsHarness({
    store: {
      async getPreferences() {
        return { ...DEFAULT_PREFERENCES };
      },
      async savePreferences() {
        throw new Error('storage_failed');
      }
    }
  });
  await failing.controller.start();
  assert.equal(await failing.controller.update({ format: 'docx' }), null);
  assert.match(failing.elements.status.textContent, /No se pudo conectar con el servidor/);
});

async function readUiFile(relative) {
  return fs.readFile(path.join(UI_ROOT, relative), 'utf8');
}

test('las páginas usan scripts locales, controles nativos y textos accesibles', async () => {
  const panel = await readUiFile('panel/panel.html');
  const sidebar = await readUiFile('sidebar/sidebar.html');
  const popup = await readUiFile('popup/popup.html');
  const options = await readUiFile('options/options.html');

  for (const [name, html] of [
    ['panel', panel],
    ['sidebar', sidebar],
    ['popup', popup],
    ['options', options]
  ]) {
    assert.doesNotMatch(html, /<script[^>]+src=["']https?:/i, name);
    assert.doesNotMatch(html, /\son[a-z]+\s*=/i, `${name} no debe usar handlers inline`);
    assert.match(html, /<script type="module" src="[^"]+\.js"><\/script>/, name);
  }

  assert.match(panel, /id="download-button"[^>]*disabled/);
  assert.match(panel, /role="status"/);
  assert.match(panel, /aria-live="polite"/);
  assert.match(panel, /role="alert"/);
  assert.match(panel, /<html lang="es"/);
  assert.match(panel, /<img src="icons\/icon-32\.png" alt=""/);
  assert.match(panel, /<label><input type="radio" name="quality" value="hd"> HD<\/label>/);

  assert.match(sidebar, /href="sidebar\.css"/);
  assert.match(sidebar, /src="sidebar\.js"/);
  assert.match(sidebar, /id="document-section"/);

  assert.match(popup, /id="open-panel"[^>]*disabled/);
  assert.match(popup, /id="options-link"/);
  assert.doesNotMatch(popup, /id="download-button"/);

  assert.match(options, /id="language"/);
  assert.match(options, /id="format"/);
  assert.match(options, /id="quality"/);
  assert.match(options, /id="save-as"/);
  assert.match(options, /no guarda un historial/i);
});

test('el sidebar reutiliza el panel compartido', async () => {
  const sidebarJs = await readUiFile('sidebar/sidebar.js');
  const sidebarCss = await readUiFile('sidebar/sidebar.css');
  const panelCss = await readUiFile('panel/panel.css');

  assert.match(sidebarJs, /import \{ bootstrapPanel \} from '\.\.\/panel\/panel\.js'/);
  assert.match(sidebarJs, /bootstrapPanel\(\)/);
  assert.match(sidebarCss, /@import url\("panel\.css"\)/);
  assert.match(panelCss, /prefers-reduced-motion/);
  assert.match(panelCss, /:focus-visible/);
  assert.match(panelCss, /@media \(min-width: 560px\)/);
  assert.match(panelCss, /prefers-color-scheme/);
});

test('la UI no usa innerHTML ni HTML dinámico con datos externos', async () => {
  for (const relative of [
    'panel/panel.js',
    'popup/popup.js',
    'sidebar/sidebar.js',
    'options/options.js'
  ]) {
    const source = await readUiFile(relative);
    assert.doesNotMatch(source, /\.innerHTML\s*=/, relative);
    assert.doesNotMatch(source, /insertAdjacentHTML|outerHTML|document\.write/, relative);
  }
});

async function pngSize(file) {
  const buffer = await fs.readFile(file);
  assert.deepEqual([...buffer.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20)
  };
}

test('los iconos existen con los tamaños declarados por los manifiestos', async () => {
  for (const size of [16, 32, 48, 128]) {
    const file = path.join(EXTENSION_ROOT, 'assets', 'icons', `icon-${size}.png`);
    assert.deepEqual(await pngSize(file), { width: size, height: size });
  }
});
