import test from 'node:test';
import assert from 'node:assert/strict';

import { createApiClient } from '../src/core/api-client.js';
import {
  normalizeScribdInspection,
  normalizeSlideShareInspection
} from '../src/core/contracts.js';

function jsonResponse(body, { status = 200, headers = {} } = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers }
  });
}

function makeFetch(handler) {
  const calls = [];
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url, options });
    return handler(url, options, calls.length);
  };
  fetchImpl.calls = calls;
  return fetchImpl;
}

const SLIDE_URL = 'https://slideshare.net/slideshow/demo/123456';
const SCRIBD_URL = 'https://es.scribd.com/document/900000999/demo';
const API = 'https://api.test';

test('inspect de SlideShare usa POST, cabeceras y body correctos', async () => {
  const fetchImpl = makeFetch(() =>
    jsonResponse({ success: true, title: 'Demo', slideCount: 3 })
  );
  const client = createApiClient({ baseUrl: `${API}/`, fetchImpl });

  const data = await client.inspect('slideshare', SLIDE_URL);

  assert.equal(fetchImpl.calls.length, 1);
  assert.equal(fetchImpl.calls[0].url, `${API}/api/inspect`);
  assert.equal(fetchImpl.calls[0].options.method, 'POST');
  assert.equal(fetchImpl.calls[0].options.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(fetchImpl.calls[0].options.body), { url: SLIDE_URL });
  assert.equal(data.success, true);
  assert.equal(data.title, 'Demo');
});

test('inspect de Scribd usa GET y devuelve el documento', async () => {
  const document = { documentId: '900000999', title: 'Demo Scribd', pageCount: 12 };
  const fetchImpl = makeFetch(() => jsonResponse({ success: true, document }));
  const client = createApiClient({ baseUrl: API, fetchImpl });

  const result = await client.inspect('scribd', SCRIBD_URL);

  assert.equal(fetchImpl.calls[0].options.method, undefined);
  assert.equal(
    fetchImpl.calls[0].url,
    `${API}/api/scribd/inspect?url=${encodeURIComponent(SCRIBD_URL)}`
  );
  assert.deepEqual(result, document);
});

test('inspect de Scribd rechaza una respuesta sin document', async () => {
  const fetchImpl = makeFetch(() => jsonResponse({ success: true }));
  const client = createApiClient({ baseUrl: API, fetchImpl });

  await assert.rejects(
    client.inspect('scribd', SCRIBD_URL),
    /invalid_scribd_document_payload/
  );
});

test('preview de Scribd acota pages entre 1 y 6', async () => {
  const fetchImpl = makeFetch(() => jsonResponse({ success: true, preview: { pages: [] } }));
  const client = createApiClient({ baseUrl: API, fetchImpl });

  await client.preview('scribd', SCRIBD_URL, { pages: 99 });
  await client.preview('scribd', SCRIBD_URL, { pages: -5 });

  assert.match(fetchImpl.calls[0].url, /[?&]pages=6(?:&|$)/);
  assert.match(fetchImpl.calls[1].url, /[?&]pages=1(?:&|$)/);
});

test('preview solo se permite para Scribd', async () => {
  const client = createApiClient({ baseUrl: API, fetchImpl: makeFetch(() => jsonResponse({})) });
  await assert.rejects(
    client.preview('slideshare', SLIDE_URL),
    /preview_not_supported_for_source/
  );
});

test('download de SlideShare devuelve la respuesta binaria', async () => {
  const fetchImpl = makeFetch(
    () => new Response('PDF', { status: 200, headers: { 'content-type': 'application/pdf' } })
  );
  const client = createApiClient({ baseUrl: API, fetchImpl });

  const response = await client.download('slideshare', { url: SLIDE_URL, format: 'pdf' });

  assert.equal(fetchImpl.calls[0].url, `${API}/api/download`);
  assert.equal(fetchImpl.calls[0].options.method, 'POST');
  assert.deepEqual(JSON.parse(fetchImpl.calls[0].options.body), {
    url: SLIDE_URL,
    format: 'pdf'
  });
  assert.equal(await response.text(), 'PDF');
});

test('download de Scribd usa su endpoint', async () => {
  const fetchImpl = makeFetch(
    () => new Response('DOC', { status: 200, headers: { 'content-type': 'application/pdf' } })
  );
  const client = createApiClient({ baseUrl: API, fetchImpl });

  await client.download('scribd', { url: SCRIBD_URL, format: 'pdf' });

  assert.equal(fetchImpl.calls[0].url, `${API}/api/scribd/download`);
});

test('download propaga status, code y retryAfter de un error JSON', async () => {
  const fetchImpl = makeFetch(() =>
    jsonResponse(
      { success: false, error: 'Formato no soportado', code: 'UNSUPPORTED_FORMAT', retryAfter: 7 },
      { status: 422 }
    )
  );
  const client = createApiClient({ baseUrl: API, fetchImpl });

  await assert.rejects(
    client.download('slideshare', { url: SLIDE_URL, format: 'exe' }),
    (error) => {
      assert.equal(error.status, 422);
      assert.equal(error.code, 'UNSUPPORTED_FORMAT');
      assert.equal(error.retryAfter, 7);
      return true;
    }
  );
});

test('download rechaza un 200 que en realidad es JSON', async () => {
  const fetchImpl = makeFetch(() => jsonResponse({ error: 'sin archivo' }));
  const client = createApiClient({ baseUrl: API, fetchImpl });

  await assert.rejects(
    client.download('slideshare', { url: SLIDE_URL, format: 'pdf' }),
    (error) => {
      assert.equal(error.code, 'server_did_not_return_file');
      assert.match(error.message, /sin archivo/);
      return true;
    }
  );
});

