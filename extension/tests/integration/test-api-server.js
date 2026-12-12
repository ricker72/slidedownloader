/**
 * Local test API server for integration tests.
 *
 * Provides deterministic responses for:
 * - POST /api/inspect (SlideShare)
 * - POST /api/download (SlideShare)
 * - GET /api/scribd/inspect
 * - GET /api/scribd/preview
 * - POST /api/scribd/download
 * - GET /api/progress/:id
 *
 * No real network calls, no scraping. Pure fixtures.
 */

import http from 'node:http';
import { URL } from 'node:url';

const TEST_PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>\nendobj\nxref\n0 4\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \ntrailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n173\n%%EOF');

const TEST_PPTX = Buffer.from('PK\x03\x04\x14\x00\x00\x00\x08\x00'); // Minimal ZIP header

const SLIDESHARE_INSPECTION = {
  success: true,
  url: 'https://www.slideshare.net/slideshow/test/123',
  title: 'Test Presentation',
  description: 'A test presentation for integration tests',
  author: 'Test Author',
  slideCount: 10,
  detectedSlideCount: 10,
  limits: {
    maxSlides: 80,
    maxImageBytes: 15728640,
    maxTotalImageBytes: 83886080,
    maxDownloadMs: 35000,
    imageConcurrency: 8,
    previewLimit: 200,
    bytesPerSlide: { sd: 122880, hd: 460800 },
    webpConversion: { mode: 'auto', jpegQuality: 92, pngMaxBytes: 8388608 },
    jobsEnabled: false,
    textFormats: ['txt', 'md'],
    ocrEnabled: false
  },
  keywords: ['test', 'presentation'],
  previewImages: ['https://cdn.example.com/slide1.jpg', 'https://cdn.example.com/slide2.jpg'],
  galleryImages: ['https://cdn.example.com/slide1.jpg', 'https://cdn.example.com/slide2.jpg'],
  previewQuality: 'hd',
  challengeDetected: false,
  method: 'lite',
  fallbackUsed: false,
  needsManualEntry: false
};

const SCRIBD_INSPECTION = {
  success: true,
  document: {
    documentId: '999000111',
    title: 'Test Scribd Document',
    pageCount: 5,
    downloadable: true,
    thumbnailUrl: 'https://img.example.com/thumb.jpg',
    formats: ['pdf', 'pptx', 'docx'],
    canonicalUrl: 'https://www.scribd.com/document/999000111',
    maxPages: 60,
    supportedFormats: ['pdf', 'pptx', 'ppsx', 'potx', 'docx']
  }
};

