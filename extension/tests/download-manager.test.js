import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildScribdDownloadPayload,
  buildSlideShareDownloadPayload,
  createDownloadHandler,
  readDownloadMetadata,
  saveResponseAsDownload
} from '../src/core/download-manager.js';

const UUID = '123e4567-e89b-12d3-a456-426614174000';
const SLIDESHARE_URL = 'https://www.slideshare.net/slideshow/demo/123456';
const SCRIBD_URL = 'https://www.scribd.com/document/900000999/demo';

const SLIDESHARE_INSPECTION = {
  source: 'slideshare',
  title: 'Demo',
  previewImages: ['https://cdn.example/1.jpg', 'https://cdn.example/2.jpg']
};

const SCRIBD_INSPECTION = {
  source: 'scribd',
  title: 'Documento',
  downloadable: true,
  pageCount: 10,
  maxPages: 60
};

function binaryResponse(bytes = [1, 2, 3], headers = {}) {
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: { 'content-type': 'application/pdf', ...headers }
  });
}

function jsonResponse(body, { status = 200, headers = {} } = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers }
  });
}

function createDownloadsApi({ downloadId = 42, fail = null } = {}) {
  const listeners = new Set();
  const calls = [];

  const downloads = {
    onChanged: {
      addListener(listener) {
        listeners.add(listener);
      },
      removeListener(listener) {
        listeners.delete(listener);
      }
    },
    async download(options) {
      calls.push(options);
      if (fail) throw fail;
      return downloadId;
    }
  };

  return {
    downloads,
    calls,
    listeners,
    emit(delta) {
      for (const listener of [...listeners]) listener(delta);
    }
  };
}

function createUrlApi() {
  const created = [];
  const revoked = [];
  return {
    created,
    revoked,
    api: {
      createObjectURL(blob) {
        created.push(blob);
        return `blob:test-${created.length}`;
      },
      revokeObjectURL(url) {
        revoked.push(url);
      }
    }
  };
}

function createLinkDocument() {
  const clicks = [];
  const link = {
    href: '',
    download: '',
    rel: '',
    click() {
      clicks.push({ href: this.href, download: this.download, rel: this.rel });
    },
    remove() {
      this.removed = true;
    }
  };

  return {
    clicks,
    link,
    documentLike: {
      body: {
        appended: [],
        append(node) {
          this.appended.push(node);
        }
      },
      createElement(tagName) {
        assert.equal(tagName, 'a');
        return link;
      }
    }
  };
}

test('el payload de SlideShare es exacto e incluye progreso opcional', () => {
  const payload = buildSlideShareDownloadPayload({
    url: SLIDESHARE_URL,
    format: 'pptx',
    quality: 'hd',
    inspection: SLIDESHARE_INSPECTION,
    progressId: UUID
  });

  assert.deepEqual(payload, {
    url: SLIDESHARE_URL,
    format: 'pptx',
    quality: 'hd',
    title: 'Demo',
    imageUrls: ['https://cdn.example/1.jpg', 'https://cdn.example/2.jpg'],
    progressId: UUID
  });

  const withoutProgress = buildSlideShareDownloadPayload({
    url: SLIDESHARE_URL,
    format: 'pdf',
    quality: 'sd',
    inspection: SLIDESHARE_INSPECTION
  });
  assert.equal('progressId' in withoutProgress, false);
});

test('SlideShare rechaza inspección, URL, formato, calidad y progressId inválidos', () => {
  const base = {
    url: SLIDESHARE_URL,
    format: 'pdf',
    quality: 'sd',
    inspection: SLIDESHARE_INSPECTION
  };

  assert.throws(() => buildSlideShareDownloadPayload({ ...base, inspection: null }), /slideshare_inspection_required/);
  assert.throws(
    () => buildSlideShareDownloadPayload({ ...base, inspection: SCRIBD_INSPECTION }),
    /slideshare_inspection_required/
  );
  assert.throws(() => buildSlideShareDownloadPayload({ ...base, url: SCRIBD_URL }), /slideshare_inspection_required/);
  assert.throws(() => buildSlideShareDownloadPayload({ ...base, format: 'exe' }), /unsupported_format/);
  assert.throws(() => buildSlideShareDownloadPayload({ ...base, quality: '4k' }), /unsupported_quality/);
  assert.throws(
    () => buildSlideShareDownloadPayload({ ...base, progressId: '../../etc/passwd' }),
    /invalid_progress_id/
  );
});

