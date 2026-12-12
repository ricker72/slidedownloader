/**
 * Validación y clasificación de URLs de origen.
 *
 * No basta con que la cadena contenga "slideshare.net": el host debe ser el
 * dominio exacto o un subdominio real. También se rechazan credenciales,
 * puertos, protocolos no HTTP(S) y rutas que no correspondan a un documento.
 */

export const SOURCE_HOSTS = Object.freeze({
  slideshare: Object.freeze(['slideshare.net']),
  scribd: Object.freeze(['scribd.com'])
});

const MAX_URL_LENGTH = 2048;

function hostnameMatches(hostname, root) {
  const host = String(hostname || '').toLowerCase().replace(/\.$/, '');
  return host === root || host.endsWith(`.${root}`);
}

/**
 * @param {string} rawUrl
 * @returns {{ ok: true, source: 'slideshare'|'scribd', url: string } | { ok: false, error: string }}
 */
export function classifySourceUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.length > MAX_URL_LENGTH) {
    return { ok: false, error: 'invalid_url' };
  }

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, error: 'invalid_url' };
  }

  if (!['https:', 'http:'].includes(parsed.protocol)) {
    return { ok: false, error: 'unsupported_protocol' };
  }

  if (parsed.username || parsed.password || parsed.port) {
    return { ok: false, error: 'invalid_authority' };
  }

  const host = parsed.hostname.toLowerCase();
  let source = null;

  if (SOURCE_HOSTS.slideshare.some((root) => hostnameMatches(host, root))) {
    source = 'slideshare';
  } else if (SOURCE_HOSTS.scribd.some((root) => hostnameMatches(host, root))) {
    source = 'scribd';
  }

  if (!source) return { ok: false, error: 'unsupported_host' };

  parsed.protocol = 'https:';
  parsed.hash = '';

  if (source === 'scribd') {
    const validPath = /^\/(?:document|doc|presentation)\/\d+(?:\/|$)/i.test(parsed.pathname);
    if (!validPath) return { ok: false, error: 'unsupported_document_path' };
  }

  if (source === 'slideshare') {
    const validPath = /^\/(?:slideshow|presentation)\//i.test(parsed.pathname);
    if (!validPath) return { ok: false, error: 'unsupported_presentation_path' };
  }

  return { ok: true, source, url: parsed.toString() };
}
