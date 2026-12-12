/**
 * Controlador del panel compartido (Chromium) y del sidebar (Firefox).
 *
 * La lógica es independiente del DOM real: recibe un mapa de elementos y un
 * documento mínimos, de modo que puede probarse en Node. La inspección se
 * inicia al abrir la interfaz, nunca desde el content script.
 *
 * La conexión real con la descarga se inyecta en la Fase 6; este módulo ya
 * modela todos los estados y transiciones de la UI.
 */

import { getBrowserApi } from '../../core/browser-api.js';
import { createApiClient } from '../../core/api-client.js';
import { createDownloadHandler } from '../../core/download-manager.js';
import { createProgressClient } from '../../core/progress-manager.js';
import { classifySourceUrl } from '../../core/url-validator.js';
import {
  normalizeSlideShareInspection,
  normalizeScribdInspection
} from '../../core/contracts.js';
import { getFormatsForSource } from '../../core/format-catalog.js';
import { normalizeError } from '../../core/error-normalizer.js';
import {
  createStateStore,
  DEFAULT_PREFERENCES
} from '../../core/state-store.js';
import { MESSAGE_TYPES } from '../../core/message-contract.js';

export const UI_STATES = Object.freeze([
  'unsupported',
  'detected',
  'inspecting',
  'ready',
  'not_downloadable',
  'limit_exceeded',
  'generating',
  'saving',
  'completed',
  'warning',
  'error'
]);

const TRANSITIONS = Object.freeze({
  unsupported: new Set(['detected', 'inspecting', 'error', 'unsupported']),
  detected: new Set(['inspecting', 'unsupported', 'error']),
  inspecting: new Set(['detected', 'ready', 'not_downloadable', 'limit_exceeded', 'warning', 'error', 'unsupported']),
  ready: new Set(['generating', 'inspecting', 'unsupported', 'error']),
  not_downloadable: new Set(['inspecting', 'unsupported', 'error']),
  limit_exceeded: new Set(['inspecting', 'unsupported', 'error']),
  warning: new Set(['generating', 'inspecting', 'unsupported', 'error']),
  generating: new Set(['saving', 'ready', 'error']),
  saving: new Set(['completed', 'error']),
  completed: new Set(['inspecting', 'generating', 'unsupported', 'error']),
  error: new Set(['inspecting', 'detected', 'unsupported'])
});

const SOURCE_LABELS = Object.freeze({ slideshare: 'SlideShare', scribd: 'Scribd' });
const MAX_SLIDESHARE_PREVIEWS = 24;
const DATA_IMAGE_RE = /^data:image\/(?:png|jpeg|webp);base64,/i;

/**
 * @param {any} value
 * @returns {string}
 */
function safeImageUrl(value) {
  if (typeof value !== 'string') return '';
  if (DATA_IMAGE_RE.test(value)) return value;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' ? parsed.href : '';
  } catch {
    return '';
  }
}

/**
 * @param {{
 *   elements: any,
 *   browser: any,
 *   api?: ReturnType<typeof createApiClient>,
 *   documentLike?: any,
 *   locationLike?: any,
 *   preferences?: typeof DEFAULT_PREFERENCES,
 *   downloadHandler?: null | ((args: any) => Promise<any>),
 *   onStateChange?: null | ((state: string, detail: any) => void)
 * }} options
 */
