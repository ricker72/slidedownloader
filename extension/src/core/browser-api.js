/**
 * Adaptador mínimo sobre las APIs de navegador.
 *
 * El background configura la instancia real (polyfill con promesas); los tests
 * inyectan un mock. No se importa el polyfill aquí para que el módulo sea
 * comprobable en Node.
 */

let configuredApi = null;

/** @param {any} api */
export function setBrowserApi(api) {
  configuredApi = api;
}

/** @returns {any} */
export function getBrowserApi() {
  if (configuredApi) return configuredApi;
  const api = globalThis.browser ?? globalThis.chrome;
  if (!api) throw new Error('browser_api_unavailable');
  return api;
}

/**
 * @param {any} [api]
 * @returns {{ sidePanel: boolean, sidebar: boolean, downloads: boolean, contextMenus: boolean }}
 */
export function getUiCapabilities(api = getBrowserApi()) {
  return {
    sidePanel: Boolean(api?.sidePanel?.setPanelBehavior),
    sidebar: Boolean(api?.sidebarAction?.open),
    downloads: Boolean(api?.downloads?.download),
    contextMenus: Boolean(api?.contextMenus?.create)
  };
}

/**
 * Abre la UI preferida. El fallback crea una pestaña con el panel.
 *
 * @param {number} tabId
 * @param {any} [api]
 * @returns {Promise<'sidePanel'|'sidebar'|'tab'>}
 */
export async function openPreferredUi(tabId, api = getBrowserApi()) {
  if (api?.sidePanel?.open) {
    await api.sidePanel.open({ tabId });
    return 'sidePanel';
  }
  if (api?.sidebarAction?.open) {
    await api.sidebarAction.open();
    return 'sidebar';
  }
  if (!api?.tabs?.create || !api?.runtime?.getURL) {
    throw new Error('ui_open_unavailable');
  }
  await api.tabs.create({ url: api.runtime.getURL('panel.html') });
  return 'tab';
}

/**
 * Activa la apertura del side panel al pulsar la acción, si el navegador lo
 * soporta. Los fallos no deben romper el background.
 *
 * @param {any} [api]
 * @returns {Promise<boolean>}
 */
export async function configureSidePanel(api = getBrowserApi()) {
  if (!api?.sidePanel?.setPanelBehavior) return false;
  try {
    await api.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
    return true;
  } catch {
    return false;
  }
}
