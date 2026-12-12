/**
 * Normaliza errores HTTP, de red y de cancelación a un modelo estable.
 * No incluye URLs ni cuerpos del servidor en los mensajes de usuario.
 */

const STATUS_RULES = Object.freeze({
  400: { code: 'invalid_request', message: 'La solicitud no es válida.', retryable: false },
  403: { code: 'forbidden', message: 'No hay permiso para realizar esta operación.', retryable: false },
  404: { code: 'not_found', message: 'El recurso solicitado no existe.', retryable: false },
  413: { code: 'too_large', message: 'El archivo o documento supera el tamaño permitido.', retryable: false },
  422: { code: 'unprocessable', message: 'El documento no se puede procesar con estas opciones.', retryable: false },
  429: { code: 'rate_limited', message: 'Demasiadas solicitudes. Inténtalo de nuevo más tarde.', retryable: true },
  500: { code: 'server_error', message: 'El servidor no pudo completar la operación.', retryable: true },
  502: { code: 'bad_gateway', message: 'El servidor de origen no respondió correctamente.', retryable: true },
  503: { code: 'unavailable', message: 'El servicio no está disponible temporalmente.', retryable: true },
  504: { code: 'timeout', message: 'El servidor tardó demasiado en responder.', retryable: true }
});

/**
 * @typedef {object} NormalizedError
 * @property {string} code
 * @property {string} message
 * @property {number|null} status
 * @property {boolean} retryable
 * @property {number|null} retryAfter
 * @property {string|null} source
 */

/**
 * @param {any} error
 * @param {{ source?: string }} [options]
 * @returns {NormalizedError}
 */
export function normalizeError(error, { source = null } = {}) {
  const numericStatus = Number(error?.status);
  const status = Number.isInteger(numericStatus) && numericStatus > 0 ? numericStatus : null;
  const name = String(error?.name || '');
  const providedCode = typeof error?.code === 'string' && error.code ? error.code : '';

  let rule;
  if (name === 'AbortError' || providedCode === 'aborted') {
    rule = { code: 'aborted', message: 'La operación se canceló.', retryable: false };
  } else if (name === 'TimeoutError' || providedCode === 'timeout') {
    rule = { code: 'timeout', message: 'La operación tardó demasiado.', retryable: true };
  } else if (status && STATUS_RULES[status]) {
    rule = STATUS_RULES[status];
  } else if (!status) {
    rule = { code: 'network_error', message: 'No se pudo conectar con el servidor.', retryable: true };
  } else if (status >= 500) {
    rule = { code: 'server_error', message: 'El servidor no pudo completar la operación.', retryable: true };
  } else {
    rule = { code: 'client_error', message: 'La solicitud no se pudo completar.', retryable: false };
  }

  const rawRetryAfter = Number(error?.retryAfter);
  const retryAfter =
    Number.isFinite(rawRetryAfter) && rawRetryAfter > 0 ? Math.ceil(rawRetryAfter) : null;

  return {
    code: providedCode || rule.code,
    message: rule.message,
    status,
    retryable: rule.retryable,
    retryAfter,
    source
  };
}

/** @param {any} error */
export function isRetryableError(error) {
  return normalizeError(error).retryable;
}