test('el payload de Scribd es exacto y valida descarga, páginas y formato', () => {
  assert.deepEqual(
    buildScribdDownloadPayload({
      url: SCRIBD_URL,
      format: 'pptx',
      quality: 'sd',
      inspection: SCRIBD_INSPECTION
    }),
    { url: SCRIBD_URL, format: 'pptx', quality: 'sd' }
  );

  const base = { url: SCRIBD_URL, format: 'pdf', quality: 'hd', inspection: SCRIBD_INSPECTION };
  assert.throws(
    () => buildScribdDownloadPayload({ ...base, inspection: { ...SCRIBD_INSPECTION, downloadable: false } }),
    /document_not_downloadable/
  );
  assert.throws(
    () => buildScribdDownloadPayload({ ...base, inspection: { ...SCRIBD_INSPECTION, pageCount: 0 } }),
    /invalid_page_count/
  );
  assert.throws(
    () => buildScribdDownloadPayload({ ...base, inspection: { ...SCRIBD_INSPECTION, pageCount: 1.5 } }),
    /invalid_page_count/
  );
  assert.throws(
    () => buildScribdDownloadPayload({ ...base, inspection: { ...SCRIBD_INSPECTION, pageCount: 61 } }),
    /page_limit_exceeded/
  );
  assert.throws(() => buildScribdDownloadPayload({ ...base, format: 'txt' }), /unsupported_format/);
  assert.throws(() => buildScribdDownloadPayload({ ...base, quality: 'ultra' }), /unsupported_quality/);
  assert.throws(() => buildScribdDownloadPayload({ ...base, url: SLIDESHARE_URL }), /scribd_inspection_required/);
});

test('readDownloadMetadata decodifica, acota y numera las cabeceras X-Download-*', () => {
  const headers = new Headers({
    'X-Download-Title': 'T%C3%ADtulo%20real',
    'X-Download-Format': 'pptx',
    'X-Download-Quality': 'hd',
    'X-Download-Source': 'slideshare',
    'X-Download-Slides': '12',
    'X-Download-Total-Pages': '3',
    'X-Download-Failed-Slides': '2',
    'X-Download-Warnings': 'Uno|Dos'
  });

  assert.deepEqual(readDownloadMetadata(headers), {
    title: 'Título real',
    format: 'pptx',
    quality: 'hd',
    source: 'slideshare',
    slideCount: 12,
    totalPages: 3,
    failedSlides: 2,
    warnings: ['Uno', 'Dos']
  });

  assert.deepEqual(readDownloadMetadata(null), {
    title: '',
    format: '',
    quality: '',
    source: '',
    slideCount: 0,
    totalPages: 0,
    failedSlides: 0,
    warnings: []
  });
});

test('un error HTTP conserva status, código y retryAfter sin crear un objeto URL', async () => {
  const urls = createUrlApi();
  const response = jsonResponse(
    { success: false, error: 'Demasiadas solicitudes', code: 'RATE_LIMITED', retryAfter: 17 },
    { status: 429 }
  );

  await assert.rejects(
    saveResponseAsDownload(response, {
      browserApi: {},
      urlApi: urls.api
    }),
    (error) => {
      assert.equal(error.status, 429);
      assert.equal(error.code, 'RATE_LIMITED');
      assert.equal(error.retryAfter, 17);
      assert.match(error.message, /Demasiadas/);
      return true;
    }
  );

  assert.equal(urls.created.length, 0);
});

test('un 200 JSON se rechaza como error y nunca se guarda como archivo', async () => {
  const urls = createUrlApi();
  const response = jsonResponse(
    { success: false, error: 'No se pudo generar el archivo', code: 'NO_IMAGES' },
    { status: 200 }
  );

  await assert.rejects(
    saveResponseAsDownload(response, { browserApi: {}, urlApi: urls.api }),
    (error) => {
      assert.equal(error.code, 'NO_IMAGES');
      assert.equal(error.message, 'No se pudo generar el archivo');
      return true;
    }
  );

  assert.equal(urls.created.length, 0);
});

test('un Blob vacío se rechaza sin crear un objeto URL', async () => {
  const urls = createUrlApi();

  await assert.rejects(
    saveResponseAsDownload(binaryResponse([]), {
      browserApi: {},
      urlApi: urls.api,
      preferredFilename: 'Demo.pdf'
    }),
    /empty_download/
  );

  assert.equal(urls.created.length, 0);
});

