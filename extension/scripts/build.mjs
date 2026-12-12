/**
 * Build reproducible de la extensión para Chromium y Firefox.
 *
 * - Limpia solo `extension/dist/<target>`.
 * - Empaqueta los entrypoints que existan con esbuild (IIFE, sin imports
 *   externos pendientes).
 * - Copia páginas, estilos, iconos y locales.
 * - Valida el manifiesto de salida y que todo archivo declarado exista.
 *
 * Se puede importar desde los tests: `main()` solo se ejecuta al invocar el
 * script directamente.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

import { validateManifest, collectDeclaredFiles } from './validate-manifests.mjs';

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
export const extensionRoot = path.resolve(scriptsDir, '..');
export const distRoot = path.join(extensionRoot, 'dist');

/** Entrypoints objetivo; solo se compilan los que ya existen. */
export const SOURCE_ENTRYPOINTS = Object.freeze({
  background: 'src/background/background.js',
  content: 'src/content/content.js',
  panel: 'src/ui/panel/panel.js',
  popup: 'src/ui/popup/popup.js',
  sidebar: 'src/ui/sidebar/sidebar.js',
  options: 'src/ui/options/options.js'
});

const STATIC_UI_FILES = Object.freeze([
  ['src/ui/panel/panel.html', 'panel.html'],
  ['src/ui/panel/panel.css', 'panel.css'],
  ['src/ui/popup/popup.html', 'popup.html'],
  ['src/ui/popup/popup.css', 'popup.css'],
  ['src/ui/sidebar/sidebar.html', 'sidebar.html'],
  ['src/ui/sidebar/sidebar.css', 'sidebar.css'],
  ['src/ui/options/options.html', 'options.html'],
  ['src/ui/options/options.css', 'options.css']
]);

const RESIDUAL_POLYFILL_RE =
  /(?:from\s*['"]webextension-polyfill['"]|require\(\s*['"]webextension-polyfill['"]\s*\))/;
const REMOTE_SCRIPT_RE = /<script\b[^>]*\bsrc\s*=\s*["'](?:https?:)?\/\//i;

/** @param {string} file */
export async function exists(file) {
  try {
    await fs.access(file);
    return true;
  } catch {
    return false;
  }
}

async function copyIfExists(from, to) {
  if (await exists(from)) {
    await fs.mkdir(path.dirname(to), { recursive: true });
    await fs.cp(from, to, { recursive: true, force: true });
  }
}

async function walkFiles(dir) {
  const found = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const absolute = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await walkFiles(absolute)));
    else if (entry.isFile()) found.push(absolute);
  }
  return found;
}

/**
 * Valida el paquete ya generado, no solo el manifiesto fuente.
 * @param {string} outputDir
 * @param {'chromium'|'firefox'} name
 * @returns {Promise<true>}
 */
export async function validateBuiltPackage(outputDir, name) {
  const manifestPath = path.join(outputDir, 'manifest.json');
  if (!(await exists(manifestPath))) {
    throw new Error(`${name}: falta manifest.json en el paquete`);
  }

  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
  const errors = validateManifest(manifest, { target: name, builtDir: outputDir });
  if (errors.length) {
    throw new Error(`${name}: manifiesto de salida inválido:\n- ${errors.join('\n- ')}`);
  }

  const files = await walkFiles(outputDir);

  for (const file of files) {
    const relative = path.relative(outputDir, file).split(path.sep).join('/');
    const content = await fs.readFile(file, 'utf8').catch(() => null);

    if (content == null) continue;

    if (relative.endsWith('.js') && RESIDUAL_POLYFILL_RE.test(content)) {
      throw new Error(`${name}: import de webextension-polyfill sin empaquetar en ${relative}`);
    }

    if (relative.endsWith('.html') && REMOTE_SCRIPT_RE.test(content)) {
      throw new Error(`${name}: script remoto no permitido en ${relative}`);
    }
  }

  // Comprobación redundante deliberada: collectDeclaredFiles es la fuente de
  // verdad compartida con el validador y debe cubrir todas las rutas.
  for (const relative of collectDeclaredFiles(manifest)) {
    if (!(await exists(path.join(outputDir, relative)))) {
      throw new Error(`${name}: manifest file missing: ${relative}`);
    }
  }

  return true;
}

/**
 * @param {'chromium'|'firefox'} name
 */
export async function buildTarget(name) {
  if (!['chromium', 'firefox'].includes(name)) {
    throw new Error(`Target desconocido: ${name}`);
  }

  const manifestPath = path.join(extensionRoot, 'manifests', `${name}.json`);
  const outputDir = path.join(distRoot, name);
  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));

  const sourceErrors = validateManifest(manifest, { target: name, builtDir: null });
  if (sourceErrors.length) {
    throw new Error(`${name}: manifiesto fuente inválido:\n- ${sourceErrors.join('\n- ')}`);
  }

  await fs.rm(outputDir, { recursive: true, force: true });
  await fs.mkdir(outputDir, { recursive: true });

  const entries = {};
  for (const [outputName, relativeSource] of Object.entries(SOURCE_ENTRYPOINTS)) {
    const absoluteSource = path.join(extensionRoot, relativeSource);
    if (await exists(absoluteSource)) entries[outputName] = absoluteSource;
  }

  if (Object.keys(entries).length) {
    await build({
      entryPoints: entries,
      outdir: outputDir,
      entryNames: '[name]',
      bundle: true,
      format: 'iife',
      platform: 'browser',
      target: name === 'firefox' ? ['firefox121'] : ['chrome114'],
      sourcemap: false,
      legalComments: 'eof',
      logLevel: 'info'
    });
  }

  for (const [from, to] of STATIC_UI_FILES) {
    await copyIfExists(path.join(extensionRoot, from), path.join(outputDir, to));
  }

  await copyIfExists(path.join(extensionRoot, 'assets/icons'), path.join(outputDir, 'icons'));
  await copyIfExists(path.join(extensionRoot, 'src/_locales'), path.join(outputDir, '_locales'));

  await fs.writeFile(
    path.join(outputDir, 'manifest.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
    'utf8'
  );

  await validateBuiltPackage(outputDir, name);

  console.log(`✔ ${name}: ${outputDir}`);
  return outputDir;
}

/**
 * @param {string[]} [argv]
 */
export async function main(argv = process.argv.slice(2)) {
  if (argv.includes('--clean')) {
    await fs.rm(distRoot, { recursive: true, force: true });
    console.log(`✔ clean: ${distRoot}`);
    return;
  }

  const target = argv.find((arg) => !arg.startsWith('--')) || 'all';
  if (!['chromium', 'firefox', 'all'].includes(target)) {
    throw new Error(`Uso: build.mjs <chromium|firefox|all> [--clean]`);
  }

  const targets = target === 'all' ? ['chromium', 'firefox'] : [target];
  for (const name of targets) {
    await buildTarget(name);
  }
}

const invokedDirectly =
  process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (invokedDirectly) {
  main().catch((error) => {
    console.error(error.stack || error.message);
    process.exitCode = 1;
  });
}
