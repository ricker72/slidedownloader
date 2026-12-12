/**
 * Validador de manifiestos de la extensión.
 *
 * Se usa de dos formas:
 * - CLI: `node scripts/validate-manifests.mjs` sobre `manifests/*.json`.
 * - Módulo: tests unitarios importan `validateManifest` con manifiestos
 *   sintéticos y comprueban que cada regla rechaza lo que debe rechazar.
 *
 * Las rutas declaradas se comprueban contra `dist/<target>` cuando ese
 * directorio existe. Así la validación previa al build no falla por páginas
 * que todavía no se han generado, pero el build final sí exige que todo
 * archivo declarado exista.
 */

import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
export const extensionRoot = path.resolve(scriptsDir, '..');

/** Dominios aprobados para host_permissions y content_scripts. */
export const APPROVED_HOSTS = Object.freeze([
  'slide-downloader.vercel.app',
  'slideshare.net',
  '*.slideshare.net',
  'scribd.com',
  '*.scribd.com'
]);

/** Permisos que la extensión no debe solicitar nunca. */
export const FORBIDDEN_PERMISSIONS = Object.freeze([
  'cookies',
  'history',
  'webRequest',
  'proxy',
  'nativeMessaging',
  'debugger'
]);

const SEMVER_RE = /^\d+\.\d+\.\d+$/;
const GECKO_ID_RE = /^[^@\s]+@[^@\s]+$/;

/** @param {string} file */
export function pathExists(file) {
  try {
    return fs.existsSync(file);
  } catch {
    return false;
  }
}

/**
 * Parsea un manifiesto y devuelve un error legible si el JSON no es válido.
 * @param {string} text
 * @param {string} [label]
 * @returns {object}
 */
export function parseManifestText(text, label = 'manifest') {
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('la raíz debe ser un objeto JSON');
    }
    return parsed;
  } catch (error) {
    throw new Error(`${label}: JSON inválido (${error.message})`);
  }
}

/**
 * @param {string} value
 * @returns {boolean}
 */
