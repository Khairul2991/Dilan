import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

import {
  extractHashFromBody,
  isOfficialDilanApiAssetUrl,
  isOfficialDilanUrl,
  normalizeVersion,
  parseSha256File,
  pickPrimaryAsset,
  pickPrimaryInstallerAsset,
  pickPrimaryZipAsset,
} from './sync-release.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('normalizeVersion handles v-prefix, build metadata, and prereleases', () => {
  assert.equal(normalizeVersion('v1.2.0'), '1.2.0');
  assert.equal(normalizeVersion('V1.2.3+5'), '1.2.3');
  assert.equal(normalizeVersion('1.2.0-beta.2'), '1.2.0-beta.2');
  assert.equal(normalizeVersion('not-a-ver'), '');
});

test('isOfficialDilanUrl allows official repo and rejects traversal/encoded dots/foreign repos', () => {
  assert.equal(
    isOfficialDilanUrl(
      'https://github.com/Khairul2991/dilan/releases/download/v1.2.0/Dilan-Windows-x64-1.2.0.zip'
    ),
    true
  );
  assert.equal(
    isOfficialDilanUrl('https://github.com/Khairul2991/dilan/../../evil/repo'),
    false
  );
  assert.equal(
    isOfficialDilanUrl('https://github.com/Khairul2991/dilan/%2e%2e/%2e%2e/evil/repo'),
    false
  );
  assert.equal(
    isOfficialDilanUrl('https://github.com/other/dilan/releases/download/v1.2.0/a.zip'),
    false
  );
  assert.equal(
    isOfficialDilanUrl('http://github.com/Khairul2991/dilan/releases'),
    false
  );
  assert.equal(
    isOfficialDilanApiAssetUrl('https://api.github.com/repos/Khairul2991/dilan/releases/assets/860082812'),
    true
  );
  assert.equal(
    isOfficialDilanApiAssetUrl('https://api.github.com/repos/other/dilan/releases/assets/860082812'),
    false
  );
  assert.equal(
    isOfficialDilanApiAssetUrl('https://api.github.com/repos/Khairul2991/dilan/releases/assets/not-a-num'),
    false
  );
});

test('pages.yml separates build/upload from deploy, guards main ref, and uses Node 24 actions', () => {
  const workflow = fs.readFileSync(path.join(rootDir, '.github/workflows/pages.yml'), 'utf8');
  assert.match(workflow, /actions:\s*write/);
  assert.match(workflow, /if:\s*\$\{\{\s*github\.ref != 'refs\/heads\/main' && steps\.commit_manifest\.outputs\.changed == 'true'\s*\}\}/);
  assert.match(workflow, /gh workflow run pages\.yml --repo "\$\{\{ github\.repository \}\}" --ref main/);
  assert.match(workflow, /\bbuild:\s*\r?\n\s+needs:\s*sync-release/);
  assert.match(workflow, /\bdeploy:\s*\r?\n\s+needs:\s*build/);
  assert.match(workflow, /uses:\s*actions\/upload-pages-artifact@v5/);
  assert.match(workflow, /uses:\s*actions\/deploy-pages@v5/);
});

test('pickPrimaryZipAsset selects Dilan-Windows-x64 ZIP over generic assets', () => {
  const picked = pickPrimaryZipAsset([
    {
      name: 'notes.txt',
      browser_download_url: 'https://github.com/Khairul2991/dilan/releases/download/v1.2.0/notes.txt',
    },
    {
      name: 'Dilan-Windows-x64-1.2.0.zip',
      size: 16000000,
      browser_download_url:
        'https://github.com/Khairul2991/dilan/releases/download/v1.2.0/Dilan-Windows-x64-1.2.0.zip',
    },
    {
      name: 'extra.zip',
      browser_download_url: 'https://github.com/evil/dilan/releases/download/v1.2.0/extra.zip',
    },
  ]);
  assert.equal(picked?.name, 'Dilan-Windows-x64-1.2.0.zip');
});