export function createPanelController({
  elements,
  browser,
  api = createApiClient(),
  documentLike = globalThis.document,
  locationLike = globalThis.location,
  preferences = DEFAULT_PREFERENCES,
  downloadHandler = null,
  onStateChange = null
}) {
  let state = 'unsupported';
  let context = null;
  let inspection = null;
  let busy = false;

  function setStatus(message) {
    elements.progress.textContent = message;
  }

  function showError(error, explicitMessage = null) {
    const normalized = normalizeError(error, { source: context?.source || null });
    elements.error.hidden = false;
    elements.error.textContent = explicitMessage || normalized.message;
    return normalized;
  }

  function clearError() {
    elements.error.hidden = true;
    elements.error.textContent = '';
  }

  function setState(next, { message = null } = {}) {
    if (!UI_STATES.includes(next)) throw new Error(`unknown_ui_state:${next}`);
    if (next !== state && !TRANSITIONS[state]?.has(next)) {
      throw new Error(`invalid_ui_transition:${state}->${next}`);
    }
    state = next;

    const showDocument = ['ready', 'not_downloadable', 'limit_exceeded', 'warning', 'generating', 'saving', 'completed'].includes(
      state
    );
    elements.empty.hidden = showDocument;
    elements.section.hidden = !showDocument;
    const enabled = (state === 'ready' || state === 'warning') && !busy;
    elements.download.disabled = !enabled;
    elements.progress.classList?.toggle?.('is-indeterminate', state === 'generating');

    if (message !== null) setStatus(message);
    onStateChange?.(state, { message });
  }

  function renderPreview(urls, source) {
    elements.preview.replaceChildren();
    const limit = source === 'scribd' ? 6 : MAX_SLIDESHARE_PREVIEWS;
    const candidates = Array.isArray(urls) ? urls : [];
    let rendered = 0;

    for (const candidate of candidates) {
      if (rendered >= limit) break;
      const safeSource = safeImageUrl(candidate);
      if (!safeSource) continue;

      const image = documentLike.createElement('img');
      image.src = safeSource;
      image.alt = `Vista previa ${rendered + 1}`;
      image.width = 320;
      image.height = 200;
      image.loading = 'lazy';
      elements.preview.append(image);
      rendered += 1;
    }

    if (rendered === 0) {
      elements.previewNote.textContent = 'Vista previa no disponible.';
    } else if (candidates.length > rendered) {
      elements.previewNote.textContent = `Mostrando ${rendered} de ${candidates.length} vistas previas.`;
    } else {
      elements.previewNote.textContent = '';
    }
  }

  function renderFormats(source) {
    elements.formats.replaceChildren();
    const formats = getFormatsForSource(source);
    const preferred = formats.some((format) => format.id === preferences.format)
      ? preferences.format
      : formats.some((format) => format.id === 'pdf')
        ? 'pdf'
        : formats[0]?.id;

    for (const format of formats) {
      const label = documentLike.createElement('label');
      const input = documentLike.createElement('input');
      input.type = 'radio';
      input.name = 'format';
      input.value = format.id;
      input.checked = format.id === preferred;
      label.append(input, documentLike.createTextNode(format.label));
      elements.formats.append(label);
    }
  }

  function selectQuality() {
    const radios = documentLike.querySelectorAll?.('input[name="quality"]') || [];
    for (const radio of radios) {
      radio.checked = radio.value === preferences.quality;
    }
  }

  function renderInspection() {
    elements.title.textContent = inspection.title;
    elements.source.textContent = SOURCE_LABELS[inspection.source] || inspection.source;
    elements.meta.textContent =
      inspection.source === 'slideshare'
        ? `${inspection.slideCount} diapositivas${inspection.author ? ` · ${inspection.author}` : ''}`
        : `${inspection.pageCount} páginas`;
    elements.sourceLabel.textContent = `${SOURCE_LABELS[inspection.source] || inspection.source} detectado`;
    renderPreview(inspection.previewImages || [], inspection.source);
    renderFormats(inspection.source);
    selectQuality();
  }

  function renderUnsupported() {
    elements.empty.hidden = false;
    elements.section.hidden = true;
    elements.download.disabled = true;
  }

  async function resolveTabId() {
    try {
      const href = typeof locationLike?.href === 'string' ? locationLike.href : '';
      const raw = new URL(href).searchParams.get('tabId');
      if (raw !== null && /^\d+$/.test(raw)) {
        const explicit = Number(raw);
        if (Number.isInteger(explicit) && explicit >= 0) return explicit;
      }
    } catch {
      // Sin URL parseable se consulta la pestaña activa.
    }

    const tabs = await browser.tabs.query({ active: true, currentWindow: true });
    return Number.isInteger(tabs?.[0]?.id) ? tabs[0].id : null;
  }

  async function loadContext(tabId) {
    const reply = await browser.runtime.sendMessage({
      type: MESSAGE_TYPES.GET_ACTIVE_CONTEXT,
      tabId
    });
    return reply?.ok ? reply.context : null;
  }

  async function inspect() {
    clearError();
    setState('inspecting', { message: 'Buscando la pestaña activa…' });

    let tabId = null;
    try {
      tabId = await resolveTabId();
    } catch {
      tabId = null;
    }

    if (tabId === null) {
      setState('unsupported', {
        message: 'No se encontró una pestaña activa. Abre SlideShare o Scribd y vuelve a intentarlo.'
      });
      renderUnsupported();
      return null;
    }

    let stored = null;
    try {
      stored = await loadContext(tabId);
    } catch {
      stored = null;
    }

    if (!stored?.supported) {
      setState('detected', { message: 'No hay un documento compatible en esta pestaña.' });
      setState('unsupported', {
        message: 'Abre una página pública de SlideShare o Scribd y vuelve a abrir el panel.'
      });
      renderUnsupported();
      return null;
    }

    const classified = classifySourceUrl(stored.url);
    if (!classified.ok || classified.source !== stored.source) {
      const error = new Error('La página actual ya no es compatible.');
      showError(error, 'La página actual ya no es compatible.');
      setState('error', { message: 'La página actual ya no es compatible.' });
      return null;
    }

    context = { source: classified.source, url: classified.url };
    setState('detected', { message: `${SOURCE_LABELS[context.source]} detectado. Analizando documento…` });
    setState('inspecting', { message: 'Analizando documento…' });

    let raw;
    try {
      raw = await api.inspect(context.source, context.url);
    } catch (error) {
      showError(error);
      setState('error', { message: 'No se pudo analizar el documento.' });
      return null;
    }

    let previewFailed = false;
    try {
      inspection =
        context.source === 'slideshare'
          ? normalizeSlideShareInspection(raw)
          : normalizeScribdInspection(raw);

      if (context.source === 'scribd' && inspection.downloadable) {
        try {
          const preview = await api.preview('scribd', context.url, { pages: 6 });
          inspection.previewImages = preview.pages
            .filter((page) => typeof page.image === 'string')
            .map((page) => page.image)
            .slice(0, 6);
        } catch {
          previewFailed = true;
        }
      }

      renderInspection();
    } catch (error) {
      showError(error);
      setState('error', { message: 'La respuesta del servidor no es válida.' });
      return null;
    }

    if (context.source === 'scribd' && !inspection.downloadable) {
      setState('not_downloadable', {
        message: 'El autor no permite descargar este documento.'
      });
      return inspection;
    }

    if (context.source === 'scribd' && inspection.pageCount > inspection.maxPages) {
      setState('limit_exceeded', {
        message: `El documento supera el máximo de ${inspection.maxPages} páginas.`
      });
      return inspection;
    }

    if (previewFailed) {
      setState('warning', {
        message: 'No se pudo cargar la vista previa, pero el documento se puede descargar.'
      });
      return inspection;
    }

    if (context.source === 'slideshare' && inspection.challengeDetected) {
      setState('warning', {
        message: 'La inspección fue parcial. Revisa el documento antes de descargar.'
      });
      return inspection;
    }

    setState('ready', { message: 'Documento analizado. Elige formato y calidad.' });
    return inspection;
  }

  function selectedFormat() {
    const selected = documentLike.querySelector('input[name="format"]:checked');
    return typeof selected?.value === 'string' ? selected.value : '';
  }

  function selectedQuality() {
    const selected = documentLike.querySelector('input[name="quality"]:checked');
    return typeof selected?.value === 'string' ? selected.value : preferences.quality;
  }

  async function handleDownload() {
    if (busy || !context || !inspection) return null;
    if (state !== 'ready' && state !== 'warning') return null;

    const format = selectedFormat();
    if (!format) {
      showError(new Error('Selecciona un formato.'), 'Selecciona un formato.');
      return null;
    }

    if (!downloadHandler) {
      setStatus('La descarga no está disponible en este navegador.');
      return null;
    }

    busy = true;
    clearError();
    setState('generating', { message: 'Generando el archivo en SlideDownloader…' });

    try {
      const result = await downloadHandler({
        context,
        inspection,
        format,
        quality: selectedQuality(),
        setState,
        setStatus,
        showError
      });
      if (state === 'generating') setState('saving', { message: 'Guardando el archivo…' });
      if (result?.filename && (state === 'saving' || state === 'generating')) {
        setState('completed', { message: `Descarga iniciada: ${result.filename}` });
      } else if (state === 'saving') {
        setState('completed', { message: 'Descarga iniciada.' });
      }
      return result;
    } catch (error) {
      const normalized = showError(error);
      if (normalized?.retryAfter) {
        elements.error.textContent = `${normalized.message} Podrás intentarlo de nuevo en ${normalized.retryAfter} s.`;
      }
      setState('error', { message: 'No se pudo completar la descarga.' });
      return null;
    } finally {
      busy = false;
      elements.download.disabled = !(state === 'ready' || state === 'warning');
    }
  }

  return {
    start: inspect,
    inspect,
    handleDownload,
    setState,
    getState: () => state,
    getContext: () => context,
    getInspection: () => inspection
  };
}