export function isApprovedHostPattern(value) {
  if (typeof value !== 'string' || !value || value.includes('<all_urls>')) return false;
  if (!/^https:\/\//i.test(value)) return false;

  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') return false;
  if (parsed.port) return false;

  const host = parsed.hostname.toLowerCase();
  return (
    host === 'slide-downloader.vercel.app' ||
    host === 'slideshare.net' ||
    host.endsWith('.slideshare.net') ||
    host === 'scribd.com' ||
    host.endsWith('.scribd.com')
  );
}

/**
 * Rutas de archivo declaradas por el manifiesto.
 * @param {object} manifest
 * @returns {Set<string>}
 */
export function collectDeclaredFiles(manifest) {
  const declared = new Set();

  if (manifest?.background?.service_worker) declared.add(manifest.background.service_worker);
  for (const script of manifest?.background?.scripts || []) declared.add(script);

  for (const item of manifest?.content_scripts || []) {
    for (const script of item?.js || []) declared.add(script);
    for (const style of item?.css || []) declared.add(style);
  }

  if (manifest?.action?.default_popup) declared.add(manifest.action.default_popup);
  if (manifest?.side_panel?.default_path) declared.add(manifest.side_panel.default_path);
  if (manifest?.sidebar_action?.default_panel) declared.add(manifest.sidebar_action.default_panel);
  if (manifest?.options_ui?.page) declared.add(manifest.options_ui.page);

  for (const icon of Object.values(manifest?.icons || {})) declared.add(icon);
  for (const icon of Object.values(manifest?.action?.default_icon || {})) declared.add(icon);
  if (manifest?.sidebar_action?.default_icon) declared.add(manifest.sidebar_action.default_icon);

  return declared;
}

/** @param {string} value */
function isRemoteReference(value) {
  return typeof value === 'string' && (/^https?:\/\//i.test(value) || value.startsWith('//'));
}

/**
 * Valida un manifiesto ya parseado.
 *
 * @param {object} manifest
 * @param {{ target?: 'chromium'|'firefox', builtDir?: string|null }} [options]
 * @returns {string[]} Lista de errores; vacía cuando el manifiesto es válido.
 */
export function validateManifest(manifest, { target, builtDir = null } = {}) {
  const errors = [];
  const add = (message) => errors.push(message);

  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    return ['el manifiesto debe ser un objeto JSON'];
  }

  if (target && !['chromium', 'firefox'].includes(target)) {
    add(`target desconocido: ${target}`);
  }

  if (manifest.manifest_version !== 3) add('manifest_version debe ser 3');
  if (typeof manifest.name !== 'string' || !manifest.name.trim()) add('name es obligatorio');
  if (typeof manifest.version !== 'string' || !SEMVER_RE.test(manifest.version)) {
    add('version debe ser SemVer (X.Y.Z)');
  }

  const serialized = JSON.stringify(manifest);
  if (serialized.includes('<all_urls>')) add('no se permite <all_urls>');

  const permissions = [
    ...(Array.isArray(manifest.permissions) ? manifest.permissions : []),
    ...(Array.isArray(manifest.optional_permissions) ? manifest.optional_permissions : [])
  ];
  for (const permission of permissions) {
    if (FORBIDDEN_PERMISSIONS.includes(permission)) {
      add(`permiso prohibido: ${permission}`);
    }
  }

  for (const host of manifest.host_permissions || []) {
    if (!isApprovedHostPattern(host)) add(`host_permission no aprobado: ${host}`);
  }

  for (const item of manifest.content_scripts || []) {
    for (const match of item?.matches || []) {
      if (!isApprovedHostPattern(match)) add(`content_scripts match no aprobado: ${match}`);
    }
  }

  const csp = manifest.content_security_policy;
  const cspText = typeof csp === 'string' ? csp : JSON.stringify(csp || {});
  if (/unsafe-eval/i.test(cspText)) add('content_security_policy no puede usar unsafe-eval');

  for (const relative of collectDeclaredFiles(manifest)) {
    if (isRemoteReference(relative)) add(`archivo remoto no permitido: ${relative}`);
  }

  if (manifest.background?.service_worker && isRemoteReference(manifest.background.service_worker)) {
    add('background.service_worker debe ser local');
  }
  for (const script of manifest.background?.scripts || []) {
    if (isRemoteReference(script)) add(`background.scripts debe ser local: ${script}`);
  }

  if (target === 'chromium' && manifest.sidebar_action) {
    add('Chromium no debe declarar sidebar_action');
  }
  if (target === 'firefox' && manifest.side_panel) {
    add('Firefox no debe declarar side_panel');
  }

  if (target === 'firefox') {
    const geckoId = manifest.browser_specific_settings?.gecko?.id;
    if (typeof geckoId !== 'string' || !GECKO_ID_RE.test(geckoId)) {
      add('Firefox requiere browser_specific_settings.gecko.id estable');
    }
  }

  if (builtDir) {
    for (const relative of collectDeclaredFiles(manifest)) {
      if (isRemoteReference(relative)) continue;
      const absolute = path.resolve(builtDir, relative);
      const root = path.resolve(builtDir);
      if (!absolute.startsWith(root + path.sep) || !pathExists(absolute)) {
        add(`archivo declarado inexistente en el paquete: ${relative}`);
      }
    }
  }

  return errors;
}

async function readManifest(file) {
  const text = await fsp.readFile(file, 'utf8');
  return parseManifestText(text, file);
}

async function main() {
  let failed = false;

  for (const target of ['chromium', 'firefox']) {
    const manifestPath = path.join(extensionRoot, 'manifests', `${target}.json`);
    let manifest;
    try {
      manifest = await readManifest(manifestPath);
    } catch (error) {
      console.error(`✖ ${error.message}`);
      failed = true;
      continue;
    }

    const builtDir = path.join(extensionRoot, 'dist', target);
    const errors = validateManifest(manifest, {
      target,
      builtDir: pathExists(builtDir) ? builtDir : null
    });

    if (errors.length) {
      failed = true;
      console.error(`✖ ${target}:`);
      for (const error of errors) console.error(`  - ${error}`);
    } else {
      console.log(`✔ ${target}: manifiesto válido`);
    }
  }

  process.exitCode = failed ? 1 : 0;
}

const invokedDirectly =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  main().catch((error) => {
    console.error(error.stack || error.message);
    process.exitCode = 1;
  });
}
