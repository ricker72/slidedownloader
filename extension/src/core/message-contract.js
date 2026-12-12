/**
 * Contrato de mensajería entre content scripts, UI y background.
 *
 * - Lista blanca de tipos; nunca se ejecutan funciones por nombre.
 * - El contexto de página se revalida aquí, no se confía en el remitente.
 * - El remitente de un content script debe ser una pestaña real en un host
 *   aprobado; el de la UI debe ser una página de la propia extensión.
 */

import { classifySourceUrl } from './url-validator.js';
import { classifyHost } from '../detection/source-rules.js';

export const MESSAGE_TYPES = Object.freeze({
  PAGE_CONTEXT: 'SLIDEDOWNLOADER_PAGE_CONTEXT',
  GET_ACTIVE_CONTEXT: 'SLIDEDOWNLOADER_GET_ACTIVE_CONTEXT',
  ACTIVE_CONTEXT: 'SLIDEDOWNLOADER_ACTIVE_CONTEXT',
  OPEN_PANEL: 'SLIDEDOWNLOADER_OPEN_PANEL',
  DOWNLOAD_REQUEST: 'SLIDEDOWNLOADER_DOWNLOAD_REQUEST',
  DOWNLOAD_STATE: 'SLIDEDOWNLOADER_DOWNLOAD_STATE'
});

const TYPES = new Set(Object.values(MESSAGE_TYPES));

/**
 * @param {any} type
 * @returns {boolean}
 */
export function isKnownMessageType(type) {
  return typeof type === 'string' && TYPES.has(type);
}

/**
 * Normaliza el payload de contexto. Devuelve `null` si no es válido.
 * Solo conserva los campos aprobados.
 *
 * @param {any} message
 * @returns {{supported: false} | {supported: true, source: 'slideshare'|'scribd', url: string} | null}
 */
export function normalizePageContextMessage(message) {
  if (!message || message.type !== MESSAGE_TYPES.PAGE_CONTEXT) return null;

  const payload = message.payload;
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  if (payload.supported === false) return { supported: false };
  if (!['slideshare', 'scribd'].includes(payload.source)) return null;
  if (typeof payload.url !== 'string') return null;

  const result = classifySourceUrl(payload.url);
  if (!result.ok || result.source !== payload.source) return null;

  return { supported: true, source: result.source, url: result.url };
}

/**
 * @param {any} message
 * @returns {boolean}
 */
export function isValidPageContextMessage(message) {
  return normalizePageContextMessage(message) !== null;
}

/**
 * Remitente de content script: pestaña real y host aprobado. Para un contexto
 * compatible, la fuente del remitente debe coincidir con la declarada.
 *
 * @param {any} sender
 * @param {any} message
 * @param {{ extensionId?: string|null }} [options]
 * @returns {boolean}
 */
export function isTrustedPageContextSender(sender, message, { extensionId = null } = {}) {
  if (!sender || typeof sender !== 'object') return false;
  if (extensionId && sender.id !== extensionId) return false;
  if (!Number.isInteger(sender.tab?.id)) return false;

  const pageUrl = sender.url || sender.tab?.url;
  if (typeof pageUrl !== 'string' || pageUrl.length > 2048) return false;

  let parsed;
  try {
    parsed = new URL(pageUrl);
  } catch {
    return false;
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) return false;

  const hostSource = classifyHost(parsed.hostname);
  if (!hostSource) return false;

  if (message?.payload?.supported === false) return true;

  const normalized = normalizePageContextMessage(message);
  return normalized?.supported === true && normalized.source === hostSource;
}

/**
 * Remitente de una página de la propia extensión (panel, popup, options).
 *
 * @param {any} sender
 * @param {{ extensionId?: string|null, extensionOrigin?: string|null }} [options]
 * @returns {boolean}
 */
export function isTrustedExtensionSender(sender, { extensionId = null, extensionOrigin = null } = {}) {
  if (!sender || typeof sender !== 'object') return false;
  if (extensionId && sender.id !== extensionId) return false;
  if (typeof sender.url !== 'string') return false;
  if (extensionOrigin) return sender.url.startsWith(extensionOrigin);
  return /^(?:chrome-extension|moz-extension):\/\//i.test(sender.url);
}

/**
 * @param {any} message
 * @returns {boolean}
 */
export function isValidGetActiveContextMessage(message) {
  if (!message || message.type !== MESSAGE_TYPES.GET_ACTIVE_CONTEXT) return false;
  return message.tabId === undefined || (Number.isInteger(message.tabId) && message.tabId >= 0);
}

/**
 * @param {any} message
 * @returns {boolean}
 */
export function isValidOpenPanelMessage(message) {
  if (!message || message.type !== MESSAGE_TYPES.OPEN_PANEL) return false;
  return message.tabId === undefined || (Number.isInteger(message.tabId) && message.tabId >= 0);
}

/**
 * Resuelve el tabId de un mensaje: el explícito (solo UI) o el del remitente.
 *
 * @param {any} message
 * @param {any} sender
 * @returns {number|null}
 */
export function resolveTabId(message, sender) {
  if (Number.isInteger(message?.tabId) && message.tabId >= 0) return message.tabId;
  if (Number.isInteger(sender?.tab?.id) && sender.tab.id >= 0) return sender.tab.id;
  return null;
}
