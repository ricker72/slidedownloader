const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');

const { createJobsRouter } = require('../api/jobs');
const { MemoryJobStore } = require('../services/jobStore');
const { MemoryArtifactStore } = require('../services/artifactStore');
const { resetRateLimitStores } = require('../middleware/rateLimiter');

const VALID_URL = 'https://www.slideshare.net/slideshow/ejemplo/12345678';

async function withServer(app, callback) {
  resetRateLimitStores();

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    await callback(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

function postJob(baseUrl) {
  return fetch(`${baseUrl}/api/jobs`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url: VALID_URL, format: 'pdf' })
  });
}

test('el router de jobs desactivado conserva el contrato 404', async () => {
  const app = express();
  app.use(express.json());
  app.use(createJobsRouter({
    jobStore: new MemoryJobStore(),
    artifactStore: new MemoryArtifactStore(),
    isEnabled: false
  }));

  await withServer(app, async (baseUrl) => {
    const response = await postJob(baseUrl);

    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), { success: false, error: 'No encontrado' });
  });
});

test('la app cargada como librería publica jobsEnabled=false y rechaza /api/jobs', async () => {
  const app = require('../server/app.js');

  await withServer(app, async (baseUrl) => {
    const limits = await (await fetch(`${baseUrl}/api/limits`)).json();
    assert.equal(limits.jobsEnabled, false);

    const response = await postJob(baseUrl);
    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), { success: false, error: 'No encontrado' });
  });
});
