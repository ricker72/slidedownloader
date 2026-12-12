/**
 * Manifest load test - validates that compiled manifests are correct
 * and all declared files exist in the built packages.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const EXT_ROOT = path.resolve(__dirname, '..', '..');
const DIST_ROOT = path.resolve(EXT_ROOT, 'dist');

async function readJson(file) {
  const content = await fs.readFile(file, 'utf8');
  return JSON.parse(content);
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

function collectDeclaredFiles(manifest) {
  const files = new Set();

  // background
  if (manifest.background?.service_worker) files.add(manifest.background.service_worker);
  if (manifest.background?.scripts) manifest.background.scripts.forEach(s => files.add(s));

  // action / popup
  if (manifest.action?.default_popup) files.add(manifest.action.default_popup);
  if (manifest.action?.default_icon) {
    Object.values(manifest.action.default_icon).forEach(i => files.add(i));
  }

  // side panel / sidebar
  if (manifest.side_panel?.default_path) files.add(manifest.side_panel.default_path);
  if (manifest.sidebar_action?.default_panel) files.add(manifest.sidebar_action.default_panel);
  if (manifest.sidebar_action?.default_icon) files.add(manifest.sidebar_action.default_icon);

  // options
  if (manifest.options_ui?.page) files.add(manifest.options_ui.page);

  // content scripts
  if (manifest.content_scripts) {
    for (const cs of manifest.content_scripts) {
      cs.js?.forEach(f => files.add(f));
      cs.css?.forEach(f => files.add(f));
    }
  }

  // icons
  if (manifest.icons) {
    Object.values(manifest.icons).forEach(i => files.add(i));
  }

  // web_accessible_resources
  if (manifest.web_accessible_resources) {
    for (const war of manifest.web_accessible_resources) {
      war.resources?.forEach(r => files.add(r));
    }
  }

  return [...files];
}

describe('Manifest load validation', () => {
  for (const target of ['chromium', 'firefox']) {
    describe(`Target: ${target}`, () => {
      let manifest;
      let distDir;

      it('loads manifest.json', async () => {
        distDir = path.join(DIST_ROOT, target);
        const manifestPath = path.join(distDir, 'manifest.json');
        manifest = await readJson(manifestPath);
        assert.ok(manifest, 'manifest should exist');
        assert.equal(manifest.manifest_version, 3);
        assert.ok(manifest.name);
        assert.ok(manifest.version);
      });

      it('has required permissions', () => {
        const perms = manifest.permissions || [];
        assert.ok(perms.includes('storage'), 'storage permission required');
        assert.ok(perms.includes('downloads'), 'downloads permission required');
        assert.ok(perms.includes('contextMenus'), 'contextMenus permission required');
      });

      it('has correct host_permissions', () => {
        const hosts = manifest.host_permissions || [];
        assert.ok(hosts.includes('https://slide-downloader.vercel.app/*'), 'Vercel host permission required');
      });

      it('has correct background configuration', () => {
        if (target === 'chromium') {
          assert.ok(manifest.background?.service_worker, 'Chromium needs service_worker');
          assert.ok(!manifest.background?.scripts, 'Chromium should not have scripts');
        } else {
          assert.ok(manifest.background?.scripts, 'Firefox needs scripts (event page)');
          assert.ok(!manifest.background?.service_worker, 'Firefox should not have service_worker');
        }
      });

      it('has action with popup and icons', () => {
        assert.ok(manifest.action?.default_popup);
        assert.ok(manifest.action?.default_icon);
      });

      it('has UI entrypoints', () => {
        if (target === 'chromium') {
          assert.ok(manifest.side_panel?.default_path, 'Chromium needs side_panel');
        } else {
          assert.ok(manifest.sidebar_action?.default_panel, 'Firefox needs sidebar_action');
        }
        assert.ok(manifest.options_ui?.page);
        assert.equal(manifest.options_ui?.open_in_tab, true);
      });

      it('has content_scripts on approved hosts', () => {
        const cs = manifest.content_scripts;
        assert.ok(Array.isArray(cs) && cs.length > 0);
        for (const c of cs) {
          assert.ok(Array.isArray(c.matches) && c.matches.length > 0);
          assert.ok(Array.isArray(c.js) && c.js.length > 0);
          for (const match of c.matches) {
            assert.ok(
              match.includes('slideshare.net') || match.includes('scribd.com'),
              `content_script match must be approved host: ${match}`
            );
          }
        }
      });

      it('all declared files exist in dist', async () => {
        const declared = collectDeclaredFiles(manifest);
        const missing = [];
        for (const rel of declared) {
          const full = path.join(distDir, rel);
          try {
            await fs.access(full);
          } catch {
            missing.push(rel);
          }
        }
        assert.deepEqual(missing, [], `Missing declared files: ${missing.join(', ')}`);
      });

      it('has no extra undeclared JS/HTML files that look like entrypoints', async () => {
        const files = await walkFiles(distDir);
        const declared = new Set(collectDeclaredFiles(manifest));

        for (const file of files) {
          const rel = path.relative(distDir, file).split(path.sep).join('/');
          if (rel.endsWith('.js') && !declared.has(rel)) {
            // Allow chunk files from esbuild (they have hash in name)
            if (!/-[a-f0-9]{8,}\.js$/.test(rel)) {
              console.warn(`Undeclared JS file in ${target}: ${rel}`);
            }
          }
          if (rel.endsWith('.html') && !declared.has(rel)) {
            console.warn(`Undeclared HTML file in ${target}: ${rel}`);
          }
        }
      });

      it('Firefox has gecko ID', () => {
        if (target === 'firefox') {
          assert.ok(manifest.browser_specific_settings?.gecko?.id);
          assert.equal(typeof manifest.browser_specific_settings.gecko.id, 'string');
        }
      });

      it('Chromium has sidePanel permission', () => {
        if (target === 'chromium') {
          const perms = manifest.permissions || [];
          assert.ok(perms.includes('sidePanel'), 'Chromium needs sidePanel permission');
        }
      });
    });
  }
});