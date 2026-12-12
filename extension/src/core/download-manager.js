/**
 * Construcción de payloads, lectura de metadatos y guardado de la respuesta
 * binaria del backend.
 *
 * La descarga real ocurre desde una página privilegiada de la extensión: se
 * ejecuta el POST, se lee el Blob, se resuelve el nombre con las cabeceras y se
 * entrega a `downloads.download` o, si la API no existe, a un enlace temporal.
 */

import { getFormatsForSource } from './format-catalog.js';
import { resolveDownloadFilename } from './filename.js';
import { classifySourceUrl } from './url-validator.js';
import {
  createProgressId,
  createProgressPoller,
  describeProgress
} from './progress-manager.js';

const SLIDESHARE_FORMATS = new Set(getFormatsForSource('slideshare').map((format) => format.id));
const SCRIBD_FORMATS = new Set(getFormatsForSource('scribd').map((format) => format.id));
const QUALITIES = new Set(['sd', 'hd']);
const PROGRESS_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DOWNLOAD_FOLDER = 'SlideDownloader/';
const MAX_WARNINGS = 10;
const MAX_WARNING_LENGTH = 300;
const DEFAULT_OBJECT_URL_REVOKE_DELAY_MS = 60000;

function requireSourceUrl(url, source, errorCode) {
  if (typeof url !== 'string' || !url) throw new Error(errorCode);
  const classified = classifySourceUrl(url);
  if (!classified.ok || classified.source !== source) throw new Error(errorCode);
  return classified.url;
}

function requireFormat(formats, format) {
  if (!formats.has(format)) throw new Error('unsupported_format');
}

function requireQuality(quality) {
  if (!QUALITIES.has(quality)) throw new Error('unsupported_quality');
}

/**
 * Payload exacto de `POST /api/download`.
 * @param {{
 *   url: string,
 *   format: string,
 *   quality: string,
 *   inspection: any,
 *   progressId?: string
 * }} input
 */
export function buildSlideShareDownloadPayload({ url, format, quality, inspection, progressId }) {
  if (!inspection || inspection.source !== 'slideshare') {
    throw new Error('slideshare_inspection_required');
  }

  const normalizedUrl = requireSourceUrl(url, 'slideshare', 'slideshare_inspection_required');
  requireFormat(SLIDESHARE_FORMATS, format);
  requireQuality(quality);

  if (progressId !== undefined && progressId !== null) {
    if (typeof progressId !== 'string' || !PROGRESS_ID_RE.test(progressId)) {
      throw new Error('invalid_progress_id');
    }
  }

  const payload = {
    url: normalizedUrl,
    format,
    quality,
    title: String(inspection.title || 'Presentación'),
    imageUrls: Array.isArray(inspection.previewImages) ? [...inspection.previewImages] : []
  };

  if (progressId) payload.progressId = progressId;
  return payload;
}

/**
 * Payload exacto de `POST /api/scribd/download`.
 * @param {{ url: string, format: string, quality: string, inspection: any }} input
 */
export function buildScribdDownloadPayload({ url, format, quality, inspection }) {
  if (!inspection || inspection.source !== 'scribd') throw new Error('scribd_inspection_required');
  if (inspection.downloadable !== true) throw new Error('document_not_downloadable');

  if (!Number.isInteger(inspection.pageCount) || inspection.pageCount < 1) {
    throw new Error('invalid_page_count');
  }
  if (inspection.maxPages && inspection.pageCount > inspection.maxPages) {
    throw new Error('page_limit_exceeded');
  }

  const normalizedUrl = requireSourceUrl(url, 'scribd', 'scribd_inspection_required');
  requireFormat(SCRIBD_FORMATS, format);
  requireQuality(quality);

  return { url: normalizedUrl, format, quality };
}

/**
 * Lee y acota metadatos de las cabeceras `X-Download-*`.
 * @param {Headers | { get: (name: string) => string | null } | null | undefined} headers
 */
