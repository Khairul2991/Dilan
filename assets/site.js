/* Dilan Landing Page Interactions */
(function () {
  'use strict';

  var DEFAULT_LANG = 'id';
  var STORAGE_KEY = 'dilan_web_lang';
  var STAGE_STATES = ['rest', 'lyrics', 'music', 'agents', 'prayer', 'focus'];
  var activeStage = 'lyrics';
  var currentLang = DEFAULT_LANG;
  var releaseData = {
    version: '1.1.0',
    downloadUrl: 'https://github.com/Khairul2991/dilan-web/releases/latest',
    releasePageUrl: 'https://github.com/Khairul2991/dilan-web/releases',
    sha256: '5746F6741D984FDE0E62915EA4D29FEFDF29AA55FFEDC99F655150E7F6927CE0'
  };

  function dict(lang) {
    return (window.DILAN_I18N && window.DILAN_I18N[lang]) || window.DILAN_I18N.id;
  }

  function t(key) {
    var table = dict(currentLang);
    return Object.prototype.hasOwnProperty.call(table, key) ? table[key] : key;
  }

  /* ------------------------------------------------------------------------
     1. Bilingual ID | EN Switcher
     ------------------------------------------------------------------------ */
  function applyLanguage(lang, persist) {
    currentLang = lang === 'en' ? 'en' : 'id';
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
     5. Release Manifest Loader (update/latest.json) + SHA-256 Copy
     ------------------------------------------------------------------------ */
  function applyReleaseStrings() {
    var ver = releaseData.version || '1.1.0';
    var versionEl = document.getElementById('meta-version');
    if (versionEl) versionEl.textContent = 'v' + ver;

    var hashEl = document.getElementById('meta-hash');
    if (hashEl) hashEl.textContent = releaseData.sha256;

    var dlPrimary = document.getElementById('download-primary-btn');
    if (dlPrimary) {
      dlPrimary.href = releaseData.downloadUrl;
      var label = dlPrimary.querySelector('span');
      if (label) {
        label.textContent = currentLang === 'en'
          ? 'Download Dilan v' + ver
          : 'Unduh Dilan v' + ver;
      }
    }

    var dlReleases = document.getElementById('download-releases-btn');
    if (dlReleases) dlReleases.href = releaseData.releasePageUrl;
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
        if (typeof data.version === 'string' && data.version.trim()) {
          releaseData.version = data.version.trim();
        }
        if (typeof data.downloadUrl === 'string' && data.downloadUrl.indexOf('https://') === 0) {
          releaseData.downloadUrl = data.downloadUrl;
        }
        if (typeof data.releasePageUrl === 'string' && data.releasePageUrl.indexOf('https://') === 0) {
          releaseData.releasePageUrl = data.releasePageUrl;
        }
        if (data.sha256 && typeof data.sha256['dilan.exe'] === 'string') {
          releaseData.sha256 = data.sha256['dilan.exe'];
        }
        applyReleaseStrings();
      })
      .catch(function () {
        /* Keep safe inline v1.1.0 fallback */
      });
  }

  function initCopyHash() {
    var btn = document.getElementById('copy-hash-btn');
    if (!btn) return;
    var timer = null;

    btn.addEventListener('click', function () {
      var text = releaseData.sha256;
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
     6. Scroll Reveal & Subtle Cursor Eye-Tracking on Download Mascot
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
    initStage();
    initRegionalToggle();
    initReleaseManifest();
    initCopyHash();
    initReveal();
    initMascotGaze();
  });
})();
