/**
 * Nombres de archivo seguros para descargas.
 *
 * El nombre puede venir de `X-Download-File-Name`, `Content-Disposition` o del
 * título del documento. Ninguna de esas fuentes es de confianza: se decodifica
 * de forma protegida y se elimina cualquier ruta, separador, control o nombre
 * reservado de Windows antes de entregarlo a la API de descargas.
 */

const MAX_BASE_LENGTH = 100;
const MAX_EXTENSION_LENGTH = 8;
const WINDOWS_RESERVED_RE = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i;
const BIDI_CONTROLS_RE = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;

/**
 * Decodifica un valor de cabecera sin romper la descarga si está mal formado.
 * @param {unknown} value
 * @returns {string}
 */
export function decodeHeader(value) {
  if (typeof value !== 'string' || !value) return '';
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Lee `filename*=UTF-8''...` y `filename="..."` de Content-Disposition.
 * @param {string} value
 * @returns {string}
 */
export function readDispositionFilename(value) {
  if (typeof value !== 'string' || !value) return '';

  const extended = value.match(/filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i);
  if (extended) {
    return decodeHeader(extended[1].trim().replace(/^["']|["']$/g, ''));
  }

  const plain = value.match(/filename\s*=\s*("([^"]*)"|[^;]+)/i);
  if (plain) {
    return decodeHeader(String(plain[2] ?? plain[1] ?? '').trim().replace(/^["']|["']$/g, ''));
  }

  return '';
}

/**
 * Extensión final en minúsculas, sin puntos ni caracteres raros.
 * @param {unknown} value
 * @returns {string}
 */
export function getExtension(value) {
  const match = String(value ?? '').match(/\.([a-z0-9]{1,8})$/i);
  return match ? match[1].toLowerCase() : 'bin';
}

/**
 * Limpia un nombre y garantiza una extensión conocida.
 *
 * - NFKC para normalizar formas Unicode.
 * - Sin controles, bidi, separadores de ruta ni caracteres reservados.
 * - Sin `..` ni rutas absolutas.
 * - Sin nombres reservados de Windows (`CON`, `NUL`, `COM1`...).
 * - Longitud acotada para no romper el sistema de archivos.
 *
 * @param {unknown} rawName
 * @param {unknown} [extension]
 * @returns {string}
 */
export function sanitizeFilename(rawName, extension) {
  const ext = String(extension ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, MAX_EXTENSION_LENGTH);

  let base = String(rawName ?? '')
    .normalize('NFKC')
    .replace(BIDI_CONTROLS_RE, '')
    .replace(/[\u0000-\u001f\u007f]/g, '_')
    .replace(/\.[a-z0-9]{1,8}$/i, '')
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\.\./g, '_')
    .replace(/^[.\s_]+|[.\s_]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  base = [...base].slice(0, MAX_BASE_LENGTH).join('').replace(/^[.\s_]+|[.\s_]+$/g, '');

  if (!base) base = 'presentacion';
  if (WINDOWS_RESERVED_RE.test(base)) base = `_${base}`;

  return `${base}.${ext || 'bin'}`;
}

/**
 * Resuelve el nombre final a partir de las cabeceras y un fallback.
 *
 * `fallbackExtension` es la extensión del formato solicitado (por ejemplo
 * `pdf`). Se usa cuando ni las cabeceras ni el título incluyen extensión.
 *
 * @param {{
 *   encodedName?: string,
 *   disposition?: string,
 *   preferredFilename?: string,
 *   fallbackExtension?: string
 * }} sources
 * @returns {string}
 */
export function resolveDownloadFilename({
  encodedName = '',
  disposition = '',
  preferredFilename = '',
  fallbackExtension = ''
} = {}) {
  const preferred = typeof preferredFilename === 'string' ? preferredFilename : '';
  const candidate = decodeHeader(encodedName) || readDispositionFilename(disposition) || preferred;
  const preferredExtension = getExtension(preferred);
  const candidateExtension = getExtension(candidate);
  const normalizedFallback = String(fallbackExtension ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, MAX_EXTENSION_LENGTH);
  const extension =
    candidateExtension !== 'bin'
      ? candidateExtension
      : preferredExtension !== 'bin'
        ? preferredExtension
        : normalizedFallback || 'bin';

  return sanitizeFilename(candidate || `presentacion.${extension}`, extension);
}
