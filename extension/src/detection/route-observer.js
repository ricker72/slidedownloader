/**
 * Observa cambios de ruta en sitios SPA sin intervalos perpetuos.
 *
 * - popstate, hashchange y pageshow cubren navegación del historial.
 * - MutationObserver cubre pushState/replaceState que mutan el DOM.
 * - Las comprobaciones se agrupan con un debounce corto.
 *
 * Todas las dependencias son inyectables para poder probar el comportamiento
 * sin un navegador real.
 */

export const DEFAULT_DEBOUNCE_MS = 120;

/**
 * @param {() => void} callback
 * @param {{
 *   window?: any,
 *   document?: any,
 *   MutationObserver?: any,
 *   setTimeout?: (callback: () => void, ms: number) => any,
 *   clearTimeout?: (timer: any) => void,
 *   debounceMs?: number
 * }} [options]
 * @returns {() => void} limpieza
 */
export function observeRouteChanges(callback, options = {}) {
  if (typeof callback !== 'function') throw new Error('callback_required');

  const windowLike = options.window ?? globalThis;
  const documentLike = options.document ?? globalThis.document;
  const MutationObserverImpl = options.MutationObserver ?? globalThis.MutationObserver;
  const setTimeoutImpl = options.setTimeout ?? globalThis.setTimeout;
  const clearTimeoutImpl = options.clearTimeout ?? globalThis.clearTimeout;
  const debounceMs = Number.isFinite(options.debounceMs) ? options.debounceMs : DEFAULT_DEBOUNCE_MS;

  if (typeof setTimeoutImpl !== 'function' || typeof clearTimeoutImpl !== 'function') {
    throw new Error('timer_api_required');
  }

  let currentHref = readHref(windowLike);
  let timer = null;

  const check = () => {
    timer = null;
    const nextHref = readHref(windowLike);
    if (nextHref === currentHref) return;
    currentHref = nextHref;
    callback();
  };

  const scheduleCheck = () => {
    if (timer !== null) return;
    timer = setTimeoutImpl(check, debounceMs);
  };

  const listeners = ['popstate', 'hashchange', 'pageshow'];
  const canListen = typeof windowLike?.addEventListener === 'function';
  if (canListen) {
    for (const eventName of listeners) {
      windowLike.addEventListener(eventName, scheduleCheck);
    }
  }

  let observer = null;
  const root = documentLike?.documentElement;
  if (root && typeof MutationObserverImpl === 'function') {
    observer = new MutationObserverImpl(scheduleCheck);
    observer.observe(root, { childList: true, subtree: true });
  }

  return () => {
    if (timer !== null) {
      clearTimeoutImpl(timer);
      timer = null;
    }
    if (canListen) {
      for (const eventName of listeners) {
        windowLike.removeEventListener(eventName, scheduleCheck);
      }
    }
    observer?.disconnect();
  };
}

/**
 * @param {any} windowLike
 * @returns {string}
 */
function readHref(windowLike) {
  try {
    return String(windowLike?.location?.href ?? '');
  } catch {
    return '';
  }
}