test('guarda con downloads.download y libera el URL solo al completar', async () => {
  const downloads = createDownloadsApi();
  const urls = createUrlApi();
  const states = [];

  const result = await saveResponseAsDownload(
    binaryResponse([1, 2, 3, 4], {
      'X-Download-File-Name': 'Demo.pdf',
      'X-Download-Title': 'Demo%20real',
      'X-Download-Slides': '4'
    }),
    {
      browserApi: { downloads: downloads.downloads },
      preferredFilename: 'Título de respaldo',
      fallbackExtension: 'pptx',
      saveAs: true,
      urlApi: urls.api,
      onState: (state) => states.push(state)
    }
  );

  assert.equal(result.downloadId, 42);
  assert.equal(result.filename, 'Demo.pdf');
  assert.equal(result.size, 4);
  assert.equal(result.pendingCompletion, true);
  assert.equal(result.metadata.title, 'Demo real');
  assert.equal(result.metadata.slideCount, 4);
  assert.deepEqual(downloads.calls, [
    {
      url: 'blob:test-1',
      filename: 'SlideDownloader/Demo.pdf',
      conflictAction: 'uniquify',
      saveAs: true
    }
  ]);
  assert.deepEqual(
    states.map((state) => state.status),
    ['saving']
  );
  assert.equal(urls.revoked.length, 0);

  downloads.emit({ id: 42, state: { current: 'complete' } });
  assert.deepEqual(
    states.map((state) => state.status),
    ['saving', 'complete']
  );
  assert.deepEqual(urls.revoked, ['blob:test-1']);
  assert.equal(downloads.listeners.size, 0);

  downloads.emit({ id: 42, state: { current: 'complete' } });
  assert.deepEqual(urls.revoked, ['blob:test-1']);
});

test('downloads.onChanged interrumpido se informa y libera el URL una vez', async () => {
  const downloads = createDownloadsApi();
  const urls = createUrlApi();
  const states = [];

  await saveResponseAsDownload(binaryResponse(), {
    browserApi: { downloads: downloads.downloads },
    urlApi: urls.api,
    fallbackExtension: 'pdf',
    onState: (state) => states.push(state)
  });

  downloads.emit({
    id: 42,
    state: { current: 'interrupted' },
    error: { current: 'USER_CANCELED' }
  });

  assert.deepEqual(
    states.map((state) => state.status),
    ['saving', 'interrupted']
  );
  assert.equal(states[1].error, 'USER_CANCELED');
  assert.deepEqual(urls.revoked, ['blob:test-1']);
  assert.equal(downloads.listeners.size, 0);
});

test('si downloads.download falla, libera el URL y quita el listener', async () => {
  const downloads = createDownloadsApi({ fail: new Error('downloads_unavailable') });
  const urls = createUrlApi();

  await assert.rejects(
    saveResponseAsDownload(binaryResponse(), {
      browserApi: { downloads: downloads.downloads },
      urlApi: urls.api,
      fallbackExtension: 'pdf'
    }),
    /downloads_unavailable/
  );

  assert.deepEqual(urls.revoked, ['blob:test-1']);
  assert.equal(downloads.listeners.size, 0);
});

test('sin onChanged libera el URL tras el margen programado', async () => {
  const calls = [];
  const urls = createUrlApi();
  const downloads = { download: async () => 7 };

  const result = await saveResponseAsDownload(binaryResponse(), {
    browserApi: { downloads },
    urlApi: urls.api,
    fallbackExtension: 'pdf',
    schedule: (fn, delayMs) => calls.push({ fn, delayMs })
  });

  assert.equal(result.pendingCompletion, false);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].delayMs >= 1000);
  assert.equal(urls.revoked.length, 0);

  calls[0].fn();
  assert.deepEqual(urls.revoked, ['blob:test-1']);
});

test('la cabecera X-Download-File-Name gana y se sanitiza', async () => {
  const urls = createUrlApi();
  const result = await saveResponseAsDownload(
    binaryResponse([1], {
      'X-Download-File-Name': 'Presentaci%C3%B3n%20%3A%20demo.pdf',
      'Content-Disposition': 'attachment; filename="ignorado.pptx"'
    }),
    {
      browserApi: {},
      urlApi: urls.api,
      preferredFilename: 'tambien-ignorado.docx',
      documentLike: createLinkDocument().documentLike,
      schedule: () => {}
    }
  );

  assert.equal(result.filename, 'Presentación _ demo.pdf');
});

