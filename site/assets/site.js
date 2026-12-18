/*!
 * Report site shell — language toggle, nav highlighting, small DOM helpers.
 * No dependencies. Load it in <head> WITHOUT defer so the language is set
 * before first paint:  <script src="assets/site.js"></script>
 *
 * I18N — two ways to mark bilingual content (繁體中文 is the default):
 *   1. Short text:  <h2 data-zh="研究與分析" data-en="Research & analysis">研究與分析</h2>
 *      site.js sets textContent from the attribute of the active language.
 *      If data-zh is omitted, the element's initial text is taken as the zh text.
 *      Attributes work the same way with a suffix:
 *        data-zh-placeholder / data-en-placeholder, -title, -aria-label, -alt, -value
 *   2. Rich content (markup inside): paired elements, CSS shows one of them:
 *        <p class="l-zh">中文<strong>內容</strong></p>
 *        <p class="l-en">English <strong>content</strong></p>
 *   The choice is stored in localStorage under "watsons.report.lang";
 *   ?lang=en or ?lang=zh in the URL overrides it for that visit.
 *
 * API (window.Site)
 *   Site.lang()                -> 'zh' | 'en'
 *   Site.setLang('zh'|'en')    switch, persist, re-apply, fire listeners
 *   Site.onLang(fn)            fn(lang) on every change; returns an unsubscribe function
 *   Site.t(zh, en)             -> the string for the active language
 *   Site.apply(root?)          re-apply i18n inside root (call after inserting nodes)
 *   Site.$(sel, root?)         -> first match or null
 *   Site.$$(sel, root?)        -> array of matches
 *   Site.el(tag, attrs?, ...children) -> element
 *        attrs: class, text, html, zh + en (bilingual text), dataset:{}, style:{},
 *               on<Event>: handler, any other key -> setAttribute (false/null skipped)
 *        children: nodes, strings, arrays, null (ignored)
 *   Site.svg(tag, attrs?, ...children) -> SVG element (same attrs rules; for charts)
 *   Site.bi(zh, en, tag='span') -> element carrying data-zh / data-en
 *   Site.clear(node)           remove all children, returns node
 *   Site.ready(fn)             run fn when the DOM is ready
 *   Site.store(key)            -> { get(fallback), set(value), remove() } JSON in localStorage,
 *                              key is namespaced "watsons.report.<key>"; never throws
 *   Site.download(filename, text, mime='text/csv;charset=utf-8')  save a text file
 *   Site.readFile(file)        -> Promise<string> text of a File; UTF-8, or Big5 when the bytes
 *                              are not valid UTF-8 (Excel in Taiwan saves plain CSV as Big5)
 *   Site.decodeText(arrayBuffer) -> string, the same UTF-8 / Big5 rule
 *   Site.fetchText(url)        -> Promise<string|null>; null when unavailable
 *                              (fetch of local files is blocked on file://)
 *   Site.observeWidth(el, fn)  fn(widthPx) now and on every width change; returns a stop function.
 *                              Draw SVG charts at the real pixel width so 11px labels stay 11px
 *                              (a fixed viewBox shrinks its text on phones).
 * Markup hooks handled automatically
 *   [data-set-lang="zh|en"]    language buttons (aria-pressed is maintained)
 *   .site-nav a                current page gets aria-current="page"
 *   [data-print]               click -> window.print()
 *   [data-year]                filled with the current year
 */
