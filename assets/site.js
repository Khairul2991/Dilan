/* Dilan Landing Page Interactions */
(function () {
  'use strict';

  var DEFAULT_LANG = 'id';
  var STORAGE_KEY = 'dilan_web_lang';
  var RELEASE_CACHE_KEY = 'dilan_web_release_cache_v2';
  var RELEASE_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
  var GITHUB_API_LATEST = 'https://api.github.com/repos/Khairul2991/dilan/releases/latest';
  var RELEASES_LIST_URL = 'https://github.com/Khairul2991/dilan/releases';
  var CONTACT_EMAIL = 'auni4040@gmail.com';
  var STAGE_STATES = ['rest', 'lyrics', 'music', 'agents', 'prayer', 'focus'];
  var activeStage = 'lyrics';
  var currentLang = DEFAULT_LANG;

  var releaseData = {
    version: '1.2.1',
    downloadUrl: 'https://github.com/Khairul2991/dilan/releases/download/v1.2.1/Dilan-Setup-1.2.1.exe',
    assetName: 'Dilan-Setup-1.2.1.exe',
    assetSizeBytes: 15502336,
    releasePageUrl: 'https://github.com/Khairul2991/dilan/releases/tag/v1.2.1',
    releasesListUrl: RELEASES_LIST_URL,
    sha256Installer: 'FCD54CA31AEE7BF7C8831CA078B6138AB689E2DA2B183055F2ECDD7AF8A5899B',
    sha256Exe: 'E035957D17B701E8CE31CABF8009ED51CABA63814421EB665C3A33D7CE21A8D9',
    sha256Zip: '8538C404B375BC36461D65C2B3825B8C1381696B0FDA6128B31A74ABA6402ED7'
  };

  function dict(lang) {
    return (window.DILAN_I18N && window.DILAN_I18N[lang]) || window.DILAN_I18N.id;
  }

  function t(key) {
    var table = dict(currentLang);
    var value = Object.prototype.hasOwnProperty.call(table, key) ? table[key] : key;
    if (value.indexOf('{version}') !== -1) {
      value = value.replace(/\{version\}/g, releaseData.version || '1.2.1');
    }
    return value;
  }

  /* ------------------------------------------------------------------------
     Helpers: SemVer, Official GitHub URL Validation, File Size Formatting
     ------------------------------------------------------------------------ */
  function normalizeVersion(raw) {
    var m = String(raw || '').trim().match(/^[vV]?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)(?:\+[0-9A-Za-z.-]+)?$/);
    return m ? m[1] : '';
  }

  function compareSemVer(a, b) {
    var pa = normalizeVersion(a).match(/^(\d+)\.(\d+)\.(\d+)(?:-(.+))?$/);
    var pb = normalizeVersion(b).match(/^(\d+)\.(\d+)\.(\d+)(?:-(.+))?$/);
    if (!pa || !pb) return 0;
    for (var i = 1; i <= 3; i++) {
      var diff = parseInt(pa[i], 10) - parseInt(pb[i], 10);
      if (diff !== 0) return diff;
    }
    if (!pa[4] && !pb[4]) return 0;
    if (!pa[4]) return 1;
    if (!pb[4]) return -1;
    var segA = pa[4].split('.');
    var segB = pb[4].split('.');
    var len = Math.max(segA.length, segB.length);
    for (var j = 0; j < len; j++) {
      if (j >= segA.length) return -1;
      if (j >= segB.length) return 1;
      if (segA[j] === segB[j]) continue;
      var numA = /^\d+$/.test(segA[j]) ? parseInt(segA[j], 10) : NaN;
      var numB = /^\d+$/.test(segB[j]) ? parseInt(segB[j], 10) : NaN;
      if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
      if (!isNaN(numA)) return -1;
      if (!isNaN(numB)) return 1;
      return segA[j] < segB[j] ? -1 : 1;
    }
    return 0;
  }

  function isOfficialDilanUrl(rawUrl) {
    try {
      var u = new URL(String(rawUrl || '').trim());
      if (u.protocol !== 'https:' || u.hostname.toLowerCase() !== 'github.com') return false;
      if (u.username || u.password || u.hash || (u.port && u.port !== '443')) return false;
      var segs = u.pathname.split('/').filter(Boolean);
      for (var i = 0; i < segs.length; i++) {
        var decoded = decodeURIComponent(segs[i]);
        if (decoded === '.' || decoded === '..' || /[\\/]/.test(decoded)) return false;
      }
      return segs.length >= 2 && segs[0].toLowerCase() === 'khairul2991' && segs[1].toLowerCase() === 'dilan';
    } catch (_) {
      return false;
    }
  }

  function isDirectDownloadUrl(url) {
    return isOfficialDilanUrl(url) && /\/releases\/download\/.+\.(exe|zip)$/i.test(url);
  }

  function formatMegabytes(bytes) {
    if (!bytes || typeof bytes !== 'number' || bytes <= 0) return '';
    var mb = (bytes / (1024 * 1024)).toFixed(1);
    return (currentLang === 'id' ? mb.replace('.', ',') : mb) + ' MB';
  }

  function extractHashFromBody(body, labelRegex) {
    if (typeof body !== 'string' || !body) return '';
    var re = new RegExp(labelRegex + '[^A-Fa-f0-9\\n]{0,24}([A-Fa-f0-9]{64})', 'i');
    var m = body.match(re);
    return m ? m[1].toUpperCase() : '';
  }

  function pickReleaseAsset(assets) {
    if (!Array.isArray(assets)) return null;
    var installers = [];
    var zips = [];
    for (var i = 0; i < assets.length; i++) {
      var a = assets[i];
      if (!a || typeof a.name !== 'string' || !isOfficialDilanUrl(a.browser_download_url)) continue;
      if (/^dilan-setup-.*\.exe$/i.test(a.name)) {
        installers.push(a);
      } else if (/\.zip$/i.test(a.name)) {
        zips.push(a);
      }
    }
    if (installers.length) return installers[0];
    if (!zips.length) return null;
    for (var j = 0; j < zips.length; j++) {
      if (/^dilan-windows-x64-/i.test(zips[j].name)) return zips[j];
    }
    return zips[0];
  }

  function activeSha256() {
    if (releaseData.sha256Installer && /\.exe$/i.test(releaseData.assetName || '')) {
      return { labelKey: 'download.metaHashInstallerLabel', value: releaseData.sha256Installer };
    }
    if (releaseData.sha256Exe) {
      return { labelKey: 'download.metaHashLabel', value: releaseData.sha256Exe };
    }
    if (releaseData.sha256Zip) {
      return { labelKey: 'download.metaHashZipLabel', value: releaseData.sha256Zip };
    }
    return { labelKey: 'download.metaHashInstallerLabel', value: '' };
  }

  /* ------------------------------------------------------------------------
     1. Bilingual ID | EN Switcher
     ------------------------------------------------------------------------ */
  function renderI18nNodes() {
    document.documentElement.lang = currentLang;
    document.title = t('meta.title');
    var metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', t('meta.desc'));

    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute('data-i18n');
      nodes[i].textContent = t(key);
    }

    var ariaNodes = document.querySelectorAll('[data-i18n-aria]');
    for (var j = 0; j < ariaNodes.length; j++) {
      ariaNodes[j].setAttribute('aria-label', t(ariaNodes[j].getAttribute('data-i18n-aria')));
    }

    var placeholderNodes = document.querySelectorAll('[data-i18n-placeholder]');
    for (var p = 0; p < placeholderNodes.length; p++) {
      placeholderNodes[p].setAttribute('placeholder', t(placeholderNodes[p].getAttribute('data-i18n-placeholder')));
    }

    var copyBtn = document.getElementById('copy-email-btn');
    if (copyBtn) {
      copyBtn.removeAttribute('data-copied');
      copyBtn.removeAttribute('data-failed');
    }
    var copyStatus = document.getElementById('contact-copy-status');
    if (copyStatus && copyStatus.getAttribute('data-state')) {
      copyStatus.textContent = '';
      copyStatus.removeAttribute('data-state');
    }
    var formStatus = document.getElementById('contact-form-status');
    if (formStatus && formStatus.getAttribute('data-visible')) {
      formStatus.textContent = '';
      formStatus.removeAttribute('data-visible');
    }
  }

  function applyLanguage(lang, persist) {
    currentLang = lang === 'en' ? 'en' : 'id';

    var toggle = document.querySelector('.lang-toggle');
    if (toggle) {
      toggle.setAttribute('data-lang', currentLang);
      var btns = toggle.querySelectorAll('.lang-toggle__btn');
      for (var k = 0; k < btns.length; k++) {
        var btnLang = btns[k].getAttribute('data-lang-set');
        btns[k].setAttribute('aria-pressed', btnLang === currentLang ? 'true' : 'false');
      }
    }

    updateStageCaption();
    applyReleaseStrings();

    if (persist) {
      try {
        window.localStorage.setItem(STORAGE_KEY, currentLang);
      } catch (_) {}
    }
  }

  function initLanguage() {
    var saved = DEFAULT_LANG;
    try {
      var stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored === 'id' || stored === 'en') saved = stored;
    } catch (_) {}

    var btns = document.querySelectorAll('[data-lang-set]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function (ev) {
        var next = ev.currentTarget.getAttribute('data-lang-set');
        if (next && next !== currentLang) applyLanguage(next, true);
      });
    }

    applyLanguage(saved, false);
  }

  /* ------------------------------------------------------------------------
     2. Sticky Navbar Scroll State & Mobile Drawer
     ------------------------------------------------------------------------ */
  function initNav() {
    var nav = document.getElementById('site-nav');
    var menuBtn = document.getElementById('menu-btn');
    var drawer = document.getElementById('mobile-drawer');

    function syncScroll() {
      if (!nav) return;
      nav.classList.toggle('solid', window.scrollY > 18);
    }
    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });

    if (!menuBtn || !drawer) return;

    function setDrawer(open) {
      drawer.classList.toggle('open', open);
      drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    menuBtn.addEventListener('click', function () {
      setDrawer(!drawer.classList.contains('open'));
    });

    drawer.addEventListener('click', function (ev) {
      if (ev.target && ev.target.closest('a')) setDrawer(false);
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && drawer.classList.contains('open')) {
        setDrawer(false);
        menuBtn.focus();
      }
    });
  }

  function initSectionLinks() {
    document.addEventListener('click', function (ev) {
      if (
        ev.defaultPrevented ||
        ev.button !== 0 ||
        ev.metaKey ||
        ev.ctrlKey ||
        ev.shiftKey ||
        ev.altKey
      ) {
        return;
      }
      var link = ev.target && ev.target.closest ? ev.target.closest('a[href^="#"]') : null;
      if (!link || (link.classList && link.classList.contains('skip-link'))) return;

      var href = link.getAttribute('href');
      if (!href || href === '#') return;
      var target = document.getElementById(href.slice(1));
      if (!target) return;

      ev.preventDefault();
      var top = Math.max(0, Math.round(target.getBoundingClientRect().top + window.scrollY));
      var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (typeof window.scrollTo === 'function') {
        window.scrollTo({ top: top, behavior: reduced ? 'auto' : 'smooth' });
      }
      if (window.history && typeof window.history.replaceState === 'function') {
        try {
          window.history.replaceState(null, '', href);
        } catch (_) {}
      }
    });
  }

  /* ------------------------------------------------------------------------
     3. 6-Chapter Interactive Dynamic Island Stage
     ------------------------------------------------------------------------ */
  function updateStageCaption() {
    var leadEl = document.getElementById('stage-cap-lead');
    var bodyEl = document.getElementById('stage-cap-body');
    if (leadEl) leadEl.textContent = t('stage.cap.' + activeStage + '.lead');
    if (bodyEl) bodyEl.textContent = ' ' + t('stage.cap.' + activeStage + '.body');
  }

  function setStage(state) {
    if (STAGE_STATES.indexOf(state) === -1) return;
    activeStage = state;

    var shots = document.querySelectorAll('.island-shot');
    for (var i = 0; i < shots.length; i++) {
      var match = shots[i].getAttribute('data-state') === state;
      shots[i].classList.toggle('is-active', match);
      shots[i].setAttribute('aria-hidden', match ? 'false' : 'true');
    }

    var tabs = document.querySelectorAll('.stage-tab');
    for (var j = 0; j < tabs.length; j++) {
      var selected = tabs[j].getAttribute('data-stage') === state;
      tabs[j].setAttribute('aria-selected', selected ? 'true' : 'false');
      tabs[j].setAttribute('tabindex', selected ? '0' : '-1');
    }

    updateStageCaption();
  }

  function initStage() {
    var tabs = document.querySelectorAll('.stage-tab');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].addEventListener('click', function (ev) {
        setStage(ev.currentTarget.getAttribute('data-stage'));
      });
      tabs[i].addEventListener('keydown', function (ev) {
        var idx = STAGE_STATES.indexOf(activeStage);
        if (ev.key === 'ArrowRight') {
          ev.preventDefault();
          var next = STAGE_STATES[(idx + 1) % STAGE_STATES.length];
          setStage(next);
          var btn = document.querySelector('.stage-tab[data-stage="' + next + '"]');
          if (btn) btn.focus();
        } else if (ev.key === 'ArrowLeft') {
          ev.preventDefault();
          var prev = STAGE_STATES[(idx - 1 + STAGE_STATES.length) % STAGE_STATES.length];
          setStage(prev);
          var prevBtn = document.querySelector('.stage-tab[data-stage="' + prev + '"]');
          if (prevBtn) prevBtn.focus();
        }
      });
    }
    setStage(activeStage);
  }

  /* ------------------------------------------------------------------------
     4. Inline Bento Toggle (Salat | Cuaca)
     ------------------------------------------------------------------------ */
  function initRegionalToggle() {
    var img = document.getElementById('regional-shot');
    var btns = document.querySelectorAll('[data-regional-tab]');
    if (!img || !btns.length) return;

    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function (ev) {
        var mode = ev.currentTarget.getAttribute('data-regional-tab');
        for (var j = 0; j < btns.length; j++) {
          btns[j].setAttribute(
            'aria-pressed',
            btns[j].getAttribute('data-regional-tab') === mode ? 'true' : 'false'
          );
        }
        if (mode === 'weather') {
          img.src = 'assets/screenshots/island-weather.png';
          img.alt = currentLang === 'en'
            ? 'Dilan Dynamic Island showing local weather in Jakarta Selatan'
            : 'Kartu Cuaca Dilan menampilkan kondisi suhu 29 derajat di Jakarta Selatan';
        } else {
          img.src = 'assets/screenshots/island-prayer.png';
          img.alt = currentLang === 'en'
            ? 'Dilan Dynamic Island showing 5 daily Kemenag RI prayer times'
            : 'Kartu Jadwal Salat Dilan menampilkan lima waktu salat Kemenag RI';
        }
      });
    }
  }

  /* ------------------------------------------------------------------------
     5. Release Manifest Loader + Daily Auto-Detect (24h Browser Cache)
     ------------------------------------------------------------------------ */
  function applyReleaseStrings() {
    var ver = releaseData.version || '1.2.1';
    renderI18nNodes();

    var versionEl = document.getElementById('meta-version');
    if (versionEl) versionEl.textContent = 'v' + ver;

    var hashInfo = activeSha256();
    var hashLabelEl = document.getElementById('meta-hash-label');
    if (hashLabelEl) hashLabelEl.textContent = t(hashInfo.labelKey);
    var hashEl = document.getElementById('meta-hash');
    if (hashEl) {
      hashEl.textContent = hashInfo.value || t('download.hashUnavailable');
    }
    var copyBtn = document.getElementById('copy-hash-btn');
    if (copyBtn) copyBtn.hidden = !hashInfo.value;

    var dlPrimary = document.getElementById('download-primary-btn');
    if (dlPrimary) {
      var direct = isDirectDownloadUrl(releaseData.downloadUrl);
      dlPrimary.href = isOfficialDilanUrl(releaseData.downloadUrl)
        ? releaseData.downloadUrl
        : RELEASES_LIST_URL;
      if (direct) {
        dlPrimary.setAttribute('download', releaseData.assetName || ('Dilan-Setup-' + ver + '.exe'));
        dlPrimary.removeAttribute('target');
        dlPrimary.removeAttribute('rel');
      } else {
        dlPrimary.removeAttribute('download');
        dlPrimary.setAttribute('target', '_blank');
        dlPrimary.setAttribute('rel', 'noopener noreferrer');
      }
      var label = dlPrimary.querySelector('span');
      if (label) label.textContent = t('download.ctaPrimary');
    }

    var fileMetaEl = document.getElementById('download-file-meta');
    if (fileMetaEl) {
      var parts = [];
      if (releaseData.assetName) parts.push(releaseData.assetName);
      var sizeStr = formatMegabytes(releaseData.assetSizeBytes);
      if (sizeStr) parts.push(sizeStr);
      if (isDirectDownloadUrl(releaseData.downloadUrl)) parts.push(t('download.directHint'));
      fileMetaEl.textContent = parts.join(' · ');
      fileMetaEl.hidden = parts.length === 0;
    }

    var dlReleases = document.getElementById('download-releases-btn');
    if (dlReleases) {
      dlReleases.href = isOfficialDilanUrl(releaseData.releasesListUrl)
        ? releaseData.releasesListUrl
        : RELEASES_LIST_URL;
    }
  }

  function mergeReleaseCandidate(candidate, allowEqualUpgrade) {
    if (!candidate || typeof candidate !== 'object') return false;
    var nextVer = normalizeVersion(candidate.version);
    if (!nextVer) return false;
    var cmp = compareSemVer(nextVer, releaseData.version);
    if (cmp < 0) return false;
    if (cmp === 0 && !allowEqualUpgrade) return false;

    var versionChanged = cmp > 0;
    releaseData.version = nextVer;

    if (isOfficialDilanUrl(candidate.downloadUrl)) {
      releaseData.downloadUrl = candidate.downloadUrl;
    }
    if (isOfficialDilanUrl(candidate.releasePageUrl)) {
      releaseData.releasePageUrl = candidate.releasePageUrl;
    }
    if (isOfficialDilanUrl(candidate.releasesListUrl)) {
      releaseData.releasesListUrl = candidate.releasesListUrl;
    }
    if (versionChanged) {
      releaseData.assetName =
        typeof candidate.assetName === 'string' ? candidate.assetName.trim() : '';
      releaseData.assetSizeBytes =
        typeof candidate.assetSizeBytes === 'number' && candidate.assetSizeBytes > 0
          ? candidate.assetSizeBytes
          : 0;
      releaseData.sha256Installer = candidate.sha256Installer || '';
      releaseData.sha256Exe = candidate.sha256Exe || '';
      releaseData.sha256Zip = candidate.sha256Zip || '';
    } else {
      if (typeof candidate.assetName === 'string' && candidate.assetName.trim()) {
        releaseData.assetName = candidate.assetName.trim();
      }
      if (typeof candidate.assetSizeBytes === 'number' && candidate.assetSizeBytes > 0) {
        releaseData.assetSizeBytes = candidate.assetSizeBytes;
      }
      if (candidate.sha256Installer) releaseData.sha256Installer = candidate.sha256Installer;
      if (candidate.sha256Exe) releaseData.sha256Exe = candidate.sha256Exe;
      if (candidate.sha256Zip) releaseData.sha256Zip = candidate.sha256Zip;
    }
    return true;
  }

  function readReleaseCache() {
    try {
      var raw = window.localStorage.getItem(RELEASE_CACHE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.checkedAt !== 'number' || !parsed.data) return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function writeReleaseCache(data) {
    try {
      window.localStorage.setItem(
        RELEASE_CACHE_KEY,
        JSON.stringify({ checkedAt: Date.now(), data: data })
      );
    } catch (_) {}
  }

  function syncLiveGithubRelease() {
    var cached = readReleaseCache();
    var fresh = cached && (Date.now() - cached.checkedAt) < RELEASE_CACHE_TTL_MS;
    if (fresh) {
      if (mergeReleaseCandidate(cached.data, false)) applyReleaseStrings();
      return;
    }

    fetch(GITHUB_API_LATEST, {
      headers: { Accept: 'application/vnd.github+json' }
    })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (rel) {
        if (!rel || typeof rel !== 'object') return;
        var ver = normalizeVersion(rel.tag_name);
        if (!ver) return;
        var asset = pickReleaseAsset(rel.assets);
        var pageUrl = isOfficialDilanUrl(rel.html_url) ? rel.html_url : RELEASES_LIST_URL;
        var assetHash = asset
          ? extractHashFromBody(rel.body, asset.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
          : '';
        var isExeAsset = asset && /\.exe$/i.test(asset.name);
        var candidate = {
          version: ver,
          downloadUrl: asset ? asset.browser_download_url : pageUrl,
          assetName: asset ? asset.name : '',
          assetSizeBytes: asset && typeof asset.size === 'number' ? asset.size : 0,
          releasePageUrl: pageUrl,
          releasesListUrl: RELEASES_LIST_URL,
          sha256Installer: isExeAsset ? assetHash : '',
          sha256Exe: extractHashFromBody(rel.body, 'dilan\\.exe'),
          sha256Zip: !isExeAsset ? assetHash : ''
        };
        writeReleaseCache(candidate);
        if (mergeReleaseCandidate(candidate, !isDirectDownloadUrl(releaseData.downloadUrl))) {
          applyReleaseStrings();
        }
      })
      .catch(function () {
        /* Stay silently on update/latest.json data when offline or rate-limited */
      });
  }

  function initReleaseManifest() {
    applyReleaseStrings();
    if (window.location.protocol === 'file:') return;

    fetch('update/latest.json', { cache: 'no-cache' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        if (!data || typeof data !== 'object') return;
        mergeReleaseCandidate(
          {
            version: data.version,
            downloadUrl: data.downloadUrl,
            assetName: data.assetName,
            assetSizeBytes: data.assetSizeBytes,
            releasePageUrl: data.releasePageUrl,
            releasesListUrl: data.releasesListUrl || RELEASES_LIST_URL,
            sha256Installer: data.sha256 && typeof data.sha256.installer === 'string' ? data.sha256.installer : '',
            sha256Exe: data.sha256 && typeof data.sha256['dilan.exe'] === 'string' ? data.sha256['dilan.exe'] : '',
            sha256Zip: data.sha256 && typeof data.sha256.zip === 'string' ? data.sha256.zip : ''
          },
          true
        );
        applyReleaseStrings();
      })
      .catch(function () {
        /* Keep safe inline v1.2.1 fallback */
      })
      .finally(function () {
        syncLiveGithubRelease();
      });
  }

  function initCopyHash() {
    var btn = document.getElementById('copy-hash-btn');
    if (!btn) return;
    var timer = null;

    btn.addEventListener('click', function () {
      var text = activeSha256().value;
      if (!text) return;
      var done = function () {
        btn.textContent = t('download.copied');
        clearTimeout(timer);
        timer = setTimeout(function () {
          btn.textContent = t('download.copy');
        }, 1800);
      };

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(done);
      } else {
        done();
      }
    });
  }

  /* ------------------------------------------------------------------------
     6. Contact Form (mailto composer) & Accessible Copy Email
     ------------------------------------------------------------------------ */
  function legacyCopy(text) {
    var previousFocus = document.activeElement;
    var field = document.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
    document.body.appendChild(field);
    field.select();
    try {
      return document.execCommand('copy');
    } catch (_) {
      return false;
    } finally {
      if (field.parentNode) field.parentNode.removeChild(field);
      if (previousFocus && typeof previousFocus.focus === 'function') {
        try {
          previousFocus.focus({ preventScroll: true });
        } catch (_) {
          previousFocus.focus();
        }
      }
    }
  }

  function initCopyEmail() {
    var statusEl = document.getElementById('contact-copy-status');
    if (!statusEl) return;

    var timer = null;
    var lastMessage = '';

    function reportCopy(button, ok) {
      clearTimeout(timer);
      button.removeAttribute('data-copied');
      button.removeAttribute('data-failed');
      statusEl.textContent = '';
      statusEl.removeAttribute('data-state');

      var msg = t(ok ? 'contact.copied' : 'contact.copyFailed');
      if (msg === lastMessage) msg += '\u00A0';
      lastMessage = msg;

      button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
      statusEl.setAttribute('data-state', ok ? 'ok' : 'error');

      requestAnimationFrame(function () {
        statusEl.textContent = msg;
      });

      timer = setTimeout(function () {
        button.removeAttribute('data-copied');
        button.removeAttribute('data-failed');
        statusEl.textContent = '';
        statusEl.removeAttribute('data-state');
      }, 2200);
    }

    function copyFromTarget(button, target) {
      var text = target ? String(target.innerText || target.textContent || '').trim() : '';
      if (!text) return;

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard
          .writeText(text)
          .then(function () {
            reportCopy(button, true);
          })
          .catch(function () {
            reportCopy(button, legacyCopy(text));
          });
      } else {
        reportCopy(button, legacyCopy(text));
      }
    }

    if ('CommandEvent' in window) {
      document.addEventListener(
        'command',
        function (ev) {
          if (ev.command === '--copy' && ev.source && ev.source.id === 'copy-email-btn') {
            copyFromTarget(ev.source, ev.target);
          }
        },
        true
      );
    } else {
      document.addEventListener('click', function (ev) {
        if (ev.defaultPrevented) return;
        var button = ev.target && ev.target.closest ? ev.target.closest('button[command="--copy"]') : null;
        if (!button || button.id !== 'copy-email-btn') return;
        var target = document.getElementById(button.getAttribute('commandfor'));
        if (target) copyFromTarget(button, target);
      });
    }
  }

  function initContactForm() {
    var form = document.getElementById('contact-form');
    if (!form) return;
    var subjectEl = document.getElementById('contact-subject');
    var bodyEl = document.getElementById('contact-body');
    var statusEl = document.getElementById('contact-form-status');
    if (!subjectEl || !bodyEl) return;

    // Enable bilingual inline validation while keeping native attributes as no-JS fallback.
    form.noValidate = true;

    var fields = [subjectEl, bodyEl];
    var touched = typeof WeakMap === 'function' ? new WeakMap() : null;
    var statusTimer = null;
    var lastFormStatus = '';

    function getState(el) {
      if (!touched) return { dirty: true, blurred: true };
      var st = touched.get(el);
      if (!st) {
        st = { dirty: false, blurred: false };
        touched.set(el, st);
      }
      return st;
    }

    function linkError(el, show) {
      var errorId = el.getAttribute('data-error');
      if (!errorId) return;
      var errorEl = document.getElementById(errorId);
      if (errorEl) errorEl.hidden = !show;

      var ids = (el.getAttribute('aria-describedby') || '')
        .split(/\s+/)
        .filter(function (id) {
          return id && id !== errorId;
        });
      if (show) ids.push(errorId);
      if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
      else el.removeAttribute('aria-describedby');
    }

    function validateField(el) {
      var trimmed = String(el.value || '').trim();
      var valid = trimmed.length > 0 && el.checkValidity();
      el.classList.toggle('is-invalid', !valid);
      el.setAttribute('aria-invalid', valid ? 'false' : 'true');
      linkError(el, !valid);
      return valid;
    }

    for (var i = 0; i < fields.length; i++) {
      (function (el) {
        el.addEventListener('input', function () {
          var st = getState(el);
          st.dirty = true;
          if (st.blurred || el.classList.contains('is-invalid')) {
            validateField(el);
          }
        });

        el.addEventListener('blur', function () {
          var st = getState(el);
          st.blurred = true;
          if (st.dirty) validateField(el);
        });
      })(fields[i]);
    }

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();

      var firstInvalid = null;
      for (var k = 0; k < fields.length; k++) {
        var st = getState(fields[k]);
        st.dirty = true;
        st.blurred = true;
        if (!validateField(fields[k]) && !firstInvalid) {
          firstInvalid = fields[k];
        }
      }

      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      var subject = subjectEl.value.trim();
      var body = bodyEl.value.trim().replace(/\r?\n/g, '\r\n');
      var mailtoUrl =
        'mailto:' +
        CONTACT_EMAIL +
        '?subject=' +
        encodeURIComponent(subject) +
        '&body=' +
        encodeURIComponent(body);

      form.setAttribute('data-last-mailto', mailtoUrl);

      if (statusEl) {
        clearTimeout(statusTimer);
        var openMsg = t('contact.openingMail');
        if (openMsg === lastFormStatus) openMsg += '\u00A0';
        lastFormStatus = openMsg;
        statusEl.textContent = '';
        statusEl.setAttribute('data-visible', 'true');
        requestAnimationFrame(function () {
          statusEl.textContent = openMsg;
        });
        statusTimer = setTimeout(function () {
          statusEl.textContent = '';
          statusEl.removeAttribute('data-visible');
        }, 5000);
      }

      window.location.href = mailtoUrl;
    });
  }

  /* ------------------------------------------------------------------------
     7. Scroll Reveal & Subtle Cursor Eye-Tracking on Download Mascot
     ------------------------------------------------------------------------ */
  function initReveal() {
    var items = document.querySelectorAll('.reveal');
    if (!items.length) return;
    if (
      !('IntersectionObserver' in window) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      for (var i = 0; i < items.length; i++) items[i].classList.add('is-visible');
      return;
    }

    var io = new IntersectionObserver(
      function (entries) {
        for (var j = 0; j < entries.length; j++) {
          if (entries[j].isIntersecting) {
            entries[j].target.classList.add('is-visible');
            io.unobserve(entries[j].target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -32px 0px' }
    );

    for (var k = 0; k < items.length; k++) io.observe(items[k]);
  }

  function initMascotGaze() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var mark = document.getElementById('download-mascot');
    var eyes = mark && mark.querySelector('.dilan-mark__eyes');
    if (!mark || !eyes) return;

    var section = document.getElementById('download');
    if (!section) return;

    section.addEventListener('pointermove', function (ev) {
      var rect = mark.getBoundingClientRect();
      var cx = rect.left + rect.width / 2;
      var cy = rect.top + rect.height / 2;
      var dx = Math.max(-1, Math.min(1, (ev.clientX - cx) / 260));
      var dy = Math.max(-1, Math.min(1, (ev.clientY - cy) / 260));
      eyes.style.transform = 'translate3d(' + (dx * 4.5).toFixed(2) + 'px,' + (dy * 3.5).toFixed(2) + 'px,0)';
    });

    section.addEventListener('pointerleave', function () {
      eyes.style.transform = 'translate3d(0,0,0)';
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initLanguage();
    initNav();
    initSectionLinks();
    initStage();
    initRegionalToggle();
    initReleaseManifest();
    initCopyHash();
    initCopyEmail();
    initContactForm();
    initReveal();
    initMascotGaze();
  });
})();
