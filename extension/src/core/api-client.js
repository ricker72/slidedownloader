/**
 * Cliente HTTP del backend de SlideDownloader.
 *
 * Independiente del DOM. `fetchImpl` es inyectable para pruebas y para poder
 * adaptar el transporte en el background de la extensión.
 *
 * Reglas:
 * - La URL base se normaliza y se valida.
 * - Cada petición tiene timeout y admite una señal externa.
 * - Los POST de descarga no se reintentan automáticamente.
 * - Los errores llevan status/code/retryAfter para que la UI decida.
 */

export const API_BASE = 'https://slide-downloader.vercel.app';
export const DEFAULT_TIMEOUT_MS = 20000;
export const DEFAULT_DOWNLOAD_TIMEOUT_MS = 120000;

function defaultFetch(...args) {
  if (typeof globalThis.fetch !== 'function') {
    throw new Error('fetch_not_available');
  }
  return globalThis.fetch(...args);
}

function normalizeBaseUrl(value) {
  const trimmed = String(value || '').trim().replace(/\/+$/, '');
  if (!trimmed) throw new Error('invalid_api_base_url');

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('invalid_api_base_url');
  }

  if (!['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password) {
    throw new Error('invalid_api_base_url');
  }

  return trimmed;
}

function makeAbortError() {
  const error = new Error('aborted');
  error.name = 'AbortError';
  error.code = 'aborted';
  return error;
}

function makeTimeoutError() {
  const error = new Error('timeout');
  error.name = 'TimeoutError';
  error.code = 'timeout';
  return error;
}

function createRequestSignal(externalSignal, timeoutMs) {
  const controller = new AbortController();
  let timedOut = false;
  let timer = null;

  const onAbort = () => controller.abort(externalSignal?.reason);

  if (externalSignal) {
    if (externalSignal.aborted) controller.abort(externalSignal.reason);
    else externalSignal.addEventListener('abort', onAbort, { once: true });
  }

  if (Number.isFinite(timeoutMs) && timeoutMs > 0) {
    timer = setTimeout(() => {
      timedOut = true;
      controller.abort(new Error('timeout'));
    }, timeoutMs);
  }

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup() {
      if (timer) clearTimeout(timer);
      externalSignal?.removeEventListener?.('abort', onAbort);
    }
  };
}

async function readJson(response) {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { success: false, error: `invalid_server_response_${response.status}` };
  }
}

async function assertJsonSuccess(response, fallbackCode) {
  const data = await readJson(response);
  if (!response.ok || data.success !== true) {
    const error = new Error(data.error || fallbackCode);
    error.status = response.status;
    error.code = data.code || response.headers.get('X-Error-Code') || fallbackCode;
    error.retryAfter = Number(data.retryAfter) || null;
    throw error;
  }
  return data;
}

/**
 * @param {{ fetchImpl?: Function, baseUrl?: string }} [options]
 */
export function createApiClient({ fetchImpl = defaultFetch, baseUrl = API_BASE } = {}) {
  if (typeof fetchImpl !== 'function') throw new Error('fetch_impl_required');
  const normalizedBaseUrl = normalizeBaseUrl(baseUrl);

  async function request(url, init, { signal, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
    const state = createRequestSignal(signal, timeoutMs);

    if (state.signal.aborted) {
      state.cleanup();
      throw state.didTimeout() ? makeTimeoutError() : makeAbortError();
    }

    try {
      return await fetchImpl(url, { ...init, signal: state.signal });
    } catch (error) {
      if (state.didTimeout()) throw makeTimeoutError();
      if (signal?.aborted || error?.name === 'AbortError' || state.signal.aborted) {
        throw makeAbortError();
      }
      throw error;
    } finally {
      state.cleanup();
    }
  }

  return {
    async inspect(source, url, { signal, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
      if (source === 'slideshare') {
        const response = await request(
          `${normalizedBaseUrl}/api/inspect`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ url })
          },
          { signal, timeoutMs }
        );
        return assertJsonSuccess(response, 'slideshare_inspect_failed');
      }

      if (source === 'scribd') {
        const endpoint = `${normalizedBaseUrl}/api/scribd/inspect?url=${encodeURIComponent(url)}`;
        const response = await request(
          endpoint,
          { headers: { Accept: 'application/json' } },
          { signal, timeoutMs }
        );
        const data = await assertJsonSuccess(response, 'scribd_inspect_failed');
        if (!data.document || typeof data.document !== 'object') {
          throw new Error('invalid_scribd_document_payload');
        }
        return data.document;
      }

      throw new Error('unsupported_source');
    },

    async preview(source, url, { pages = 6, signal, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
      if (source !== 'scribd') throw new Error('preview_not_supported_for_source');

      const safePages = Math.min(Math.max(Number(pages) || 6, 1), 6);
      const endpoint =
        `${normalizedBaseUrl}/api/scribd/preview?url=${encodeURIComponent(url)}&pages=${safePages}`;
      const response = await request(
        endpoint,
        { headers: { Accept: 'application/json' } },
        { signal, timeoutMs }
      );
      const data = await assertJsonSuccess(response, 'scribd_preview_failed');
      if (!data.preview || !Array.isArray(data.preview.pages)) {
        throw new Error('invalid_scribd_preview_payload');
      }
      return data.preview;
    },

    async download(source, payload, { signal, timeoutMs = DEFAULT_DOWNLOAD_TIMEOUT_MS } = {}) {
      const endpoint =
        source === 'slideshare'
          ? `${normalizedBaseUrl}/api/download`
          : source === 'scribd'
            ? `${normalizedBaseUrl}/api/scribd/download`
            : null;

      if (!endpoint) throw new Error('unsupported_source');

      const response = await request(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: '*/*' },
          body: JSON.stringify(payload)
        },
        { signal, timeoutMs }
      );

      if (!response.ok) {
        const data = await readJson(response);
        const error = new Error(data.error || `download_failed_${response.status}`);
        error.status = response.status;
        error.code =
          data.code || response.headers.get('X-Error-Code') || `download_failed_${response.status}`;
        error.retryAfter = Number(data.retryAfter) || null;
        throw error;
      }

      const contentType = response.headers.get('content-type') || '';
      if (/application\/json/i.test(contentType)) {
        const data = await readJson(response);
        const error = new Error(data.error || 'server_did_not_return_file');
        error.status = response.status;
        error.code = 'server_did_not_return_file';
        throw error;
      }

      return response;
    }
  };
}