export function readDownloadMetadata(headers) {
  const read = (name) => {
    try {
      return String(headers?.get?.(name) ?? '').trim();
    } catch {
      return '';
    }
  };
  const decode = (value) => {
    if (!value) return '';
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  };
  const number = (value) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  };

  const warnings = decode(read('X-Download-Warnings'))
    .split('|')
    .map((warning) => warning.trim().slice(0, MAX_WARNING_LENGTH))
    .filter(Boolean)
    .slice(0, MAX_WARNINGS);

  return {
    title: decode(read('X-Download-Title')),
    format: decode(read('X-Download-Format')),
    quality: decode(read('X-Download-Quality')),
    source: decode(read('X-Download-Source')),
    slideCount: number(read('X-Download-Slides')),
    totalPages: number(read('X-Download-Total-Pages')),
    failedSlides: number(read('X-Download-Failed-Slides')),
    warnings
  };
}

function readHeader(headers, name) {
  try {
    return String(headers?.get?.(name) ?? '');
  } catch {
    return '';
  }
}

function makeResponseError(status, { message = '', code = '', retryAfter = null } = {}) {
  const error = new Error(message || `download_http_${status}`);
  if (status) error.status = status;
  if (code) error.code = code;
  if (retryAfter) error.retryAfter = retryAfter;
  return error;
}

