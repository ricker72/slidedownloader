/**
 * Identificadores y polling de progreso de generación.
 *
 * El backend expone `/api/progress/:id` como best-effort: en Vercel cada
 * petición puede caer en otra instancia y devolver 404. La UI debe degradar a
 * un estado indeterminado y nunca afirmar que el servidor canceló el trabajo.
 */

import { API_BASE } from './api-client.js';

export const DEFAULT_POLL_INTERVAL_MS = 2000;
export const DEFAULT_MAX_POLLS = 150;
export const MIN_POLL_INTERVAL_MS = 250;
export const MAX_POLL_INTERVAL_MS = 2000;

const TERMINAL_STAGES = new Set(['done', 'failed']);
const PROGRESS_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * UUID criptográfico para operaciones de descarga. Nunca usar Math.random().
 * @param {{ randomUUID?: () => string }} [cryptoApi]
 * @returns {string}
 */
export function createProgressId(cryptoApi = globalThis.crypto) {
  if (typeof cryptoApi?.randomUUID !== 'function') {
    throw new Error('secure_random_uuid_unavailable');
  }
  const id = cryptoApi.randomUUID();
  if (typeof id !== 'string' || !PROGRESS_ID_RE.test(id)) {
    throw new Error('invalid_progress_id');
  }
  return id;
}

/** @param {unknown} progress */
export function isTerminalProgress(progress) {
  return Boolean(progress && TERMINAL_STAGES.has(progress.stage));
}

/**
 * Mensaje breve y acotado para la región de estado del panel.
 * @param {any} progress
 * @returns {string}
 */
export function describeProgress(progress) {
  if (!progress || typeof progress !== 'object') return 'Generando el archivo…';

  const rawPercent = Number(progress.percent);
  const percent = Number.isFinite(rawPercent)
    ? ` ${Math.min(Math.max(Math.round(rawPercent), 0), 100)} %`
    : '';

  switch (progress.stage) {
    case 'preparing':
      return 'Preparando el documento…';
    case 'analyzing':
      return `Analizando el documento…${percent}`;
    case 'downloading-images': {
      const current = Math.max(0, Math.round(Number(progress.current) || 0));
      const total = Math.max(0, Math.round(Number(progress.total) || 0));
      return total > 0
        ? `Descargando imágenes ${current}/${total}…${percent}`
        : `Descargando imágenes…${percent}`;
    }
    case 'generating-file':
      return `Generando el archivo…${percent}`;
    case 'done':
      return 'Archivo generado. Guardando…';
    case 'failed':
      return 'La generación falló en el servidor.';
    default:
      return 'Generando el archivo…';
  }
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

/**
 * Cliente mínimo del endpoint de progreso.
 * @param {{ fetchImpl?: Function, baseUrl?: string }} [options]
 */
export function createProgressClient({ fetchImpl = globalThis.fetch, baseUrl = API_BASE } = {}) {
  if (typeof fetchImpl !== 'function') throw new Error('fetch_impl_required');
  const normalizedBaseUrl = normalizeBaseUrl(baseUrl);

  return {
    /**
     * @param {string} id
     * @returns {Promise<{ available: false } | { available: true, progress: any }>}
     */
    async get(id) {
      if (typeof id !== 'string' || !PROGRESS_ID_RE.test(id)) {
        throw new Error('invalid_progress_id');
      }

      const response = await fetchImpl(
        `${normalizedBaseUrl}/api/progress/${encodeURIComponent(id)}`,
        { headers: { Accept: 'application/json' } }
      );

      if (response.status === 404) return { available: false };

      const text = await response.text();
      let data = {};
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = {};
        }
      }

      if (!response.ok || data.success !== true) {
        const error = new Error(data.error || `progress_http_${response.status}`);
        error.status = response.status;
        error.code = data.code || `progress_http_${response.status}`;
        throw error;
      }

      return { available: true, progress: data.progress ?? null };
    }
  };
}

const defaultTimers = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (id) => clearTimeout(id)
};

/**
 * Polling acotado con setTimeout encadenado (nunca setInterval).
 *
 * @param {{
 *   client: { get: (id?: string) => Promise<any> },
 *   id?: string,
 *   intervalMs?: number,
 *   maxPolls?: number,
 *   onUpdate?: (progress: any) => void,
 *   onUnavailable?: (detail: { code: string, error?: any }) => void,
 *   timers?: { setTimeout: Function, clearTimeout: Function }
 * }} options
 */
export function createProgressPoller({
  client,
  id,
  intervalMs = DEFAULT_POLL_INTERVAL_MS,
  maxPolls = DEFAULT_MAX_POLLS,
  onUpdate = () => {},
  onUnavailable = () => {},
  timers = defaultTimers
} = {}) {
  if (!client || typeof client.get !== 'function') throw new Error('progress_client_required');

  const interval = Math.min(
    Math.max(Number(intervalMs) || DEFAULT_POLL_INTERVAL_MS, MIN_POLL_INTERVAL_MS),
    MAX_POLL_INTERVAL_MS
  );
  const limit = Math.max(1, Math.floor(Number(maxPolls) || DEFAULT_MAX_POLLS));

  let stopped = true;
  let finished = false;
  let timer = null;
  let polls = 0;
  let unavailableNotified = false;

  function notifyUnavailable(detail) {
    if (unavailableNotified) return;
    unavailableNotified = true;
    try {
      onUnavailable(detail);
    } catch {
      // La UI no debe romper el polling por su propio callback.
    }
  }

  function stop() {
    stopped = true;
    finished = true;
    if (timer !== null) {
      timers.clearTimeout(timer);
      timer = null;
    }
  }

  async function tick() {
    if (stopped) return;

    polls += 1;
    let result;
    try {
      result = await client.get(id);
    } catch (error) {
      if (stopped) return;
      stop();
      notifyUnavailable({
        code: error?.status === 404 ? 'progress_unavailable' : 'progress_error',
        error
      });
      return;
    }

    if (stopped) return;

    if (result?.available === false) {
      stop();
      notifyUnavailable({ code: 'progress_unavailable' });
      return;
    }

    const progress = result?.progress;
    if (progress) {
      try {
        onUpdate(progress);
      } catch {
        // Un fallo de render no debe detener la descarga.
      }
      if (isTerminalProgress(progress)) {
        stop();
        return;
      }
    }

    if (polls >= limit) {
      stop();
      notifyUnavailable({ code: 'progress_exhausted' });
      return;
    }

    timer = timers.setTimeout(() => {
      timer = null;
      tick();
    }, interval);
  }

  return {
    /** @returns {Promise<void>} Resuelve tras el primer intento. */
    async start() {
      if (finished || !stopped) return;
      stopped = false;
      await tick();
    },
    stop,
    isRunning: () => !stopped,
    getPollCount: () => polls
  };
}
