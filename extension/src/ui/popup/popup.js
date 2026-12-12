/**
 * Popup: lanzador rápido. No duplica la inspección completa; muestra si la
 * pestaña es compatible y abre el panel/sidebar.
 */

import { getBrowserApi, openPreferredUi } from '../../core/browser-api.js';
import { MESSAGE_TYPES } from '../../core/message-contract.js';
import { classifySourceUrl } from '../../core/url-validator.js';
import { normalizeError } from '../../core/error-normalizer.js';

const SOURCE_LABELS = Object.freeze({ slideshare: 'SlideShare', scribd: 'Scribd' });

/**
 * @param {{
 *   elements: any,
 *   browser: any,
 *   openUi?: (tabId: number, api: any) => Promise<string>
 * }} options
 */
export function createPopupController({ elements, browser, openUi = openPreferredUi }) {
  let tabId = null;
  let supported = false;

  function setStatus(status, detail = '') {
    elements.status.textContent = status;
    elements.detail.textContent = detail;
  }

  async function start() {
    try {
      const tabs = await browser.tabs.query({ active: true, currentWindow: true });
      const tab = tabs?.[0];
      if (!Number.isInteger(tab?.id)) {
        setStatus('No se encontró una pestaña activa.', 'Abre SlideShare o Scribd y vuelve a intentarlo.');
        elements.openButton.disabled = true;
        return null;
      }

      tabId = tab.id;
      let stored = null;
      try {
        const reply = await browser.runtime.sendMessage({
          type: MESSAGE_TYPES.GET_ACTIVE_CONTEXT,
          tabId
        });
        stored = reply?.ok ? reply.context : null;
      } catch {
        stored = null;
      }

      const detected = stored?.supported
        ? { source: stored.source, url: stored.url }
        : classifySourceUrl(tab.url);

      if (detected?.ok === false) {
        setStatus('Página no compatible.', 'Abre una página pública de SlideShare o Scribd.');
        elements.openButton.disabled = true;
        supported = false;
        return null;
      }

      const source = stored?.supported ? stored.source : detected.source;
      if (!SOURCE_LABELS[source] || !classifySourceUrl(stored?.supported ? stored.url : tab.url).ok) {
        setStatus('Página no compatible.', 'Abre una página pública de SlideShare o Scribd.');
        elements.openButton.disabled = true;
        supported = false;
        return null;
      }

      supported = true;
      setStatus(`${SOURCE_LABELS[source]} detectado.`, 'Abre el panel para analizar y descargar el documento.');
      elements.openButton.disabled = false;
      return source;
    } catch (error) {
      setStatus('No se pudo comprobar la pestaña.', normalizeError(error).message);
      elements.openButton.disabled = true;
      return null;
    }
  }

  async function openPanel() {
    if (tabId === null || !supported) return null;
    elements.openButton.disabled = true;
    elements.detail.textContent = 'Abriendo el panel…';
    try {
      const ui = await openUi(tabId, browser);
      elements.detail.textContent =
        ui === 'tab' ? 'Panel abierto en una pestaña.' : 'Panel abierto.';
      return ui;
    } catch (error) {
      elements.detail.textContent = normalizeError(error).message;
      return null;
    } finally {
      elements.openButton.disabled = false;
    }
  }

  return { start, openPanel };
}

export async function bootstrapPopup({ browser = getBrowserApi() } = {}) {
  const documentLike = globalThis.document;
  const elements = {
    status: documentLike.querySelector('#popup-status'),
    detail: documentLike.querySelector('#popup-detail'),
    openButton: documentLike.querySelector('#open-panel')
  };
  if (!elements.status || !elements.detail || !elements.openButton) {
    throw new Error('popup_elements_missing');
  }

  const controller = createPopupController({ elements, browser });
  elements.openButton.addEventListener('click', () => {
    controller.openPanel();
  });
  await controller.start();
  return controller;
}

const uiMode = globalThis.document?.documentElement?.dataset?.slidedownloaderUi;
if (uiMode === 'popup') {
  bootstrapPopup().catch((error) => {
    const status = globalThis.document?.querySelector('#popup-status');
    if (status) status.textContent = normalizeError(error).message;
  });
}
