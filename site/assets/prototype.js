/*!
 * prototype.html — both prototypes, live, in one view.
 * Needs assets/site.js (window.Site) and assets/config.js (window.UX_CONFIG); no other dependencies.
 *
 * What it does
 *   · mounts each prototype in an iframe whose own viewport is 393 × 852, and draws it smaller with
 *     a CSS transform so it fits the window height (the scale goes into --s on #stage);
 *   · on narrow screens shows one prototype at a time behind a 舊版 / 新版 switch;
 *   · 重新開始: removes the iframe (so the prototype can no longer write anything), removes that
 *     prototype's localStorage key (UX_CONFIG.prototypes.*.storageKey) and mounts a fresh iframe;
 *   · fills labels, addresses and the task list from UX_CONFIG.
 * The layout thresholds below are the same media queries as in prototype.css.
 */
(function () {
  'use strict';
  var S = window.Site, CFG = window.UX_CONFIG;
  if (!S || !CFG || !CFG.prototypes) return;

  var VERSIONS = ['old', 'new'];
  var SCREEN_W = 393, SCREEN_H = 852;       // the viewport each prototype is designed for
  var RAIL_MIN = 200;                       // narrowest text rail (grid minmax in prototype.css)
  var MIN_SCALE = 0.36, MAX_SCALE = 1.15;
  var mqPair = window.matchMedia('(min-width: 760px) and (min-height: 560px)');
  var mqRails = window.matchMedia('(min-width: 1120px) and (min-height: 560px)');
  // A phone draws no scrollbars and does not hand a finished scroll on to another page. Both
  // prototypes are on this origin, so the page can ask the same of them while they are embedded
  // here. Their own files are not touched.
  var EMBED_ID = 'ux-embed-style';
  var EMBED_CSS = 'html,body{overscroll-behavior:contain}*{scrollbar-width:none}::-webkit-scrollbar{display:none}';

  var stage, inner, devices;
  var frames = { old: null, 'new': null };
  var active = 'old';
  var taskIndex = 0;
  var taskStore = S.store('prototype.task');

  function proto(v) { return CFG.prototypes[v]; }
  function absolute(url) {
    try { return new URL(url, document.baseURI).href; } catch (e) { return url; }
  }
  function px(value) { var n = parseFloat(value); return isFinite(n) ? n : 0; }
  function part(name, v) { return S.$('[data-' + name + '="' + v + '"]', stage); }

  /* ── frames ──────────────────────────────────────────────────────────── */

  function embed(frame) {
    try {
      var doc = frame.contentDocument;
      if (!doc || !doc.documentElement || doc.getElementById(EMBED_ID)) return;
      var style = doc.createElement('style');
      style.id = EMBED_ID;
      style.textContent = EMBED_CSS;
      (doc.head || doc.documentElement).appendChild(style);
    } catch (e) { /* not reachable: leave the prototype exactly as it is */ }
  }

  // The old version is a set of pages, so its document changes on every tap. Checking once per
  // frame catches each new document before its first paint, so no scrollbar ever flashes.
  function watch(frame) {
    var last = null;
    (function tick() {
      if (!frame.isConnected) return;
      var doc = null;
      try { doc = frame.contentDocument; } catch (e) { doc = null; }
      if (doc && doc !== last && doc.documentElement && doc.URL !== 'about:blank') { last = doc; embed(frame); }
      window.requestAnimationFrame(tick);
    })();
  }

  function mount(v, quiet) {
    var cfg = proto(v);
    var screen = part('screen', v);
    var veil = S.$('.pdev-veil', screen);
    if (window.location.protocol === 'file:' && v === 'new') {
      // The new version is a single-page web app: it cannot start from a file on disk.
      veil.className = 'pdev-veil is-notice';
      veil.setAttribute('data-zh', '新版原型需要透過網站（http 或 https）開啟，無法直接從檔案執行。');
      veil.setAttribute('data-en', 'The new prototype has to be opened from a website (http or https). It cannot run from a file.');
      S.apply(veil);
      veil.hidden = false;
      return;
    }
    var frame = document.createElement('iframe');
    frame.className = 'pdev-frame';
    frame.setAttribute('data-zh-title', cfg.label.zh);
    frame.setAttribute('data-en-title', cfg.label.en);
    frame.setAttribute('title', S.t(cfg.label.zh, cfg.label.en));
    frame.addEventListener('load', function () {
      embed(frame);
      if (frames[v] === frame) veil.hidden = true;
    });
    veil.hidden = false;
    frame.src = (quiet && cfg.quietUrl) || cfg.url;
    screen.insertBefore(frame, veil);
    frames[v] = frame;
    watch(frame);
  }

  function say(v, zh, en) {
    var node = part('status', v);
    if (!node) return;
    node.setAttribute('data-zh', zh);
    node.setAttribute('data-en', en);
    S.apply(node);
    window.clearTimeout(node._timer);
    node._timer = window.setTimeout(function () {
      node.setAttribute('data-zh', '');
      node.setAttribute('data-en', '');
      S.apply(node);
    }, 4000);
  }

  function restart(v) {
    var cfg = proto(v);
    var old = frames[v];
    // Order matters: the running prototype goes first, so it cannot save its state back.
    if (old && old.parentNode) old.parentNode.removeChild(old);
    frames[v] = null;
    var cleared = true;
    try { window.localStorage.removeItem(cfg.storageKey); } catch (e) { cleared = false; }
    mount(v, true);
    if (cleared) say(v, '已清除，從頭開始。', 'Cleared. Starting over.');
    else say(v, '這個瀏覽器不允許清除儲存的狀態；已重新載入。', 'This browser would not let the saved state be cleared; reloaded only.');
  }

  /* ── layout ──────────────────────────────────────────────────────────── */

  function fit() {
    // Where the stage starts on the page: the header is one row on a desktop and two on a phone.
    var top = Math.max(0, Math.round(stage.getBoundingClientRect().top + window.scrollY));
    stage.style.setProperty('--stage-top', top + 'px');
    if (!mqPair.matches) { stage.style.removeProperty('--s'); return; }

    var cs = window.getComputedStyle(inner);
    var bezel = px(window.getComputedStyle(stage).getPropertyValue('--bezel')) || 10;
    var width = inner.clientWidth - px(cs.paddingLeft) - px(cs.paddingRight);
    var gap = px(window.getComputedStyle(devices).columnGap);
    var roomW, roomH;
    if (mqRails.matches) {
      // One window tall: the phones take the full height, the rails keep at least RAIL_MIN each.
      roomH = inner.clientHeight - px(cs.paddingTop) - px(cs.paddingBottom);
      roomW = (width - 2 * RAIL_MIN - 2 * px(cs.columnGap) - gap) / 2;
    } else {
      // Title above, captions below: the phones end a little above the bottom of the window.
      roomH = window.innerHeight - (devices.getBoundingClientRect().top + window.scrollY) - 24;
      roomW = (width - gap) / 2;
    }
    var s = Math.min(roomH / (SCREEN_H + 2 * bezel), roomW / (SCREEN_W + 2 * bezel));
    s = Math.max(MIN_SCALE, Math.min(MAX_SCALE, s));
    stage.style.setProperty('--s', s.toFixed(4));
  }

  function applyMode() {
    var pair = mqPair.matches;
    stage.setAttribute('data-mode', pair ? (mqRails.matches ? 'rails' : 'pair') : 'single');
    VERSIONS.forEach(function (v) {
      var on = pair || v === active;
      S.$('.pdev[data-version="' + v + '"]', stage).classList.toggle('is-inactive', !on);
      S.$('.pcap[data-version="' + v + '"]', stage).classList.toggle('is-inactive', !on);
      if (on && !frames[v]) mount(v, false);   // on a phone the second prototype loads when first shown
    });
    S.$$('[data-show]', stage).forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-show') === active ? 'true' : 'false');
    });
    var open = S.$('[data-open="active"]', stage);
    if (open) open.setAttribute('href', proto(active).url);
    fit();
  }

  /* ── copy ────────────────────────────────────────────────────────────── */

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    var box = S.el('textarea', { readonly: true, 'aria-hidden': 'true', style: { position: 'fixed', left: '-9999px', top: '0' } });
    box.value = text;
    document.body.appendChild(box);
    box.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(box);
    return ok;
  }

  /* ── content from UX_CONFIG ──────────────────────────────────────────── */

  function fillCaptions() {
    var local = window.location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);
    VERSIONS.forEach(function (v) {
      var cfg = proto(v);
      var label = part('label', v);
      label.setAttribute('data-zh', cfg.label.zh);
      label.setAttribute('data-en', cfg.label.en);
      part('url', v).textContent = absolute(cfg.url);
      part('open', v).setAttribute('href', cfg.url);
    });
    S.$$('[data-local]', stage).forEach(function (n) { n.hidden = !local; });
    S.apply(stage);
  }

  function showTask(i) {
    var tasks = CFG.tasks || [];
    if (!tasks.length) return;
    taskIndex = Math.max(0, Math.min(tasks.length - 1, i));
    var task = tasks[taskIndex];
    var title = S.$('#ptask-title'), scenario = S.$('#ptask-scenario');
    title.setAttribute('data-zh', task.title.zh);
    title.setAttribute('data-en', task.title.en);
    scenario.setAttribute('data-zh', task.scenario.zh);
    scenario.setAttribute('data-en', task.scenario.en);
    S.apply(title.parentNode);
    S.$$('#ptask-pager button').forEach(function (b, n) { b.setAttribute('aria-pressed', n === taskIndex ? 'true' : 'false'); });
    taskStore.set(taskIndex);
  }

  function fillTasks() {
    var tasks = CFG.tasks || [];
    var pager = S.$('#ptask-pager'), list = S.$('#task-list');
    tasks.forEach(function (task, i) {
      var n = (i + 1 < 10 ? '0' : '') + (i + 1);
      pager.appendChild(S.el('button', {
        type: 'button', 'aria-pressed': 'false', text: n,
        'data-zh-aria-label': '任務 ' + (i + 1) + '：' + task.title.zh,
        'data-en-aria-label': 'Task ' + (i + 1) + ': ' + task.title.en,
        'aria-label': S.t('任務 ' + (i + 1) + '：' + task.title.zh, 'Task ' + (i + 1) + ': ' + task.title.en),
        onClick: function () { showTask(i); }
      }));
      list.appendChild(S.el('li', null,
        S.el('h3', { class: 'h4', zh: task.title.zh, en: task.title.en }),
        S.el('p', { class: 'muted', zh: task.scenario.zh, en: task.scenario.en })));
    });
    var saved = Number(taskStore.get(0));
    showTask(isFinite(saved) ? saved : 0);
  }

  function fillPersona() {
    var p = CFG.testPersona, box = S.$('#persona'), list = S.$('#persona-list');
    if (!p || !box || !list) return;
    var fields = [
      ['name', '取貨人／收件人', 'Recipient'],
      ['phone', '手機', 'Mobile'],
      ['address', '地址', 'Address'],
      ['invoiceCarrier', '發票手機條碼', 'E-invoice mobile barcode']
    ];
    var shown = 0;
    fields.forEach(function (f) {
      if (!p[f[0]]) return;
      list.appendChild(S.el('div', null, S.el('dt', { zh: f[1], en: f[2] }), S.el('dd', { text: String(p[f[0]]) })));
      shown += 1;
    });
    box.hidden = shown === 0;
  }

  /* ── start ───────────────────────────────────────────────────────────── */

  S.ready(function () {
    stage = S.$('#stage');
    if (!stage) return;
    inner = S.$('.pstage-inner', stage);
    devices = S.$('.pstage-devices', stage);

    fillCaptions();
    fillTasks();
    fillPersona();
    applyMode();

    stage.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-show],[data-restart],[data-copy]') : null;
      if (!t) return;
      if (t.hasAttribute('data-show')) {
        active = t.getAttribute('data-show') === 'new' ? 'new' : 'old';
        applyMode();
      } else if (t.hasAttribute('data-restart')) {
        var which = t.getAttribute('data-restart');
        restart(which === 'active' ? active : which);
      } else {
        var v = t.getAttribute('data-copy');
        copyText(absolute(proto(v).url)).then(function (ok) {
          if (ok) say(v, '網址已複製。', 'Address copied.');
          else say(v, '無法自動複製，請選取上面的網址後手動複製。', 'Could not copy automatically. Select the address above and copy it by hand.');
        });
      }
    });

    var relayout = function () { applyMode(); };
    if (mqPair.addEventListener) { mqPair.addEventListener('change', relayout); mqRails.addEventListener('change', relayout); }
    else if (mqPair.addListener) { mqPair.addListener(relayout); mqRails.addListener(relayout); }
    window.addEventListener('resize', fit);
    if (typeof ResizeObserver === 'function') new ResizeObserver(fit).observe(inner);
    S.onLang(function () { window.requestAnimationFrame(fit); });   // the header and title change height with the language
    window.addEventListener('load', fit);

    // On a phone the page links can run wider than the screen: bring the current one into view
    // (sideways only, so a link to #about or #tasks still lands where it should).
    var nav = S.$('.site-nav'), current = S.$('.site-nav a[aria-current="page"]');
    if (nav && current && nav.scrollWidth > nav.clientWidth) {
      var offset = current.getBoundingClientRect().left - nav.getBoundingClientRect().left + nav.scrollLeft;
      nav.scrollLeft = Math.max(0, offset - (nav.clientWidth - current.offsetWidth) / 2);
    }
  });
})();