/** @param {string} id */
function required(selector) {
  const element = globalThis.document?.querySelector(selector);
  if (!element) throw new Error(`missing_element:${selector}`);
  return element;
}

export async function bootstrapPanel({ browser = getBrowserApi(), api } = {}) {
  const documentLike = globalThis.document;
  const elements = {
    empty: required('#empty-state'),
    section: required('#document-section'),
    title: required('#document-title'),
    source: required('#document-source'),
    meta: required('#document-meta'),
    preview: required('#preview-grid'),
    previewNote: required('#preview-note'),
    formats: required('#format-options'),
    download: required('#download-button'),
    progress: required('#progress-region'),
    error: required('#error-region'),
    sourceLabel: required('#source-label')
  };

  const resolvedApi = api || createApiClient();

  let preferences = DEFAULT_PREFERENCES;
  try {
    if (browser?.storage?.session && browser?.storage?.local) {
      const store = createStateStore({
        sessionArea: browser.storage.session,
        localArea: browser.storage.local
      });
      preferences = await store.getPreferences();
    }
  } catch {
    // Preferencias por defecto si el almacenamiento no está disponible.
  }

  let progressClient = null;
  try {
    progressClient = createProgressClient();
  } catch {
    // El progreso es opcional; la descarga sigue funcionando sin él.
  }

  const downloadHandler = createDownloadHandler({
    api: resolvedApi,
    browserApi: browser,
    progressClient,
    saveAs: preferences.saveAs
  });

  if (typeof globalThis.addEventListener === 'function') {
    globalThis.addEventListener('pagehide', () => downloadHandler.cancel(), { once: true });
  }

  documentLike.documentElement.dataset.uiState = 'unsupported';
  const controller = createPanelController({
    elements,
    browser,
    api: resolvedApi,
    documentLike,
    locationLike: globalThis.location,
    preferences,
    downloadHandler,
    onStateChange: (state) => {
      documentLike.documentElement.dataset.uiState = state;
    }
  });

  elements.download.addEventListener('click', () => {
    controller.handleDownload();
  });

  await controller.start();
  return controller;
}

const uiMode = globalThis.document?.documentElement?.dataset?.slidedownloaderUi;
if (uiMode === 'panel') {
  bootstrapPanel().catch((error) => {
    const progress = globalThis.document?.querySelector('#progress-region');
    if (progress) progress.textContent = normalizeError(error).message;
  });
}