async function readErrorBody(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

function retryAfterFrom(response, body) {
  const fromBody = Number(body?.retryAfter);
  if (Number.isFinite(fromBody) && fromBody > 0) return Math.ceil(fromBody);
  const fromHeader = Number(readHeader(response.headers, 'Retry-After'));
  return Number.isFinite(fromHeader) && fromHeader > 0 ? Math.ceil(fromHeader) : null;
}

/**
 * Guarda una respuesta binaria del backend.
 *
 * @param {Response} response
 * @param {{
 *   browserApi: any,
 *   preferredFilename?: string,
 *   fallbackExtension?: string,
 *   saveAs?: boolean,
 *   onState?: (state: any) => void,
 *   documentLike?: any,
 *   urlApi?: { createObjectURL: Function, revokeObjectURL: Function },
 *   schedule?: (fn: () => void, delayMs?: number) => any,
 *   revokeDelayMs?: number
 * }} options
 * @returns {Promise<{
 *   downloadId: number | null,
 *   filename: string,
 *   size: number,
 *   objectUrl: string,
 *   metadata: any,
 *   pendingCompletion: boolean
 * }>}
 */
export async function saveResponseAsDownload(
  response,
  {
    browserApi,
    preferredFilename = '',
    fallbackExtension = '',
    saveAs = false,
    onState = () => {},
    documentLike = globalThis.document,
    urlApi = globalThis.URL,
    schedule = (fn, delayMs) => setTimeout(fn, delayMs),
    revokeDelayMs = DEFAULT_OBJECT_URL_REVOKE_DELAY_MS
  } = {}
) {
  if (!response || typeof response !== 'object' || typeof response.blob !== 'function') {
    throw new Error('invalid_download_response');
  }

  if (!response.ok) {
    const body = await readErrorBody(response);
    throw makeResponseError(response.status, {
      message: body.error || `download_http_${response.status}`,
      code: body.code || readHeader(response.headers, 'X-Error-Code') || `download_http_${response.status}`,
      retryAfter: retryAfterFrom(response, body)
    });
  }

  const contentType = readHeader(response.headers, 'content-type');
  if (/application\/json/i.test(contentType)) {
    const body = await readErrorBody(response);
    throw makeResponseError(response.status, {
      message: body.error || 'server_did_not_return_file',
      code: body.code || readHeader(response.headers, 'X-Error-Code') || 'server_did_not_return_file',
      retryAfter: retryAfterFrom(response, body)
    });
  }

  const encodedName = readHeader(response.headers, 'X-Download-File-Name');
  const disposition = readHeader(response.headers, 'Content-Disposition');
  const filename = resolveDownloadFilename({
    encodedName,
    disposition,
    preferredFilename,
    fallbackExtension
  });
  const metadata = readDownloadMetadata(response.headers);

  const blob = await response.blob();
  if (!blob || !Number(blob.size)) throw new Error('empty_download');

  if (typeof urlApi?.createObjectURL !== 'function' || typeof urlApi?.revokeObjectURL !== 'function') {
    throw new Error('object_url_unavailable');
  }

  const objectUrl = urlApi.createObjectURL(blob);
  let revoked = false;
  const revokeOnce = () => {
    if (revoked) return;
    revoked = true;
    try {
      urlApi.revokeObjectURL(objectUrl);
    } catch {
      // El navegador puede haber invalidado ya el URL al cerrar el documento.
    }
  };

  const notify = (state) => {
    try {
      onState({ filename, size: blob.size, metadata, ...state });
    } catch {
      // La descarga no debe fallar por un error de render.
    }
  };

  const downloadsApi = browserApi?.downloads;
  if (typeof downloadsApi?.download === 'function') {
    let downloadId = null;
    let settled = false;
    const earlyEvents = [];
    let listenerAttached = false;

    const cleanup = () => {
      if (!listenerAttached) return;
      try {
        downloadsApi.onChanged?.removeListener?.(handleChange);
      } catch {
        // Algunos motores no permiten quitar un listener ya destruido.
      }
      listenerAttached = false;
    };

    const handleChange = (delta) => {
      if (settled) return;
      if (downloadId === null) {
        earlyEvents.push(delta);
        return;
      }
      if (delta?.id !== downloadId) return;

      const current = delta?.state?.current;
      if (current === 'complete') {
        settled = true;
        cleanup();
        notify({ status: 'complete', downloadId });
        revokeOnce();
      } else if (current === 'interrupted') {
        settled = true;
        cleanup();
        notify({
          status: 'interrupted',
          downloadId,
          error: String(delta?.error?.current || 'download_interrupted')
        });
        revokeOnce();
      }
    };

    if (typeof downloadsApi.onChanged?.addListener === 'function') {
      // El listener se registra antes de iniciar la transferencia para no
      // perder un evento "complete" de un archivo muy pequeño.
      downloadsApi.onChanged.addListener(handleChange);
      listenerAttached = true;
    }

    try {
      downloadId = await downloadsApi.download({
        url: objectUrl,
        filename: `${DOWNLOAD_FOLDER}${filename}`,
        conflictAction: 'uniquify',
        saveAs: Boolean(saveAs)
      });
    } catch (error) {
      cleanup();
      revokeOnce();
      throw error;
    }

    const pendingCompletion = listenerAttached;
    if (pendingCompletion) {
      for (const delta of earlyEvents.splice(0)) handleChange(delta);
    } else {
      // Sin eventos no se puede saber cuándo termina; se libera con un margen
      // amplio para que el navegador haya consumido el Blob.
      schedule(revokeOnce, revokeDelayMs);
    }

    notify({ status: 'saving', downloadId });
    return {
      downloadId,
      filename,
      size: blob.size,
      objectUrl,
      metadata,
      pendingCompletion
    };
  }

  const link = documentLike?.createElement?.('a');
  if (!link || typeof link.click !== 'function') {
    revokeOnce();
    throw new Error('download_unavailable');
  }

  link.href = objectUrl;
  link.download = filename;
  link.rel = 'noopener';
  try {
    documentLike.body?.append?.(link);
    link.click();
    link.remove?.();
  } catch (error) {
    revokeOnce();
    throw error;
  }

  notify({ status: 'saving', downloadId: null, fallback: true });
  schedule(revokeOnce, revokeDelayMs);

  return {
    downloadId: null,
    filename,
    size: blob.size,
    objectUrl,
    metadata,
    pendingCompletion: false
  };
}

/**
 * Orquesta el flujo completo de descarga para el panel.
 *
 * - SlideShare crea un `progressId` y consulta el progreso en paralelo.
 * - Scribd no tiene progreso de generación: la UI queda indeterminada.
 * - Solo se llama a `api.download` una vez; no hay reintentos automáticos.
 *
 * @param {{
 *   api: { download: Function },
 *   browserApi: any,
 *   progressClient?: any,
 *   cryptoApi?: { randomUUID: () => string },
 *   saveAs?: boolean,
 *   onTransferState?: (state: any) => void,
 *   urlApi?: any,
 *   documentLike?: any,
 *   schedule?: Function,
 *   revokeDelayMs?: number,
 *   timers?: { setTimeout: Function, clearTimeout: Function },
 *   downloadTimeoutMs?: number
 * }} options
 */
export function createDownloadHandler({
  api,
  browserApi,
  progressClient = null,
  cryptoApi = globalThis.crypto,
  saveAs = false,
  onTransferState = () => {},
  urlApi = globalThis.URL,
  documentLike = globalThis.document,
  schedule,
  revokeDelayMs,
  timers,
  downloadTimeoutMs
} = {}) {
  if (!api || typeof api.download !== 'function') throw new Error('api_download_required');
  if (!browserApi) throw new Error('browser_api_required');

  let activePoller = null;
  let activeController = null;

  async function download({
    context,
    inspection,
    format,
    quality,
    setState = () => {},
    setStatus = () => {},
    showError = null
  }) {
    const source = context?.source;
    const controller = new AbortController();
    activeController = controller;

    let poller = null;
    try {
      let payload;

      if (source === 'slideshare') {
        const progressId = createProgressId(cryptoApi);
        payload = buildSlideShareDownloadPayload({
          url: context.url,
          format,
          quality,
          inspection,
          progressId
        });

        if (progressClient) {
          poller = createProgressPoller({
            client: progressClient,
            id: progressId,
            timers,
            onUpdate: (progress) => setStatus(describeProgress(progress)),
            onUnavailable: () =>
              setStatus('Generando el archivo… (el progreso detallado no está disponible)')
          });
          activePoller = poller;
        }
      } else if (source === 'scribd') {
        payload = buildScribdDownloadPayload({
          url: context.url,
          format,
          quality,
          inspection
        });
        setStatus('Generando el archivo en Scribd…');
      } else {
        throw new Error('unsupported_source');
      }

      const responsePromise = api.download(source, payload, {
        signal: controller.signal,
        ...(downloadTimeoutMs ? { timeoutMs: downloadTimeoutMs } : {})
      });

      // El progreso es best-effort y no debe retrasar el POST de descarga.
      if (poller) void poller.start();

      const response = await responsePromise;
      poller?.stop();

      const saved = await saveResponseAsDownload(response, {
        browserApi,
        preferredFilename: inspection?.title || '',
        fallbackExtension: format,
        saveAs,
        urlApi,
        documentLike,
        schedule,
        revokeDelayMs,
        onState: (state) => {
          if (state.status === 'saving') {
            setState('saving');
            setStatus('Guardando el archivo…');
          } else if (state.status === 'complete') {
            setState('completed');
            setStatus(`Descarga completada: ${state.filename}`);
          } else if (state.status === 'interrupted') {
            const message = 'La descarga se interrumpió. Vuelve a intentarlo.';
            if (typeof showError === 'function') {
              showError(new Error('download_interrupted'), message);
            }
            setState('error');
            setStatus(message);
          }
          onTransferState(state);
        }
      });

      return saved;
    } finally {
      poller?.stop();
      activePoller = null;
      activeController = null;
    }
  }

  download.cancel = () => {
    activePoller?.stop();
    try {
      activeController?.abort();
    } catch {
      // La señal puede haber terminado ya.
    }
  };

  return download;
}
