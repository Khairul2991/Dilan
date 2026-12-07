import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

import {
  extractHashFromBody,
  isOfficialDilanUrl,
  normalizeVersion,
  parseSha256File,
  pickPrimaryZipAsset,
} from './sync-release.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('normalizeVersion handles v-prefix, build metadata, and prereleases', () => {
  assert.equal(normalizeVersion('v1.1.0'), '1.1.0');
  assert.equal(normalizeVersion('V1.2.3+5'), '1.2.3');
  assert.equal(normalizeVersion('1.2.0-beta.2'), '1.2.0-beta.2');
  assert.equal(normalizeVersion('not-a-ver'), '');
});

test('isOfficialDilanUrl allows official repo and rejects traversal/encoded dots/foreign repos', () => {
  assert.equal(
    isOfficialDilanUrl(
      'https://github.com/Khairul2991/Dilan/releases/download/v1.1.0/Dilan-Windows-x64-1.1.0.zip'
    ),
    true
  );
  assert.equal(
    isOfficialDilanUrl('https://github.com/Khairul2991/Dilan/../../evil/repo'),
    false
  );
  assert.equal(
    isOfficialDilanUrl('https://github.com/Khairul2991/Dilan/%2e%2e/%2e%2e/evil/repo'),
    false
  );
  assert.equal(
    isOfficialDilanUrl('https://github.com/other/Dilan/releases/download/v1.1.0/a.zip'),
    false
  );
  assert.equal(
    isOfficialDilanUrl('http://github.com/Khairul2991/Dilan/releases'),
    false
  );
});

test('pickPrimaryZipAsset selects Dilan-Windows-x64 ZIP over generic assets', () => {
  const picked = pickPrimaryZipAsset([
    {
      name: 'notes.txt',
      browser_download_url: 'https://github.com/Khairul2991/Dilan/releases/download/v1.2.0/notes.txt',
    },
    {
      name: 'Dilan-Windows-x64-1.2.0.zip',
      size: 16000000,
      browser_download_url:
        'https://github.com/Khairul2991/Dilan/releases/download/v1.2.0/Dilan-Windows-x64-1.2.0.zip',
    },
    {
      name: 'extra.zip',
      browser_download_url: 'https://github.com/evil/Dilan/releases/download/v1.2.0/extra.zip',
    },
  ]);
  assert.equal(picked?.name, 'Dilan-Windows-x64-1.2.0.zip');
});

test('SHA-256 parsers extract valid 64-hex hashes cleanly', () => {
  const h = '4AEC989CD6EE600A7E5537A74E09052652DC554A761FBC553A2B0A6D8ED7F968';
  assert.equal(parseSha256File(`${h.toLowerCase()} *Dilan-Windows-x64-1.1.0.zip\n`), h);
  assert.equal(extractHashFromBody('- `dilan.exe`: `' + h + '`', 'dilan\\.exe'), h);
  assert.equal(extractHashFromBody('no hash here', 'dilan\\.exe'), '');
});

test('i18n catalogs have complete ID/EN key parity and {version} placeholders', () => {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(rootDir, 'assets/i18n.js'), 'utf8'), ctx);
  const idKeys = Object.keys(ctx.window.DILAN_I18N.id).sort();
  const enKeys = Object.keys(ctx.window.DILAN_I18N.en).sort();
  assert.deepEqual(idKeys, enKeys);
  for (const key of ['hero.eyebrow', 'hero.facts', 'free.badge', 'download.ctaPrimary']) {
    assert.ok(ctx.window.DILAN_I18N.id[key].includes('{version}'), `ID missing {version}: ${key}`);
    assert.ok(ctx.window.DILAN_I18N.en[key].includes('{version}'), `EN missing {version}: ${key}`);
  }
});

test('index.html download CTA uses direct ZIP download without target=_blank', () => {
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const primaryMatch = html.match(/<a[^>]*id="download-primary-btn"[^>]*>/);
  assert.ok(primaryMatch, 'Missing #download-primary-btn');
  assert.match(primaryMatch[0], /releases\/download\/v1\.1\.0\/Dilan-Windows-x64-1\.1\.0\.zip/);
  assert.match(primaryMatch[0], /download="Dilan-Windows-x64-1\.1\.0\.zip"/);
  assert.doesNotMatch(primaryMatch[0], /target="_blank"/);
});
