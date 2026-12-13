const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const html = read('public/extension.html');
const css = read('public/extension-page.css');
const js = read('public/extension-page.js');
const config = JSON.parse(read('public/extension-links.json'));

const releaseFiles = {
  chromium: {
    fileName: 'slidedownloader-chromium-0.1.0.zip',
    url: 'https://github.com/ricker72/slidedownloader/releases/download/V.0.1.0/slidedownloader-chromium-0.1.0.zip',
    sha256: 'b99941b3e47fbe3070bb75d9580b911ea19ecc71531872d55081cec580793ddd'
  },
  firefox: {
    fileName: 'slidedownloader-firefox-0.1.0.xpi',
    url: 'https://github.com/ricker72/slidedownloader/releases/download/V.0.1.0/slidedownloader-firefox-0.1.0.xpi',
    sha256: 'e7137bf13862bbd7e01db1a202eeb330542625f7f5b0451e0dd86bb32bdf8fe0'
  }
};

function getDownloadHref(key) {
  const tag = html.match(new RegExp('<a[^>]*data-download="' + key + '"[^>]*>'));
  assert.ok(tag, 'Debe existir el enlace de descarga ' + key);
  const href = tag[0].match(/href="([^"]+)"/);
  assert.ok(href, 'El enlace ' + key + ' debe tener href');
  return href[1];
}

function getDisplayedHash(key) {
  const match = html.match(new RegExp('<code[^>]*data-hash="' + key + '"[^>]*>([^<]+)</code>', 'i'));
  assert.ok(match, 'Debe mostrarse el SHA-256 de ' + key);
  return match[1].trim();
}

test('la página presenta exactamente dos botones de descarga oficiales', () => {
  const controls = [...html.matchAll(/<a\b[^>]*data-download="(chromium|firefox)"[^>]*>/g)];
  assert.equal(controls.length, 2);
  assert.deepEqual(controls.map((item) => item[1]).sort(), ['chromium', 'firefox']);
  assert.equal(getDownloadHref('chromium'), releaseFiles.chromium.url);
  assert.equal(getDownloadHref('firefox'), releaseFiles.firefox.url);
});