test('pickPrimaryAsset prefers Dilan-Setup installer over portable ZIP and ignores foreign URLs', () => {
  const assets = [
    {
      name: 'Dilan-Windows-x64-1.2.0.zip',
      size: 15712560,
      browser_download_url:
        'https://github.com/Khairul2991/dilan/releases/download/v1.2.0/Dilan-Windows-x64-1.2.0.zip',
    },
    {
      name: 'Dilan-Setup-1.2.0.exe',
      size: 15451136,
      browser_download_url:
        'https://github.com/Khairul2991/dilan/releases/download/v1.2.0/Dilan-Setup-1.2.0.exe',
    },
    {
      name: 'Dilan-Setup-9.9.9.exe',
      browser_download_url: 'https://github.com/evil/dilan/releases/download/v9.9.9/Dilan-Setup-9.9.9.exe',
    },
  ];
  assert.equal(pickPrimaryInstallerAsset(assets)?.name, 'Dilan-Setup-1.2.0.exe');
  assert.equal(pickPrimaryAsset(assets)?.name, 'Dilan-Setup-1.2.0.exe');
  assert.equal(pickPrimaryAsset([assets[0]])?.name, 'Dilan-Windows-x64-1.2.0.zip');
});

test('SHA-256 parsers extract valid 64-hex hashes cleanly', () => {
  const h = '4AEC989CD6EE600A7E5537A74E09052652DC554A761FBC553A2B0A6D8ED7F968';
  assert.equal(parseSha256File(`${h.toLowerCase()} *Dilan-Windows-x64-1.2.0.zip\n`), h);
  assert.equal(extractHashFromBody('- `dilan.exe`: `' + h + '`', 'dilan\\.exe'), h);
  assert.equal(extractHashFromBody('- `data/app.so`: `' + h + '`', '(?:data\\/)?app\\.so'), h);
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

test('index.html download CTA uses direct Setup EXE download without target=_blank', () => {
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const primaryMatch = html.match(/<a[^>]*id="download-primary-btn"[^>]*>/);
  assert.ok(primaryMatch, 'Missing #download-primary-btn');
  assert.match(primaryMatch[0], /releases\/download\/v1\.2\.1\/Dilan-Setup-1\.2\.1\.exe/);
  assert.match(primaryMatch[0], /download="Dilan-Setup-1\.2\.1\.exe"/);
  assert.doesNotMatch(primaryMatch[0], /target="_blank"/);
});

test('every data-i18n, data-i18n-aria, and data-i18n-placeholder key in index.html exists in ID and EN', () => {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(rootDir, 'assets/i18n.js'), 'utf8'), ctx);
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const attrRe = /data-i18n(?:-(?:aria|placeholder))?="([^"]+)"/g;
  let m;
  let count = 0;
  while ((m = attrRe.exec(html)) !== null) {
    count += 1;
    const key = m[1];
    assert.ok(Object.prototype.hasOwnProperty.call(ctx.window.DILAN_I18N.id, key), `Missing ID key: ${key}`);
    assert.ok(Object.prototype.hasOwnProperty.call(ctx.window.DILAN_I18N.en, key), `Missing EN key: ${key}`);
  }
  assert.ok(count > 50, 'Expected i18n attributes in index.html');
});

test('index.html Contact Me section has semantic mailto form, accessible copy controls, and nav links', () => {
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  assert.match(html, /<section class="section section--contact" id="contact">/);
  assert.match(html, /<form[^>]*id="contact-form"[^>]*action="mailto:auni4040@gmail\.com"[^>]*method="GET"/s);
  assert.match(html, /<input[^>]*id="contact-subject"[^>]*name="subject"[^>]*required/s);
  assert.match(html, /<textarea[^>]*id="contact-body"[^>]*name="body"[^>]*required/s);
  assert.match(html, /<a[^>]*id="contact-email"[^>]*href="mailto:auni4040@gmail\.com">auni4040@gmail\.com<\/a>/);
  assert.match(html, /<button[^>]*id="copy-email-btn"[^>]*command="--copy"[^>]*commandfor="contact-email"/s);
  assert.match(html, /id="contact-copy-status"[^>]*role="status"/);
  assert.match(html, /id="contact-form-status"[^>]*role="status"/);
  const contactNavLinks = html.match(/href="#contact"/g) || [];
  assert.equal(contactNavLinks.length, 3, 'Expected #contact links in desktop nav, mobile drawer, and footer');
});