const SCRIBD_PREVIEW = {
  success: true,
  pages: [
    { image: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/2wBDAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAn/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwA/AB//2Q==' },
    { image: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/2wBDAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAn/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwA/AB//2Q==' }
  ],
  document: { documentId: '999000111', title: 'Test Scribd Document', totalPages: 5 }
};

const PROGRESS_STAGES = {
  'test-progress-id-1': { stage: 'downloading', downloaded: 3, total: 10 },
  'test-progress-id-2': { stage: 'done', downloaded: 10, total: 10 }
};

function parseBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      try { resolve(JSON.parse(body)); } catch { resolve({}); }
    });
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function sendFile(res, status, buffer, filename, contentType) {
  res.writeHead(status, {
    'Content-Type': contentType,
    'Content-Disposition': `attachment; filename="${filename}"`,
    'X-Download-File-Name': encodeURIComponent(filename),
    'X-Download-Title': encodeURIComponent(filename.replace(/\.[^.]+$/, '')),
    'X-Download-Format': filename.split('.').pop(),
    'X-Download-Quality': 'hd',
    'X-Download-Slides': '10',
    'X-Download-Total-Pages': '5',
    'X-Download-Failed-Slides': '0',
    'X-Download-Warnings': '',
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(buffer);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost`);
  const pathname = url.pathname;
  const method = req.method;

  // CORS for extension origin
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  // SlideShare inspect
  if (method === 'POST' && pathname === '/api/inspect') {
    const body = await parseBody(req);
    if (!body.url || !/slideshare\.net/.test(body.url)) {
      return sendJson(res, 400, { success: false, error: 'URL inválida de SlideShare' });
    }
    return sendJson(res, 200, SLIDESHARE_INSPECTION);
  }

  // SlideShare download
  if (method === 'POST' && pathname === '/api/download') {
    const body = await parseBody(req);
    const format = body.format || 'pdf';
    const isText = format === 'txt' || format === 'md';

    if (format === 'pptx' || format === 'ppsx' || format === 'potx') {
      return sendFile(res, 200, TEST_PPTX, `Test_Presentation.${format}`, 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
    }
    if (format === 'docx') {
      return sendFile(res, 200, TEST_PPTX, `Test_Document.${format}`, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    }
    if (isText) {
      const content = format === 'txt' ? 'Test presentation text content' : '# Test Presentation\n\nMarkdown content';
      return sendFile(res, 200, Buffer.from(content), `Test_Presentation.${format}`, 'text/plain');
    }
    return sendFile(res, 200, TEST_PDF, `Test_Presentation.${format}`, 'application/pdf');
  }

  // Scribd inspect
  if (method === 'GET' && pathname === '/api/scribd/inspect') {
    const rawUrl = url.searchParams.get('url');
    if (!rawUrl || !/scribd\.com\/(document|doc|presentation)\/\d+/.test(rawUrl)) {
      return sendJson(res, 400, { success: false, error: 'El enlace no es válido de Scribd' });
    }
    return sendJson(res, 200, SCRIBD_INSPECTION);
  }

  // Scribd preview
  if (method === 'GET' && pathname === '/api/scribd/preview') {
    const rawUrl = url.searchParams.get('url');
    if (!rawUrl || !/scribd\.com\/(document|doc|presentation)\/\d+/.test(rawUrl)) {
      return sendJson(res, 400, { success: false, error: 'El enlace no es válido de Scribd' });
    }
    return sendJson(res, 200, SCRIBD_PREVIEW);
  }

  // Scribd download
  if (method === 'POST' && pathname === '/api/scribd/download') {
    const body = await parseBody(req);
    if (!body.url || !/scribd\.com\/(document|doc|presentation)\/\d+/.test(body.url)) {
      return sendJson(res, 400, { success: false, error: 'El enlace no es válido de Scribd' });
    }
    const format = body.format || 'pdf';
    if (format === 'pptx' || format === 'ppsx' || format === 'potx') {
      return sendFile(res, 200, TEST_PPTX, `Test_Scribd.${format}`, 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
    }
    if (format === 'docx') {
      return sendFile(res, 200, TEST_PPTX, `Test_Scribd.${format}`, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    }
    return sendFile(res, 200, TEST_PDF, `Test_Scribd.${format}`, 'application/pdf');
  }

  // Progress endpoint
  if (method === 'GET' && pathname.startsWith('/api/progress/')) {
    const id = pathname.split('/').pop();
    const progress = PROGRESS_STAGES[id];
    if (!progress) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ available: false }));
    }
    return sendJson(res, 200, { available: true, progress });
  }

  // Health
  if (method === 'GET' && pathname === '/api/health') {
    return sendJson(res, 200, { status: 'ok', timestamp: new Date().toISOString() });
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ success: false, error: 'Endpoint no encontrado' }));
});

let serverInstance = null;

export function startTestServer(port = 3999) {
  return new Promise((resolve) => {
    serverInstance = server.listen(port, () => {
      console.log(`[Test API] Server running on http://localhost:${port}`);
      resolve(serverInstance);
    });
  });
}

export function stopTestServer() {
  return new Promise((resolve) => {
    if (serverInstance) {
      serverInstance.close(() => {
        serverInstance = null;
        resolve();
      });
    } else {
      resolve();
    }
  });
}

export { TEST_PDF, TEST_PPTX };