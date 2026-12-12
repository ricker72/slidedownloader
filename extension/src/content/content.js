/**
 * Content script: publica el contexto mínimo de la pestaña al background.
 *
 * Nunca llama a la API, nunca lee cookies/storage y nunca modifica el DOM del
 * sitio. Si el background no está disponible, el rechazo se ignora.
 */

import browser from 'webextension-polyfill';
import { detectCurrentPage, pageContextSignature } from '../detection/page-detector.js';
import { observeRouteChanges } from '../detection/route-observer.js';

let lastSignature = '';

function publishPageContext() {
  const detected = detectCurrentPage();
  const signature = pageContextSignature(detected);

  if (signature === lastSignature) return;
  lastSignature = signature;

  browser.runtime
    .sendMessage({
      type: 'SLIDEDOWNLOADER_PAGE_CONTEXT',
      payload: detected.supported
        ? { supported: true, source: detected.source, url: detected.url }
        : { supported: false }
    })
    .catch(() => {
      // El background puede no estar activo al navegar. No interrumpir la página.
    });
}

publishPageContext();
observeRouteChanges(publishPageContext);