(function () {
  'use strict';
  var KEY = 'watsons.report.lang';
  var NS = 'watsons.report.';
  var root = document.documentElement;
  var listeners = [];
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt', 'value'];
  var SVG_NS = 'http://www.w3.org/2000/svg';

  function safeGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function safeSet(k, v) { try { window.localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function safeDel(k) { try { window.localStorage.removeItem(k); } catch (e) { /* ignore */ } }

  function initialLang() {
    var m = /[?&]lang=(zh|en)\b/.exec(window.location.search || '');
    if (m) return m[1];
    return safeGet(KEY) === 'en' ? 'en' : 'zh';
  }
  var current = initialLang();
  function mark() {
    root.setAttribute('data-lang', current);
    root.setAttribute('lang', current === 'en' ? 'en' : 'zh-Hant-TW');
  }
  mark();
  root.classList.add('js');
  // English visitors: keep the page hidden until the data-en text is in place (see site.css)
  if (current === 'en') root.classList.add('i18n-pending');

  function camel(s) { return s.replace(/-([a-z])/g, function (_, c) { return c.toUpperCase(); }); }

  function apply(scope) {
    scope = scope || document;
    var nodes = scope.querySelectorAll('[data-zh],[data-en]'), i, n, v;
    var list = Array.prototype.slice.call(nodes);
    if (scope.nodeType === 1 && (scope.hasAttribute('data-zh') || scope.hasAttribute('data-en'))) list.push(scope);
    for (i = 0; i < list.length; i++) {
      n = list[i];
      if (!n.hasAttribute('data-zh')) n.setAttribute('data-zh', n.textContent);
      v = n.getAttribute('data-' + current);
      if (v === null) v = n.getAttribute('data-zh');
      if (n.textContent !== v) n.textContent = v;
    }
    ATTRS.forEach(function (a) {
      var sel = '[data-zh-' + a + '],[data-en-' + a + ']';
      var els = Array.prototype.slice.call(scope.querySelectorAll(sel));
      els.forEach(function (el) {
        var zhKey = camel('zh-' + a), curKey = camel(current + '-' + a);
        if (el.dataset[zhKey] === undefined && el.hasAttribute(a)) el.dataset[zhKey] = el.getAttribute(a);
        var val = el.dataset[curKey];
        if (val === undefined) val = el.dataset[zhKey];
        if (val !== undefined) el.setAttribute(a, val);
      });
    });
    Array.prototype.forEach.call(scope.querySelectorAll('[data-set-lang]'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-set-lang') === current ? 'true' : 'false');
    });
  }

  function setLang(l) {
    l = l === 'en' ? 'en' : 'zh';
    current = l;
    safeSet(KEY, l);
    mark();
    apply(document);
    listeners.slice().forEach(function (fn) { try { fn(l); } catch (e) { if (window.console) console.error(e); } });
  }
  function onLang(fn) {
    listeners.push(fn);
    return function () { var i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); };
  }
  function t(zh, en) { return current === 'en' && en !== undefined && en !== null ? en : zh; }

  function $(sel, scope) { return (scope || document).querySelector(sel); }
  function $$(sel, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(sel)); }

  function append(node, kids) {
    kids.forEach(function (k) {
      if (k === null || k === undefined || k === false) return;
      if (Array.isArray(k)) append(node, k);
      else node.appendChild(typeof k === 'object' && k.nodeType ? k : document.createTextNode(String(k)));
    });
  }
  function build(node, attrs, kids) {
    var k, v, d;
    if (attrs && (attrs.nodeType || typeof attrs !== 'object' || Array.isArray(attrs))) { kids = [attrs].concat(kids); attrs = null; }
    for (k in (attrs || {})) {
      v = attrs[k];
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') node.setAttribute('class', v);
      else if (k === 'text') node.textContent = v;
      else if (k === 'html') node.innerHTML = v;
      else if (k === 'zh') { node.setAttribute('data-zh', v); if (current === 'zh' || attrs.en === undefined) node.textContent = v; }
      else if (k === 'en') { node.setAttribute('data-en', v); if (current === 'en') node.textContent = v; }
      else if (k === 'dataset') { for (d in v) node.dataset[d] = v[d]; }
      else if (k === 'style' && typeof v === 'object') { for (d in v) node.style[d] = v[d]; }
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
      else node.setAttribute(k, v === true ? '' : v);
    }
    append(node, kids);
    return node;
  }
  function el(tag, attrs) { return build(document.createElement(tag), attrs, Array.prototype.slice.call(arguments, 2)); }
  function svg(tag, attrs) { return build(document.createElementNS(SVG_NS, tag), attrs, Array.prototype.slice.call(arguments, 2)); }
  function bi(zh, en, tag) { return el(tag || 'span', { zh: zh, en: en }); }
  function clear(node) { while (node && node.firstChild) node.removeChild(node.firstChild); return node; }

  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }

  function store(key) {
    var k = NS + key;
    return {
      get: function (fallback) {
        var raw = safeGet(k);
        if (raw === null) return fallback === undefined ? null : fallback;
        try { return JSON.parse(raw); } catch (e) { return fallback === undefined ? null : fallback; }
      },
      set: function (value) { return safeSet(k, JSON.stringify(value)); },
      remove: function () { safeDel(k); }
    };
  }

  function download(filename, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = el('a', { href: url, download: filename, style: { display: 'none' } });
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 0);
  }
  // Excel in Taiwan saves plain "CSV" as Big5, not UTF-8. Decode strictly as UTF-8 first and
  // fall back to Big5 when the bytes are not valid UTF-8, so Chinese notes survive either way.
  function decodeText(buffer) {
    var bytes = new Uint8Array(buffer);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch (e) { /* not UTF-8 */ }
    try { return new TextDecoder('big5').decode(bytes); } catch (e2) { /* decoder missing */ }
    return new TextDecoder('utf-8').decode(bytes);
  }
  function readFile(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () {
        try { resolve(typeof TextDecoder === 'function' ? decodeText(r.result) : String(r.result)); } catch (e) { reject(e); }
      };
      r.onerror = function () { reject(r.error); };
      if (typeof TextDecoder === 'function') r.readAsArrayBuffer(file); else r.readAsText(file, 'utf-8');
    });
  }

  /** Call fn(width) now and whenever the element's width changes (redraw charts at real pixel size). */
  function observeWidth(node, fn) {
    var last = -1, timer = null;
    function measure() {
      var w = Math.round(node.getBoundingClientRect().width);
      if (w !== last && w > 0) { last = w; fn(w); }
    }
    function schedule() { if (timer) clearTimeout(timer); timer = setTimeout(measure, 60); }
    measure();
    if (typeof ResizeObserver === 'function') {
      var ro = new ResizeObserver(schedule);
      ro.observe(node);
      return function () { ro.disconnect(); };
    }
    window.addEventListener('resize', schedule);
    return function () { window.removeEventListener('resize', schedule); };
  }
  function fetchText(url) {
    if (window.location.protocol === 'file:' || typeof window.fetch !== 'function') return Promise.resolve(null);
    return window.fetch(url, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.text() : null; })
      .catch(function () { return null; });
  }

  function highlightNav() {
    var here = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
    if (here.indexOf('.') < 0) here = 'index.html';
    $$('.site-nav a').forEach(function (a) {
      var target = ((a.getAttribute('href') || '').split('#')[0].split('?')[0].split('/').pop() || 'index.html').toLowerCase();
      if (target === here) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  document.addEventListener('click', function (e) {
    var target = e.target && e.target.closest ? e.target.closest('[data-set-lang],[data-print]') : null;
    if (!target) return;
    if (target.hasAttribute('data-set-lang')) setLang(target.getAttribute('data-set-lang'));
    else { e.preventDefault(); window.print(); }
  });

  ready(function () {
    try { apply(document); } finally { root.classList.remove('i18n-pending'); }
    highlightNav();
    $$('[data-year]').forEach(function (n) { n.textContent = String(new Date().getFullYear()); });
  });

  window.Site = {
    lang: function () { return current; }, setLang: setLang, onLang: onLang, t: t, apply: apply,
    $: $, $$: $$, el: el, svg: svg, bi: bi, clear: clear, ready: ready,
    store: store, download: download, readFile: readFile, decodeText: decodeText, fetchText: fetchText,
    observeWidth: observeWidth
  };
})();