test('site.js contact form validates after interaction, opens encoded mailto URL, and copies email', async () => {
  const makeEl = (id, tag = 'div') => {
    const attrs = new Map();
    const listeners = new Map();
    const classes = new Set();
    const el = {
      id,
      tagName: tag.toUpperCase(),
      value: '',
      textContent: '',
      innerText: '',
      hidden: false,
      noValidate: false,
      focused: false,
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
        toggle: (c, force) => (force ? classes.add(c) : classes.delete(c)),
        contains: (c) => classes.has(c),
      },
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
      removeAttribute: (k) => attrs.delete(k),
      hasAttribute: (k) => attrs.has(k),
      addEventListener: (type, fn) => {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      dispatch: (type, ev = {}) => {
        const event = { target: el, currentTarget: el, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...ev };
        for (const fn of listeners.get(type) || []) fn(event);
        return event;
      },
      checkValidity: () => el.value.length > 0,
      focus: () => { el.focused = true; },
      querySelector: () => null,
      querySelectorAll: () => [],
      closest: (sel) => (sel === 'button[command="--copy"]' && id === 'copy-email-btn' ? el : null),
    };
    return el;
  };

  const form = makeEl('contact-form', 'form');
  const subjectEl = makeEl('contact-subject', 'input');
  subjectEl.setAttribute('data-error', 'contact-subject-error');
  const bodyEl = makeEl('contact-body', 'textarea');
  bodyEl.setAttribute('data-error', 'contact-body-error');
  const subjectErr = makeEl('contact-subject-error', 'p');
  subjectErr.hidden = true;
  const bodyErr = makeEl('contact-body-error', 'p');
  bodyErr.hidden = true;
  const formStatus = makeEl('contact-form-status', 'p');
  const emailEl = makeEl('contact-email', 'a');
  emailEl.textContent = 'auni4040@gmail.com';
  emailEl.innerText = 'auni4040@gmail.com';
  const copyBtn = makeEl('copy-email-btn', 'button');
  copyBtn.setAttribute('command', '--copy');
  copyBtn.setAttribute('commandfor', 'contact-email');
  const copyStatus = makeEl('contact-copy-status', 'span');

  const elements = new Map([
    ['contact-form', form],
    ['contact-subject', subjectEl],
    ['contact-body', bodyEl],
    ['contact-subject-error', subjectErr],
    ['contact-body-error', bodyErr],
    ['contact-form-status', formStatus],
    ['contact-email', emailEl],
    ['copy-email-btn', copyBtn],
    ['contact-copy-status', copyStatus],
  ]);

  const docListeners = new Map();
  let copiedText = '';
  const windowObj = {
    location: { protocol: 'file:', href: 'https://khairul2991.github.io/dilan/' },
    scrollY: 0,
    localStorage: { getItem: () => null, setItem: () => {} },
    addEventListener: () => {},
    matchMedia: () => ({ matches: true }),
  };
  const documentObj = {
    documentElement: { lang: 'id' },
    title: '',
    activeElement: null,
    getElementById: (id) => elements.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: (type, fn) => {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
  };
  const ctx = {
    window: windowObj,
    document: documentObj,
    navigator: {
      clipboard: {
        writeText: async (text) => { copiedText = text; },
      },
    },
    requestAnimationFrame: (fn) => fn(),
    setTimeout: () => 1,
    clearTimeout: () => {},
    URL,
    WeakMap,
  };
  ctx.window.document = documentObj;

  vm.runInNewContext(fs.readFileSync(path.join(rootDir, 'assets/i18n.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(rootDir, 'assets/site.js'), 'utf8'), ctx);
  for (const fn of docListeners.get('DOMContentLoaded') || []) fn();

  assert.equal(form.noValidate, true);

  // 1. Empty submit flags both fields and focuses first invalid field
  form.dispatch('submit');
  assert.equal(subjectEl.getAttribute('aria-invalid'), 'true');
  assert.equal(subjectEl.getAttribute('aria-describedby'), 'contact-subject-error');
  assert.equal(subjectErr.hidden, false);
  assert.equal(bodyEl.getAttribute('aria-invalid'), 'true');
  assert.equal(bodyErr.hidden, false);
  assert.equal(subjectEl.focused, true);

  // 2. Whitespace-only input remains invalid
  subjectEl.value = '   ';
  subjectEl.dispatch('input');
  assert.equal(subjectEl.getAttribute('aria-invalid'), 'true');

  // 3. Valid input clears error state immediately on input
  subjectEl.value = 'Laporan Bug Island';
  subjectEl.dispatch('input');
  assert.equal(subjectEl.getAttribute('aria-invalid'), 'false');
  assert.equal(subjectEl.getAttribute('aria-describedby'), null);
  assert.equal(subjectErr.hidden, true);

  bodyEl.value = 'Halo,\nBaris kedua';
  bodyEl.dispatch('input');
  assert.equal(bodyEl.getAttribute('aria-invalid'), 'false');
  assert.equal(bodyErr.hidden, true);

  // 4. Valid submit constructs RFC-safe encoded mailto URL and preserves user text
  form.dispatch('submit');
  const expectedMailto =
    'mailto:auni4040@gmail.com?subject=Laporan%20Bug%20Island&body=Halo%2C%0D%0ABaris%20kedua';
  assert.equal(form.getAttribute('data-last-mailto'), expectedMailto);
  assert.equal(windowObj.location.href, expectedMailto);
  assert.equal(formStatus.getAttribute('data-visible'), 'true');
  assert.match(formStatus.textContent, /auni4040@gmail\.com/);
  assert.equal(subjectEl.value, 'Laporan Bug Island');
  assert.equal(bodyEl.value, 'Halo,\nBaris kedua');

  // 5. Clicking copy-email-btn copies address and updates external live region
  for (const fn of docListeners.get('click') || []) {
    fn({ target: copyBtn, defaultPrevented: false });
  }
  await new Promise((r) => setImmediate(r));
  assert.equal(copiedText, 'auni4040@gmail.com');
  assert.equal(copyBtn.hasAttribute('data-copied'), true);
  assert.equal(copyStatus.getAttribute('data-state'), 'ok');
  assert.ok(copyStatus.textContent.length > 0);
});

test('all landing sections occupy full 100dvh with y=0 scroll alignment', () => {
  const css = fs.readFileSync(path.join(rootDir, 'assets/site.css'), 'utf8');
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');

  assert.match(css, /--nav-h:\s*64px;/);
  for (const selector of ['\\.hero', '\\.stage-section', '\\.section']) {
    const match = css.match(new RegExp(`${selector}\\s*\\{[^}]+\\}`));
    assert.ok(match, `Missing ${selector} rule`);
    assert.match(match[0], /min-height:\s*100dvh;/, `${selector} missing 100dvh`);
    assert.match(match[0], /display:\s*flex;/, `${selector} missing flex centering`);
    assert.match(match[0], /justify-content:\s*center;/, `${selector} missing justify-content`);
    assert.match(match[0], /scroll-margin-top:\s*0;/, `${selector} missing scroll-margin-top: 0`);
  }
  assert.doesNotMatch(css, /\.section--contact\s*\{/);

  for (const [cls, id] of [
    ['hero', 'top'],
    ['stage-section', 'stage'],
    ['section', 'features'],
    ['section', 'free'],
    ['section', 'privacy'],
    ['section', 'download'],
    ['section section--contact', 'contact'],
  ]) {
    assert.match(html, new RegExp(`<section class="${cls}" id="${id}"`));
  }
});