test('Content-Disposition y el título son fallbacks con extensión correcta', async () => {
  const urls = createUrlApi();
  const linkDocument = createLinkDocument();

  const disposition = await saveResponseAsDownload(
    binaryResponse([1], {
      'Content-Disposition': "attachment; filename*=UTF-8''Informe%20final.pdf"
    }),
    {
      browserApi: {},
      urlApi: urls.api,
      preferredFilename: 'Otro.pptx',
      documentLike: linkDocument.documentLike,
      schedule: () => {}
    }
  );
  assert.equal(disposition.filename, 'Informe final.pdf');

  const title = await saveResponseAsDownload(binaryResponse([1]), {
    browserApi: {},
    urlApi: urls.api,
    preferredFilename: 'Mi título',
    fallbackExtension: 'pptx',
    documentLike: linkDocument.documentLike,
    schedule: () => {}
  });
  assert.equal(title.filename, 'Mi título.pptx');
});

test('sin downloads API usa un enlace temporal y limpia el objeto URL después', async () => {
  const urls = createUrlApi();
  const linkDocument = createLinkDocument();
  const scheduled = [];
  const states = [];

  const result = await saveResponseAsDownload(binaryResponse([1, 2]), {
    browserApi: {},
    fallbackExtension: 'pdf',
    preferredFilename: 'Demo',
    urlApi: urls.api,
    documentLike: linkDocument.documentLike,
    schedule: (fn, delayMs) => scheduled.push({ fn, delayMs }),
    onState: (state) => states.push(state)
  });

  assert.equal(result.downloadId, null);
  assert.equal(result.filename, 'Demo.pdf');
  assert.equal(linkDocument.link.href, 'blob:test-1');
  assert.equal(linkDocument.link.download, 'Demo.pdf');
  assert.equal(linkDocument.link.rel, 'noopener');
  assert.equal(linkDocument.link.removed, true);
  assert.deepEqual(linkDocument.clicks, [
    { href: 'blob:test-1', download: 'Demo.pdf', rel: 'noopener' }
  ]);
  assert.deepEqual(
    states.map((state) => state.status),
    ['saving']
  );
  assert.equal(states[0].fallback, true);
  assert.equal(scheduled.length, 1);
  assert.equal(urls.revoked.length, 0);

  scheduled[0].fn();
  assert.deepEqual(urls.revoked, ['blob:test-1']);
});

test('sin documento ni downloads API falla y libera el URL', async () => {
  const urls = createUrlApi();

  await assert.rejects(
    saveResponseAsDownload(binaryResponse(), {
      browserApi: {},
      urlApi: urls.api,
      documentLike: null
    }),
    /download_unavailable/
  );

  assert.deepEqual(urls.revoked, ['blob:test-1']);
});

test('createDownloadHandler exige api.download y browserApi', () => {
  assert.throws(() => createDownloadHandler({ browserApi: {} }), /api_download_required/);
  assert.throws(() => createDownloadHandler({ api: { download() {} } }), /browser_api_required/);
});

test('el handler de SlideShare crea progressId, consulta progreso y descarga una vez', async () => {
  const progressCalls = [];
  const downloadCalls = [];
  const statuses = [];
  const transfers = [];
  const downloads = createDownloadsApi({ downloadId: 9 });
  const urls = createUrlApi();

  const handler = createDownloadHandler({
    api: {
      async download(source, payload) {
        await new Promise((resolve) => setImmediate(resolve));
        downloadCalls.push({ source, payload });
        return binaryResponse([1, 2, 3], { 'X-Download-File-Name': 'Demo.pdf' });
      }
    },
    browserApi: { downloads: downloads.downloads },
    progressClient: {
      async get(id) {
        progressCalls.push(id);
        return { available: true, progress: { stage: 'downloading-images', current: 1, total: 2, percent: 50 } };
      }
    },
    cryptoApi: { randomUUID: () => UUID },
    urlApi: urls.api,
    onTransferState: (state) => transfers.push(state)
  });

  const result = await handler({
    context: { source: 'slideshare', url: SLIDESHARE_URL },
    inspection: SLIDESHARE_INSPECTION,
    format: 'pptx',
    quality: 'hd',
    setState: () => {},
    setStatus: (message) => statuses.push(message)
  });
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(downloadCalls.length, 1);
  assert.equal(downloadCalls[0].payload.progressId, UUID);
  assert.equal(downloadCalls[0].payload.format, 'pptx');
  assert.equal(downloadCalls[0].payload.quality, 'hd');
  assert.deepEqual(downloadCalls[0].payload.imageUrls, SLIDESHARE_INSPECTION.previewImages);
  assert.deepEqual(progressCalls, [UUID]);
  assert.ok(statuses.some((message) => /Descargando imágenes 1\/2/.test(message)));
  assert.equal(result.filename, 'Demo.pdf');
  assert.deepEqual(
    transfers.map((state) => state.status),
    ['saving']
  );
});