test('la configuración de releases coincide con los paquetes publicados', () => {
  assert.equal(config.schemaVersion, 1);
  assert.equal(config.version, '0.1.0');
  assert.equal(config.release.tag, 'V.0.1.0');

  for (const key of Object.keys(releaseFiles)) {
    const expected = releaseFiles[key];
    const actual = config.downloads[key];
    assert.equal(actual.fileName, expected.fileName);
    assert.equal(actual.url, expected.url);
    assert.equal(actual.sha256, expected.sha256);
    assert.match(actual.url, /^https:\/\/github\.com\/ricker72\/slidedownloader\/releases\/download\//);
    assert.match(actual.sha256, /^[a-f0-9]{64}$/);
    assert.equal(getDisplayedHash(key), expected.sha256);
  }
});

test('los hashes y los enlaces de consulta VirusTotal apuntan al mismo archivo', () => {
  for (const key of Object.keys(releaseFiles)) {
    const digest = releaseFiles[key].sha256;
    const report = config.virusTotal.fileReports[key];
    assert.equal(config.downloads[key].virusTotalFileReport, report);
    assert.equal(report, 'https://www.virustotal.com/gui/file/' + digest + '/detection');
    assert.ok(html.includes(report));
  }
});

test('el informe proporcionado se identifica como análisis de URL, no como análisis de archivos', () => {
  const report = 'https://www.virustotal.com/gui/url/98b2fce29a1642707d2b238e9f8c2882bf69fac13d834f18f863a464b7c2b4a8/gti-summary';
  assert.equal(config.virusTotal.urlReport, report);
  assert.match(html, /Análisis de la URL de descarga de Chromium/);
  assert.match(html, /no debe interpretarse como un análisis individual de ambos archivos/i);
  assert.ok(html.includes(report));
  assert.doesNotMatch(html, /0 Detecciones maliciosas|100% segura|100% seguro/i);
});

test('la página ofrece instrucciones diferenciadas y correctas por navegador', () => {
  assert.match(html, /chrome:\/\/extensions/);
  assert.match(html, /Cargar descomprimida/);
  assert.match(html, /manifest\.json/);
  assert.match(html, /about:addons/);
  assert.match(html, /Instalar complemento desde archivo/);
  assert.match(html, /Firefox estable exige que las extensiones estén firmadas por Mozilla/);
});

test('todos los enlaces externos que abren una pestaña nueva aíslan el contexto', () => {
  const anchors = [...html.matchAll(/<a\b[^>]*>/g)].map((item) => item[0]);
  const newTabAnchors = anchors.filter((anchor) => /\btarget="_blank"/.test(anchor));
  assert.ok(newTabAnchors.length > 0);
  for (const anchor of newTabAnchors) {
    assert.match(anchor, /\brel="noopener noreferrer"/);
  }
});

test('la interfaz conserva los enlaces estáticos aunque falle la carga del JSON', () => {
  assert.match(js, /Los enlaces y hashes permanecen disponibles en el HTML/);
  assert.match(js, /dataset\.releaseConfig = "fallback"/);
  assert.equal(getDownloadHref('chromium'), releaseFiles.chromium.url);
  assert.equal(getDownloadHref('firefox'), releaseFiles.firefox.url);
});

test('el código cliente no depende de un endpoint VirusTotal inexistente ni inyecta HTML', () => {
  assert.doesNotMatch(js, /\/api\/virustotal|vt-rescan|innerHTML|insertAdjacentHTML/);
  assert.match(js, /fetch\("\/extension-links\.json"/);
  assert.match(js, /isAllowedReleaseUrl/);
  assert.match(js, /SHA256_PATTERN/);
});

test('la página y la hoja de estilos incluyen accesibilidad y adaptación responsive', () => {
  assert.match(html, /<html lang="es">/);
  assert.match(html, /class="skip-link" href="#contenido"/);
  assert.match(html, /aria-live="polite"/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /@media \(max-width: 800px\)/);
  assert.match(css, /@media \(max-width: 580px\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(js, /prefers-reduced-motion: reduce/);
});

test('la landing no carga fuentes, iconos ni librerías remotas de terceros', () => {
  assert.doesNotMatch(html, /fonts\.googleapis\.com|fonts\.gstatic\.com|cdnjs\.cloudflare\.com|unpkg\.com/);
  assert.doesNotMatch(html, /<script[^>]+src="https?:\/\//i);
  assert.match(html, /<script defer src="\/extension-page\.js"><\/script>/);
});


test('el comando npm test utiliza el runner portable de la suite raíz', () => {
  const packageJson = JSON.parse(read('package.json'));
  const runner = read('scripts/run-tests.js');
  assert.equal(packageJson.scripts.test, 'node scripts/run-tests.js');
  assert.match(runner, /readdirSync\(testDirectory/);
  assert.match(runner, /--test/);
  assert.match(runner, /stdio: 'inherit'/);
});


test('el JavaScript de la landing pasa el parser de Node sin ejecutarse', () => {
  assert.doesNotThrow(() => new vm.Script(js, { filename: 'public/extension-page.js' }));
});


test('Express sirve la landing rediseñada y sus tres assets estáticos', async (t) => {
  const app = require('../server/app');
  const server = app.listen(0, '127.0.0.1');

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.once('listening', resolve);
  });

  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
    if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
  }));

  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = 'http://127.0.0.1:' + address.port;

  const landingResponse = await fetch(baseUrl + '/extension');
  assert.equal(landingResponse.status, 200);
  assert.match(landingResponse.headers.get('content-type') || '', /text\/html/i);
  const servedHtml = await landingResponse.text();
  assert.match(servedHtml, /Descarga para tu navegador/);
  assert.match(servedHtml, /data-download="chromium"/);
  assert.match(servedHtml, /data-download="firefox"/);

  const assets = [
    { path: '/extension-page.css', contentType: /text\/css/i },
    { path: '/extension-page.js', contentType: /javascript/i },
    { path: '/extension-links.json', contentType: /application\/json/i }
  ];

  for (const asset of assets) {
    const response = await fetch(baseUrl + asset.path);
    assert.equal(response.status, 200, asset.path + ' debe responder HTTP 200');
    assert.match(response.headers.get('content-type') || '', asset.contentType);
    const body = await response.text();
    assert.ok(body.length > 0, asset.path + ' no debe estar vacío');
  }

  const configResponse = await fetch(baseUrl + '/extension-links.json');
  const servedConfig = await configResponse.json();
  assert.equal(servedConfig.downloads.chromium.url, releaseFiles.chromium.url);
  assert.equal(servedConfig.downloads.firefox.url, releaseFiles.firefox.url);
});
