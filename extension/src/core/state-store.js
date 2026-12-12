/**
 * Almacenamiento mínimo de la extensión.
 *
 * - Contexto por pestaña en `storage.session` (se pierde al cerrar el
 *   navegador y no se usa como historial).
 * - Preferencias del usuario en `storage.local`.
 *
 * Nunca se guardan cookies, credenciales, HTML de terceros ni historial de
 * navegación. Las áreas de almacenamiento se inyectan para poder probar el
 * módulo sin navegador.
 */

import { SLIDESHARE_FORMATS, SCRIBD_FORMATS } from './format-catalog.js';

const TAB_CONTEXT_PREFIX = 'tabContext:';
const PREFERENCES_KEY = 'preferences';

const ALLOWED_FORMATS = new Set(
  [...SLIDESHARE_FORMATS, ...SCRIBD_FORMATS].map((format) => format.id)
);
const ALLOWED_QUALITIES = new Set(['sd', 'hd']);
const ALLOWED_LANGUAGES = new Set(['auto', 'es', 'en', 'pt']);

export const DEFAULT_PREFERENCES = Object.freeze({
  language: 'auto',
  format: 'pdf',
  quality: 'sd',
  saveAs: false
});

let defaultStore = null;

/**
 * @param {ReturnType<typeof createStateStore>|null} store
 */
export function configureStateStore(store) {
  defaultStore = store;
}

function getDefaultStore() {
  if (!defaultStore) throw new Error('state_store_not_configured');
  return defaultStore;
}

/**
 * @param {any} value
 * @returns {number}
 */
function assertTabId(value) {
  if (!Number.isInteger(value) || value < 0) throw new Error('invalid_tab_id');
  return value;
}

/**
 * @param {any} payload
 * @returns {{supported: false} | {supported: true, source: string, url: string} | null}
 */
function sanitizeTabContext(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  if (payload.supported === false) return { supported: false };
  if (payload.supported !== true) return null;
  if (!['slideshare', 'scribd'].includes(payload.source)) return null;
  if (typeof payload.url !== 'string' || !payload.url || payload.url.length > 2048) return null;
  return { supported: true, source: payload.source, url: payload.url };
}

/**
 * @param {any} partial
 * @param {typeof DEFAULT_PREFERENCES} base
 * @returns {typeof DEFAULT_PREFERENCES}
 */
function sanitizePreferences(partial, base) {
  const next = { ...base };
  if (!partial || typeof partial !== 'object' || Array.isArray(partial)) return next;

  if (typeof partial.format === 'string' && ALLOWED_FORMATS.has(partial.format)) {
    next.format = partial.format;
  }
  if (typeof partial.quality === 'string' && ALLOWED_QUALITIES.has(partial.quality)) {
    next.quality = partial.quality;
  }
  if (typeof partial.saveAs === 'boolean') {
    next.saveAs = partial.saveAs;
  }
  if (typeof partial.language === 'string' && ALLOWED_LANGUAGES.has(partial.language)) {
    next.language = partial.language;
  }
  return next;
}

/**
 * @param {{ sessionArea: any, localArea: any }} areas
 */
export function createStateStore({ sessionArea, localArea } = {}) {
  if (!sessionArea || typeof sessionArea.get !== 'function' || typeof sessionArea.set !== 'function') {
    throw new Error('session_area_required');
  }
  if (!localArea || typeof localArea.get !== 'function' || typeof localArea.set !== 'function') {
    throw new Error('local_area_required');
  }

  async function saveTabContext(tabId, payload) {
    const id = assertTabId(tabId);
    const context = sanitizeTabContext(payload);
    if (!context) return false;
    await sessionArea.set({ [`${TAB_CONTEXT_PREFIX}${id}`]: context });
    return true;
  }

  async function getTabContext(tabId) {
    const id = assertTabId(tabId);
    const key = `${TAB_CONTEXT_PREFIX}${id}`;
    const stored = await sessionArea.get(key);
    return sanitizeTabContext(stored?.[key]);
  }

  async function clearTabContext(tabId) {
    const id = assertTabId(tabId);
    await sessionArea.remove(`${TAB_CONTEXT_PREFIX}${id}`);
  }

  async function getPreferences() {
    const stored = await localArea.get(PREFERENCES_KEY);
    return sanitizePreferences(stored?.[PREFERENCES_KEY], DEFAULT_PREFERENCES);
  }

  async function savePreferences(partial) {
    const current = await getPreferences();
    const next = sanitizePreferences(partial, current);
    await localArea.set({ [PREFERENCES_KEY]: next });
    return next;
  }

  return { saveTabContext, getTabContext, clearTabContext, getPreferences, savePreferences };
}

/** @param {number} tabId @param {any} payload */
export async function saveTabContext(tabId, payload) {
  return getDefaultStore().saveTabContext(tabId, payload);
}

/** @param {number} tabId */
export async function getTabContext(tabId) {
  return getDefaultStore().getTabContext(tabId);
}

/** @param {number} tabId */
export async function clearTabContext(tabId) {
  return getDefaultStore().clearTabContext(tabId);
}

export async function getPreferences() {
  return getDefaultStore().getPreferences();
}

/** @param {any} partial */
export async function savePreferences(partial) {
  return getDefaultStore().savePreferences(partial);
}
