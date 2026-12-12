/**
 * Empaquetado de releases de la extensión.
 *
 * Genera un ZIP/XPI reproducible por target a partir de `dist/<target>` y
 * registra su SHA-256. La Fase 9 completa la firma, los nombres definitivos y
 * los artefactos exigidos por cada tienda.
 */

import fs from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ZipArchive } from 'archiver';

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
export const extensionRoot = path.resolve(scriptsDir, '..');
export const distRoot = path.join(extensionRoot, 'dist');
export const releasesRoot = path.join(extensionRoot, 'releases');

async function exists(file) {
  try {
    await fs.access(file);
    return true;
  } catch {
    return false;
  }
}

async function walkFiles(dir) {
  const found = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const absolute = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await walkFiles(absolute)));
    else if (entry.isFile()) found.push(absolute);
  }
  return found.sort();
}

const FIXED_ZIP_DATE = new Date('1980-01-01T00:00:00Z');

/**
 * @param {string} file
 * @returns {Promise<string>} SHA-256 en hexadecimal.
 */
export async function fileSha256(file) {
  const data = await fs.readFile(file);
  return createHash('sha256').update(data).digest('hex');
}

/**
 * @param {'chromium'|'firefox'} target
 * @returns {Promise<{ file: string, sha256: string }>} Artefacto generado y su hash.
 */
export async function packageTarget(target) {
  if (!['chromium', 'firefox'].includes(target)) {
    throw new Error(`Target desconocido: ${target}`);
  }

  const sourceDir = path.join(distRoot, target);
  if (!(await exists(sourceDir))) {
    throw new Error(`Falta ${sourceDir}. Ejecuta el build antes de empaquetar.`);
  }

  const manifest = JSON.parse(await fs.readFile(path.join(sourceDir, 'manifest.json'), 'utf8'));
  const version = manifest.version || '0.0.0';
  const extension = target === 'firefox' ? 'xpi' : 'zip';
  const fileName = `slidedownloader-${target}-${version}.${extension}`;
  const outputFile = path.join(releasesRoot, fileName);

  await fs.mkdir(releasesRoot, { recursive: true });
  await fs.rm(outputFile, { force: true });

  const files = await walkFiles(sourceDir);
  const entries = [];
  for (const file of files) {
    entries.push({
      name: path.relative(sourceDir, file).split(path.sep).join('/'),
      data: await fs.readFile(file)
    });
  }

  await new Promise((resolve, reject) => {
    const output = createWriteStream(outputFile);
    const archive = new ZipArchive({ zlib: { level: 9 } });

    output.on('close', resolve);
    output.on('error', reject);
    archive.on('error', reject);

    archive.pipe(output);
    for (const entry of entries) {
      archive.append(entry.data, {
        name: entry.name,
        date: FIXED_ZIP_DATE,
        mode: 0o644
      });
    }
    archive.finalize();
  });

  return { file: outputFile, sha256: await fileSha256(outputFile) };
}

/**
 * @param {string[]} [argv]
 */
export async function main(argv = process.argv.slice(2)) {
  const target = argv.find((arg) => !arg.startsWith('--')) || 'all';
  if (!['chromium', 'firefox', 'all'].includes(target)) {
    throw new Error('Uso: package-release.mjs <chromium|firefox|all>');
  }

  const targets = target === 'all' ? ['chromium', 'firefox'] : [target];
  for (const name of targets) {
    const artifact = await packageTarget(name);
    console.log(`✔ ${name}: ${artifact.file}`);
    console.log(`  sha256: ${artifact.sha256}`);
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
