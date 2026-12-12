/**
 * Background (service worker en Chromium, event page en Firefox).
 *
 * Responsabilidades de esta fase:
 * - Guardar el contexto mínimo por pestaña.
 * - Responder a la UI con el contexto de la pestaña activa.
 * - Crear el menú contextual de forma idempotente, sin descargar nada.
 *
 * No inicia inspecciones ni descargas automáticas.
 */

import browser from 'webextension-polyfill';

import {
  MESSAGE_TYPES,
  normalizePageContextMessage,
  isTrustedPageContextSender,
  isTrustedExtensionSender,
  isValidGetActiveContextMessage,
  isValidOpenPanelMessage,
  resolveTabId
} from '../core/message-contract.js';
import {
  createStateStore,
  configureStateStore,
  saveTabContext,
  getTabContext,
  clearTabContext
} from '../core/state-store.js';
import {
  setBrowserApi,
  getUiCapabilities,
  openPreferredUi,
  configureSidePanel
} from '../core/browser-api.js';
import { classifySourceUrl } from '../core/url-validator.js';

const MENU_ID = 'slidedownloader-analyze-link';

setBrowserApi(browser);
configureStateStore(
  createStateStore({
    sessionArea: browser.storage.session,
    localArea: browser.storage.local
  })
);

const extensionId = browser.runtime.id;
const extensionOrigin = browser.runtime.getURL('');

/**
 * @param {any} message
 * @param {any} sender
 * @returns {Promise<{ok: boolean, [key: string]: any}|undefined>}
 */
async function handleMessage(message, sender) {
  if (!message || typeof message !== 'object') return undefined;

  if (message.type === MESSAGE_TYPES.PAGE_CONTEXT) {
    const context = normalizePageContextMessage(message);
    if (!context) return { ok: false, reason: 'invalid_context' };
    if (!isTrustedPageContextSender(sender, message, { extensionId })) {
      return { ok: false, reason: 'untrusted_sender' };
    }

    const tabId = Number.isInteger(sender.tab?.id) ? sender.tab.id : null;
    if (tabId === null) return { ok: false, reason: 'tab_not_found' };

    try {
      const saved = await saveTabContext(tabId, context);
      return saved ? { ok: true } : { ok: false, reason: 'invalid_context' };
    } catch {
      return { ok: false, reason: 'storage_failed' };
    }
  }

  if (message.type === MESSAGE_TYPES.GET_ACTIVE_CONTEXT) {
    if (!isValidGetActiveContextMessage(message)) {
      return { ok: false, reason: 'invalid_message' };
    }
    if (!isTrustedExtensionSender(sender, { extensionId, extensionOrigin })) {
      return { ok: false, reason: 'untrusted_sender' };
    }

    const tabId = resolveTabId(message, sender);
    if (tabId === null) return { ok: false, reason: 'tab_not_found' };

    try {
      return { ok: true, context: await getTabContext(tabId) };
    } catch {
      return { ok: false, reason: 'storage_failed' };
    }
  }

  if (message.type === MESSAGE_TYPES.OPEN_PANEL) {
    if (!isValidOpenPanelMessage(message)) {
      return { ok: false, reason: 'invalid_message' };
    }
    if (!isTrustedExtensionSender(sender, { extensionId, extensionOrigin })) {
      return { ok: false, reason: 'untrusted_sender' };
    }

    const tabId = resolveTabId(message, sender);
    if (tabId === null) return { ok: false, reason: 'tab_not_found' };

    try {
      return { ok: true, ui: await openPreferredUi(tabId, browser) };
    } catch {
      return { ok: false, reason: 'ui_open_failed' };
    }
  }

  return undefined;
}

browser.runtime.onMessage.addListener((message, sender) => handleMessage(message, sender));

async function ensureContextMenu() {
  if (!browser.contextMenus?.create) return;
  try {
    await browser.contextMenus.removeAll();
  } catch {
    // En algunos arranques no hay menú previo; no es un error.
  }
  try {
    await browser.contextMenus.create({
      id: MENU_ID,
      title: 'Analizar con SlideDownloader',
      contexts: ['link']
    });
  } catch {
    // Un menú duplicado no debe romper el background.
  }
}

browser.runtime.onInstalled.addListener(() => {
  ensureContextMenu();
  configureSidePanel(browser);
});

browser.runtime.onStartup?.addListener(() => {
  configureSidePanel(browser);
});

browser.contextMenus?.onClicked?.addListener((info) => {
  if (info.menuItemId !== MENU_ID) return;
  if (typeof info.linkUrl !== 'string') return;
  // Solo se valida el enlace. La UI de fases posteriores lo mostrará y pedirá
  // confirmación; el menú nunca inicia una descarga por sí solo.
  if (!classifySourceUrl(info.linkUrl).ok) return;
});

browser.tabs?.onRemoved?.addListener((tabId) => {
  clearTabContext(tabId).catch(() => {
    // La pestaña pudo cerrarse antes de guardar contexto; no hay nada que hacer.
  });
});

// La acción abre la UI solo cuando el manifiesto ya declara una página de UI.
// En esta fase aún no existe; las fases de interfaz la añaden.
browser.action?.onClicked?.addListener(async (tab) => {
  if (!Number.isInteger(tab?.id)) return;
  const manifest = browser.runtime.getManifest();
  const hasUi = Boolean(
    manifest.action?.default_popup ||
      manifest.side_panel?.default_path ||
      manifest.sidebar_action?.default_panel
  );
  if (!hasUi) return;
  if (getUiCapabilities(browser).sidePanel) return;
  await openPreferredUi(tab.id, browser).catch(() => {});
});
