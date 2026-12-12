/**
 * Catálogo de formatos realmente aceptados por el backend.
 * SlideShare admite además TXT y Markdown; Scribd no.
 */

export const SLIDESHARE_FORMATS = Object.freeze([
  { id: 'pptx', label: 'PowerPoint', extension: 'pptx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' },
  { id: 'ppsx', label: 'Presentación', extension: 'ppsx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.slideshow' },
  { id: 'potx', label: 'Plantilla', extension: 'potx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.template' },
  { id: 'pdf', label: 'PDF', extension: 'pdf', mime: 'application/pdf' },
  { id: 'docx', label: 'Word', extension: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
  { id: 'txt', label: 'Texto', extension: 'txt', mime: 'text/plain' },
  { id: 'md', label: 'Markdown', extension: 'md', mime: 'text/markdown' }
]);

export const SCRIBD_FORMATS = Object.freeze([
  { id: 'pdf', label: 'PDF', extension: 'pdf', mime: 'application/pdf' },
  { id: 'pptx', label: 'PowerPoint', extension: 'pptx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' },
  { id: 'ppsx', label: 'Presentación', extension: 'ppsx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.slideshow' },
  { id: 'potx', label: 'Plantilla', extension: 'potx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.template' },
  { id: 'docx', label: 'Word', extension: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }
]);

export const DOWNLOAD_QUALITIES = Object.freeze(['sd', 'hd']);

/**
 * @param {'slideshare'|'scribd'|string} source
 * @returns {Array<{id: string, label: string, extension: string, mime: string}>}
 */
export function getFormatsForSource(source) {
  if (source === 'slideshare') return [...SLIDESHARE_FORMATS];
  if (source === 'scribd') return [...SCRIBD_FORMATS];
  return [];
}

/**
 * @param {'slideshare'|'scribd'|string} source
 * @param {string} id
 * @returns {{id: string, label: string, extension: string, mime: string} | null}
 */
export function getFormatById(source, id) {
  const wanted = String(id || '').toLowerCase();
  return getFormatsForSource(source).find((format) => format.id === wanted) || null;
}

/**
 * Cruza el catálogo con capacidades declaradas por el servidor, sin inventar
 * formatos. Si el servidor no declara capacidades, se conserva el catálogo.
 *
 * @param {'slideshare'|'scribd'|string} source
 * @param {string[]|null|undefined} supported
 */
export function selectFormats(source, supported) {
  const formats = getFormatsForSource(source);
  if (!Array.isArray(supported) || !supported.length) return formats;
  const allowed = new Set(supported.map((value) => String(value).toLowerCase()));
  const filtered = formats.filter((format) => allowed.has(format.id));
  return filtered.length ? filtered : formats;
}
