/**
 * Página de opciones: persiste solo las preferencias aprobadas.
 */

import { getBrowserApi } from '../../core/browser-api.js';
import { createStateStore, DEFAULT_PREFERENCES } from '../../core/state-store.js';
import { SLIDESHARE_FORMATS, SCRIBD_FORMATS } from '../../core/format-catalog.js';
import { normalizeError } from '../../core/error-normalizer.js';

const FORMATS = [...SLIDESHARE_FORMATS, ...SCRIBD_FORMATS].reduce((map, format) => {
  if (!map.has(format.id)) map.set(format.id, format);
  return map;
}, new Map());

/**
 * @param {{ elements: any, store: any }} options
 */
export function createOptionsController({ elements, store, documentLike = globalThis.document }) {
  let current = { ...DEFAULT_PREFERENCES };

  function apply(preferences) {
    current = { ...DEFAULT_PREFERENCES, ...preferences };
    elements.language.value = current.language;
    elements.format.value = current.format;
    elements.quality.value = current.quality;
    elements.saveAs.checked = current.saveAs;
  }

  function renderFormats() {
    elements.format.replaceChildren();
    for (const format of FORMATS.values()) {
      const option = documentLike.createElement('option');
      option.value = format.id;
      option.textContent = format.label;
      elements.format.append(option);
    }
  }

  async function start() {
    renderFormats();
    apply(await store.getPreferences());
    return current;
  }

  async function update(partial) {
    try {
      const saved = await store.savePreferences(partial);
      apply(saved);
      elements.status.textContent = 'Preferencias guardadas.';
      return saved;
    } catch (error) {
      elements.status.textContent = normalizeError(error).message;
      return null;
    }
  }

  return { start, update, getPreferences: () => ({ ...current }) };
}

export async function bootstrapOptions({ browser = getBrowserApi() } = {}) {
  const documentLike = globalThis.document;
  const elements = {
    language: documentLike.querySelector('#language'),
    format: documentLike.querySelector('#format'),
    quality: documentLike.querySelector('#quality'),
    saveAs: documentLike.querySelector('#save-as'),
    status: documentLike.querySelector('#options-status')
  };
  if (Object.values(elements).some((element) => !element)) {
    throw new Error('options_elements_missing');
  }

  const store = createStateStore({
    sessionArea: browser.storage?.session || {
      get: async () => ({}),
      set: async () => {},
      remove: async () => {}
    },
    localArea: browser.storage.local
  });

  const controller = createOptionsController({ elements, store });
  await controller.start();

  elements.language.addEventListener('change', () => controller.update({ language: elements.language.value }));
  elements.format.addEventListener('change', () => controller.update({ format: elements.format.value }));
  elements.quality.addEventListener('change', () => controller.update({ quality: elements.quality.value }));
  elements.saveAs.addEventListener('change', () => controller.update({ saveAs: elements.saveAs.checked }));

  return controller;
}

const uiMode = globalThis.document?.documentElement?.dataset?.slidedownloaderUi;
if (uiMode === 'options') {
  bootstrapOptions().catch((error) => {
    const status = globalThis.document?.querySelector('#options-status');
    if (status) status.textContent = normalizeError(error).message;
  });
}