test('inspect propaga errores HTTP con su código', async () => {
  const fetchImpl = makeFetch(() =>
    jsonResponse({ success: false, error: 'Demasiadas solicitudes', retryAfter: 30 }, { status: 429 })
  );
  const client = createApiClient({ baseUrl: API, fetchImpl });

  await assert.rejects(
    client.inspect('slideshare', SLIDE_URL),
    (error) => {
      assert.equal(error.status, 429);
      assert.equal(error.code, 'slideshare_inspect_failed');
      assert.equal(error.retryAfter, 30);
      return true;
    }
  );
});

test('inspect lee el código de la cabecera X-Error-Code', async () => {
  const fetchImpl = makeFetch(() =>
    jsonResponse(
      { success: false, error: 'URL inválida de SlideShare' },
      { status: 400, headers: { 'X-Error-Code': 'INVALID_URL' } }
    )
  );
  const client = createApiClient({ baseUrl: API, fetchImpl });

  await assert.rejects(
    client.inspect('slideshare', SLIDE_URL),
    (error) => {
      assert.equal(error.status, 400);
      assert.equal(error.code, 'INVALID_URL');
      return true;
    }
  );
});

test('un JSON inválido se convierte en error controlado', async () => {
  const fetchImpl = makeFetch(() => new Response('no-json', { status: 500 }));
  const client = createApiClient({ baseUrl: API, fetchImpl });

  await assert.rejects(
    client.inspect('slideshare', SLIDE_URL),
    (error) => {
      assert.equal(error.status, 500);
      assert.equal(error.message, 'invalid_server_response_500');
      return true;
    }
  );
});

test('un timeout se reporta como TimeoutError', async () => {
  const fetchImpl = (url, options) =>
    new Promise((resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(options.signal.reason || new Error('aborted')));
    });
  const client = createApiClient({ baseUrl: API, fetchImpl });

  await assert.rejects(
    client.inspect('slideshare', SLIDE_URL, { timeoutMs: 20 }),
    (error) => {
      assert.equal(error.name, 'TimeoutError');
      assert.equal(error.code, 'timeout');
      return true;
    }
  );
});

test('una señal ya abortada no llega a hacer la petición', async () => {
  const fetchImpl = makeFetch(() => jsonResponse({}));
  const client = createApiClient({ baseUrl: API, fetchImpl });
  const controller = new AbortController();
  controller.abort();

  await assert.rejects(
    client.inspect('slideshare', SLIDE_URL, { signal: controller.signal }),
    (error) => {
      assert.equal(error.name, 'AbortError');
      assert.equal(error.code, 'aborted');
      return true;
    }
  );
  assert.equal(fetchImpl.calls.length, 0);
});

test('rechaza fuentes desconocidas', async () => {
  const client = createApiClient({ baseUrl: API, fetchImpl: makeFetch(() => jsonResponse({})) });
  await assert.rejects(client.inspect('otra', SLIDE_URL), /unsupported_source/);
  await assert.rejects(client.download('otra', {}), /unsupported_source/);
});

test('rechaza una URL base inválida', () => {
  assert.throws(() => createApiClient({ baseUrl: 'ftp://api.test' }), /invalid_api_base_url/);
  assert.throws(() => createApiClient({ baseUrl: '' }), /invalid_api_base_url/);
  assert.throws(
    () => createApiClient({ baseUrl: 'https://user:pass@api.test' }),
    /invalid_api_base_url/
  );
});

test('normaliza la inspección de SlideShare y descarta URLs no HTTPS', () => {
  const inspection = normalizeSlideShareInspection({
    success: true,
    url: SLIDE_URL,
    title: '  Demo\u0000  ',
    author: 'Autor',
    description: 'Descripción',
    slideCount: '12',
    detectedSlideCount: 15,
    previewImages: [
      'https://image.slidesharecdn.com/a.jpg',
      'http://image.slidesharecdn.com/b.jpg',
      'javascript:alert(1)',
      'data:image/png;base64,AAAA',
      'https://image.slidesharecdn.com/a.jpg'
    ],
    challengeDetected: true
  });

  assert.equal(inspection.title, 'Demo');
  assert.equal(inspection.slideCount, 12);
  assert.equal(inspection.detectedSlideCount, 15);
  assert.deepEqual(inspection.previewImages, ['https://image.slidesharecdn.com/a.jpg']);
  assert.equal(inspection.challengeDetected, true);
  assert.ok(inspection.availableFormats.some((format) => format.id === 'md'));
});

test('rechaza inspecciones inválidas', () => {
  assert.throws(() => normalizeSlideShareInspection(null), /invalid_inspection/);
  assert.throws(() => normalizeSlideShareInspection({ success: false }), /invalid_inspection/);
  assert.throws(() => normalizeScribdInspection(null), /invalid_scribd_document/);
});

test('normaliza la inspección de Scribd', () => {
  const inspection = normalizeScribdInspection({
    documentId: '900000999',
    canonicalUrl: SCRIBD_URL,
    title: 'Demo Scribd',
    pageCount: '24',
    downloadable: true,
    maxPages: 60,
    thumbnailUrl: 'https://html.scribdassets.com/thumb.jpg'
  });

  assert.equal(inspection.source, 'scribd');
  assert.equal(inspection.pageCount, 24);
  assert.equal(inspection.downloadable, true);
  assert.equal(inspection.thumbnailUrl, 'https://html.scribdassets.com/thumb.jpg');
  assert.ok(inspection.availableFormats.every((format) => format.id !== 'md'));
});
