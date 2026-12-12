/**
 * Detección local de la página actual.
 *
 * No realiza peticiones de red ni lee cookies, storage o el DOM de terceros.
 * Solo clasifica `location.href` y devuelve el contexto mínimo que necesita
 * el background.
 */

import { classifySourceUrl } from '../core/url-validator.js';

/**
 * @param {{ href?: string }} [locationLike]
 * @returns {{ supported: true, source: 'slideshare'|'scribd', url: string } | { supported: false, reason: string }}
 */
export function detectCurrentPage(locationLike = globalThis.location) {
  const href = typeof locationLike?.href === 'string' ? locationLike.href : '';
  const result = classifySourceUrl(href);
  if (!result.ok) return { supported: false, reason: result.error };

  return {
    supported: true,
    source: result.source,
    url: result.url
  };
}

/**
 * Firma estable para evitar reenviar el mismo contexto. No incluye datos
 * sensibles: solo fuente + URL pública normalizada o el origen no compatible.
 *
 * @param {ReturnType<typeof detectCurrentPage>} detected
 * @param {{ origin?: string }} [locationLike]
 * @returns {string}
 */
export function pageContextSignature(detected, locationLike = globalThis.location) {
  if (detected.supported) return `${detected.source}:${detected.url}`;
  return `unsupported:${String(locationLike?.origin || '')}`;
}
