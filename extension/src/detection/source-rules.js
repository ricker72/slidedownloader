/**
 * Reglas de detección locales por fuente.
 *
 * No se consulta la red: solo se comparan host y ruta. Las reglas son la
 * fuente única que también usa el validador de URLs para no divergir.
 */

export const SOURCE_RULES = Object.freeze({
  slideshare: Object.freeze({
    hosts: Object.freeze(['slideshare.net']),
    pathPatterns: Object.freeze([/^\/(?:slideshow|presentation)\//i])
  }),
  scribd: Object.freeze({
    hosts: Object.freeze(['scribd.com']),
    pathPatterns: Object.freeze([/^\/(?:document|doc|presentation)\/\d+(?:\/|$)/i])
  })
});

/**
 * @param {string} hostname
 * @param {string} root
 * @returns {boolean}
 */
function hostnameMatches(hostname, root) {
  const host = String(hostname || '').toLowerCase().replace(/\.$/, '');
  return host === root || host.endsWith(`.${root}`);
}

/**
 * @param {string} hostname
 * @returns {'slideshare'|'scribd'|null}
 */
export function classifyHost(hostname) {
  for (const source of Object.keys(SOURCE_RULES)) {
    if (SOURCE_RULES[source].hosts.some((root) => hostnameMatches(hostname, root))) {
      return /** @type {'slideshare'|'scribd'} */ (source);
    }
  }
  return null;
}

/**
 * @param {'slideshare'|'scribd'|string} source
 * @param {string} hostname
 * @returns {boolean}
 */
export function isSourceHost(source, hostname) {
  const rules = SOURCE_RULES[source];
  if (!rules) return false;
  return rules.hosts.some((root) => hostnameMatches(hostname, root));
}

/**
 * @param {'slideshare'|'scribd'|string} source
 * @param {string} pathname
 * @returns {boolean}
 */
export function matchesSourcePath(source, pathname) {
  const rules = SOURCE_RULES[source];
  if (!rules) return false;
  return rules.pathPatterns.some((pattern) => pattern.test(String(pathname || '')));
}
