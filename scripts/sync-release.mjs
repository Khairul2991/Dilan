#!/usr/bin/env node
/**
 * Syncs dilan_web/update/latest.json with the latest published GitHub Release
 * from https://github.com/Khairul2991/dilan.
 *
 * Usage:
 *   node scripts/sync-release.mjs           # fetch & write update/latest.json if changed
 *   node scripts/sync-release.mjs --dry-run # fetch & print resulting JSON without writing
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_OWNER = 'Khairul2991';
const REPO_NAME = 'dilan';
const REPO_URL = `https://github.com/${REPO_OWNER}/${REPO_NAME}`;
const RELEASES_LIST_URL = `${REPO_URL}/releases`;
const API_URL = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases/latest`;
const HEX64_RE = /^[A-Fa-f0-9]{64}$/;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const manifestPath = path.resolve(__dirname, '../update/latest.json');
const dryRun = process.argv.includes('--dry-run');

export function normalizeVersion(raw) {
  const m = String(raw || '')
    .trim()
    .match(/^[vV]?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)(?:\+[0-9A-Za-z.-]+)?$/);
  return m ? m[1] : '';
}

export function isOfficialDilanUrl(rawUrl) {
  try {
    const u = new URL(String(rawUrl || '').trim());
    if (u.protocol !== 'https:' || u.hostname.toLowerCase() !== 'github.com') {
      return false;
    }
    if (u.username || u.password || u.hash || (u.port && u.port !== '443')) {
      return false;
    }
    const rawSegs = u.pathname.split('/').filter(Boolean);
    for (const seg of rawSegs) {
      const decoded = decodeURIComponent(seg);
      if (decoded === '.' || decoded === '..' || /[\\/]/.test(decoded)) {
        return false;
      }
    }
    return (
      rawSegs.length >= 2 &&
      rawSegs[0].toLowerCase() === REPO_OWNER.toLowerCase() &&
      rawSegs[1].toLowerCase() === REPO_NAME.toLowerCase()
    );
  } catch {
    return false;
  }
}

export function extractHashFromBody(body, labelPattern) {
  if (typeof body !== 'string' || !body) return '';
  const re = new RegExp(`${labelPattern}[^A-Fa-f0-9\\n]{0,24}([A-Fa-f0-9]{64})`, 'i');
  const m = body.match(re);
  return m ? m[1].toUpperCase() : '';
}

export function parseSha256File(text) {
  if (typeof text !== 'string') return '';
  const m = text.trim().match(/^([A-Fa-f0-9]{64})\b/);
  return m ? m[1].toUpperCase() : '';
}

export function pickPrimaryInstallerAsset(assets) {
  if (!Array.isArray(assets)) return null;
  const installers = assets.filter(
    (a) =>
      a &&
      typeof a.name === 'string' &&
      /^dilan-setup-.*\.exe$/i.test(a.name) &&
      isOfficialDilanUrl(a.browser_download_url)
  );
  return installers.length ? installers[0] : null;
}

export function pickPrimaryZipAsset(assets) {
  if (!Array.isArray(assets)) return null;
  const zips = assets.filter(
    (a) =>
      a &&
      typeof a.name === 'string' &&
      a.name.toLowerCase().endsWith('.zip') &&
      isOfficialDilanUrl(a.browser_download_url)
  );
  if (!zips.length) return null;
  return (
    zips.find((a) => /^dilan-windows-x64-/i.test(a.name)) ||
    zips.find((a) => /windows|win64|x64/i.test(a.name)) ||
    zips[0]
  );
}

export function pickPrimaryAsset(assets) {
  return pickPrimaryInstallerAsset(assets) || pickPrimaryZipAsset(assets);
}

function buildHeaders() {
  const headers = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'DilanWebReleaseSync/1.0',
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  return headers;
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: buildHeaders() });
  if (res.status === 404) return { status: 404, data: null };
  if (!res.ok) {
    throw new Error(`GitHub API ${res.status} ${res.statusText}`);
  }
  return { status: res.status, data: await res.json() };
}

export function isOfficialDilanApiAssetUrl(rawUrl) {
  try {
    const u = new URL(String(rawUrl || '').trim());
    if (u.protocol !== 'https:' || u.hostname.toLowerCase() !== 'api.github.com') {
      return false;
    }
    if (u.username || u.password || u.hash || (u.port && u.port !== '443')) {
      return false;
    }
    const segs = u.pathname.split('/').filter(Boolean);
    return (
      segs.length === 6 &&
      segs[0] === 'repos' &&
      segs[1].toLowerCase() === REPO_OWNER.toLowerCase() &&
      segs[2].toLowerCase() === REPO_NAME.toLowerCase() &&
      segs[3] === 'releases' &&
      segs[4] === 'assets' &&
      /^\d+$/.test(segs[5])
    );
  } catch {
    return false;
  }
}

async function fetchSha256Asset(assets, zipName) {
  if (!Array.isArray(assets) || !zipName) return '';
  const target = assets.find(
    (a) =>
      a &&
      typeof a.name === 'string' &&
      a.name.toLowerCase() === `${zipName.toLowerCase()}.sha256` &&
      typeof a.size === 'number' &&
      a.size > 0 &&
      a.size <= 4096 &&
      isOfficialDilanUrl(a.browser_download_url)
  );
  if (!target) return '';
  try {
    // Prefer immutable API asset URL (keyed by unique asset ID) to avoid stale CDN reads when a release asset is replaced in-place.
    const useApiAsset = isOfficialDilanApiAssetUrl(target.url);
    const endpoint = useApiAsset ? target.url : target.browser_download_url;
    const headers = useApiAsset
      ? { ...buildHeaders(), Accept: 'application/octet-stream', 'Cache-Control': 'no-cache' }
      : { 'User-Agent': 'DilanWebReleaseSync/1.0', 'Cache-Control': 'no-cache' };
    const res = await fetch(endpoint, { headers, cache: 'no-store' });
    if (!res.ok) return '';
    return parseSha256File(await res.text());
  } catch {
    return '';
  }
}

async function main() {
  let existing = {};
  if (fs.existsSync(manifestPath)) {
    existing = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  }

  const { status, data: release } = await fetchJson(API_URL);
  if (status === 404 || !release) {
    console.log('No published GitHub Release found; keeping existing update/latest.json.');
    return;
  }

  const version = normalizeVersion(release.tag_name);
  if (!version) {
    throw new Error(`Invalid release tag_name: ${release.tag_name}`);
  }

  const sameVersion = existing.version === version;
  const installerAsset = pickPrimaryInstallerAsset(release.assets);
  const zipAsset = pickPrimaryZipAsset(release.assets);
  const primaryAsset = installerAsset || zipAsset;
  const releasePageUrl = isOfficialDilanUrl(release.html_url)
    ? release.html_url
    : `${REPO_URL}/releases/tag/${encodeURIComponent(release.tag_name)}`;
  const downloadUrl = primaryAsset ? primaryAsset.browser_download_url : releasePageUrl;

  let installerHash = await fetchSha256Asset(release.assets, installerAsset?.name);
  if (!installerHash && installerAsset) {
    const escaped = installerAsset.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    installerHash = extractHashFromBody(release.body, escaped);
  }
  if (!installerHash && sameVersion && HEX64_RE.test(existing.sha256?.installer || '')) {
    installerHash = existing.sha256.installer.toUpperCase();
  }

  let zipHash = await fetchSha256Asset(release.assets, zipAsset?.name);
  if (!zipHash && zipAsset) {
    const escaped = zipAsset.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    zipHash = extractHashFromBody(release.body, escaped);
  }
  if (!zipHash && sameVersion && HEX64_RE.test(existing.sha256?.zip || '')) {
    zipHash = existing.sha256.zip.toUpperCase();
  }

  let exeHash = extractHashFromBody(release.body, 'dilan\\.exe');
  if (!exeHash && sameVersion && HEX64_RE.test(existing.sha256?.['dilan.exe'] || '')) {
    exeHash = existing.sha256['dilan.exe'].toUpperCase();
  }

  let appSoHash = extractHashFromBody(release.body, '(?:data\\/)?app\\.so');
  if (!appSoHash && sameVersion && HEX64_RE.test(existing.sha256?.['app.so'] || '')) {
    appSoHash = existing.sha256['app.so'].toUpperCase();
  }

  const sha256 = {};
  if (installerHash) sha256.installer = installerHash;
  if (zipHash) sha256.zip = zipHash;
  if (exeHash) sha256['dilan.exe'] = exeHash;
  if (appSoHash) sha256['app.so'] = appSoHash;

  const next = {
    schema: 1,
    app: 'Dilan',
    version,
    platform: 'windows-x64',
    publishedAt:
      typeof release.published_at === 'string' && release.published_at
        ? release.published_at
        : existing.publishedAt || new Date().toISOString(),
    downloadUrl,
    assetName: primaryAsset ? primaryAsset.name : '',
    assetSizeBytes: primaryAsset && typeof primaryAsset.size === 'number' ? primaryAsset.size : 0,
    releasePageUrl,
    releasesListUrl: RELEASES_LIST_URL,
    sha256,
    releaseNotes: sameVersion && existing.releaseNotes
      ? existing.releaseNotes
      : {
          id: `Rilis v${version} untuk Windows 10/11 (x64). Lihat catatan lengkap pada halaman GitHub Releases.`,
          en: `Release v${version} for Windows 10/11 (x64). See full release notes on GitHub Releases.`,
        },
  };

  const formatted = `${JSON.stringify(next, null, 2)}\n`;
  if (dryRun) {
    process.stdout.write(formatted);
    return;
  }

  const currentRaw = fs.existsSync(manifestPath)
    ? fs.readFileSync(manifestPath, 'utf8').replace(/\r\n/g, '\n')
    : '';

  if (currentRaw === formatted) {
    console.log(`update/latest.json is already up to date (v${version}).`);
    return;
  }

  fs.writeFileSync(manifestPath, formatted, 'utf8');
  console.log(`Updated update/latest.json -> v${version} (${next.assetName || 'release page'}).`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