test('el handler de Scribd no consulta progreso y muestra un estado indeterminado', async () => {
  const progressCalls = [];
  const downloadCalls = [];
  const statuses = [];
  const downloads = createDownloadsApi();
  const urls = createUrlApi();

  const handler = createDownloadHandler({
    api: {
      async download(source, payload) {
        downloadCalls.push({ source, payload });
        return binaryResponse([1], { 'X-Download-File-Name': 'Documento.pdf' });
      }
    },
    browserApi: { downloads: downloads.downloads },
    progressClient: {
      async get(id) {
        progressCalls.push(id);
        return { available: true, progress: { stage: 'done' } };
      }
    },
    urlApi: urls.api
  });

  const result = await handler({
    context: { source: 'scribd', url: SCRIBD_URL },
    inspection: SCRIBD_INSPECTION,
    format: 'pdf',
    quality: 'hd',
    setState: () => {},
    setStatus: (message) => statuses.push(message)
  });

  assert.equal(downloadCalls.length, 1);
  assert.deepEqual(downloadCalls[0], {
    source: 'scribd',
    payload: { url: SCRIBD_URL, format: 'pdf', quality: 'hd' }
  });
  assert.deepEqual(progressCalls, []);
  assert.ok(statuses.some((message) => /Scribd/.test(message)));
  assert.equal(result.filename, 'Documento.pdf');
});

test('un 404 de progreso no impide la descarga y actualiza el estado', async () => {
  const statuses = [];
  const downloads = createDownloadsApi();
  const urls = createUrlApi();

  const handler = createDownloadHandler({
    api: {
      async download() {
        await new Promise((resolve) => setImmediate(resolve));
        return binaryResponse([1], { 'X-Download-File-Name': 'Demo.pdf' });
      }
    },
    browserApi: { downloads: downloads.downloads },
    progressClient: { get: async () => ({ available: false }) },
    cryptoApi: { randomUUID: () => UUID },
    urlApi: urls.api
  });

  const result = await handler({
    context: { source: 'slideshare', url: SLIDESHARE_URL },
    inspection: SLIDESHARE_INSPECTION,
    format: 'pdf',
    quality: 'sd',
    setState: () => {},
    setStatus: (message) => statuses.push(message)
  });
  await new Promise((resolve) => setImmediate(resolve));

  assert.ok(statuses.some((message) => /progreso detallado no está disponible/.test(message)));
  assert.equal(result.filename, 'Demo.pdf');
});

test('un 429 no se reintenta automáticamente', async () => {
  let calls = 0;
  const handler = createDownloadHandler({
    api: {
      async download() {
        calls += 1;
        throw Object.assign(new Error('Demasiadas'), { status: 429, retryAfter: 30, code: 'rate_limited' });
      }
    },
    browserApi: {},
    progressClient: { get: async () => ({ available: false }) },
    cryptoApi: { randomUUID: () => UUID }
  });

  await assert.rejects(
    handler({
      context: { source: 'slideshare', url: SLIDESHARE_URL },
      inspection: SLIDESHARE_INSPECTION,
      format: 'pdf',
      quality: 'sd'
    }),
    (error) => {
      assert.equal(error.status, 429);
      assert.equal(error.retryAfter, 30);
      return true;
    }
  );
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(calls, 1);
});

test('cancel detiene el polling y aborta la petición activa', async () => {
  let signal;
  const timers = {
    scheduled: [],
    setTimeout(fn, delayMs) {
      this.scheduled.push({ fn, delayMs });
      return this.scheduled.length;
    },
    clearTimeout() {
      this.cleared = true;
    }
  };

  const handler = createDownloadHandler({
    api: {
      download(source, payload, options) {
        signal = options.signal;
        return new Promise((resolve, reject) => {
          signal.addEventListener('abort', () => {
            reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
          });
        });
      }
    },
    browserApi: {},
    progressClient: {
      get: async () => ({ available: true, progress: { stage: 'analyzing' } })
    },
    cryptoApi: { randomUUID: () => UUID },
    timers
  });

  const promise = handler({
    context: { source: 'slideshare', url: SLIDESHARE_URL },
    inspection: SLIDESHARE_INSPECTION,
    format: 'pdf',
    quality: 'sd'
  });
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(signal.aborted, false);
  assert.equal(timers.scheduled.length, 1);

  handler.cancel();

  await assert.rejects(promise, /aborted|Abort/);
  assert.equal(signal.aborted, true);
  assert.equal(timers.cleared, true);
});
