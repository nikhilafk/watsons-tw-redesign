/*!
 * TeamContent — the team's own words (report text, the two submission links).
 * Used by results.html and submit.html. Load after site.js, config.js and sheets-client.js:
 *   <script src="assets/team-content.js"></script>   → window.TeamContent
 *
 * WHERE THE TEXT LIVES
 *   1. This device: localStorage "watsons.report.teamtext.v1" (always written first).
 *   2. The team's Google Sheet, tab "content", when sheets-client.js (window.UXSheets) has an
 *      endpoint: read with UXSheets.content() (public), written with UXSheets.saveContent()
 *      (needs the team key). Nothing is sent anywhere without a configured endpoint.
 *
 * WHICH COPY IS IN EFFECT (per item)
 *   · an item edited on this device and not yet shared ("dirty") shows this device's copy;
 *   · otherwise the shared copy from the Sheet, when there is one;
 *   · otherwise this device's copy.
 *   TeamContent.get(id).origin says which: 'device' | 'shared' | 'none'.
 *
 * MODES   TeamContent.mode()
 *   'local'    no endpoint configured: everything stays on this device, editing allowed
 *   'team'     endpoint + team key: edits are saved here and shared
 *   'visitor'  endpoint but no key: read-only view of the shared copy
 *
 * ITEM IDS IN USE
 *   results.design · results.findings.usability · results.findings.efficiency ·
 *   results.findings.visual · results.findings.experience · results.discussion ·
 *   results.conclusion · submit.video · submit.report
 *
 * API
 *   TeamContent.load()              -> Promise<status>   read this device, then the Sheet
 *   TeamContent.get(id)             -> { zh, en, updatedAt, dirty, origin, remote }
 *   TeamContent.text(id)            -> the text for the active language (falls back to the other)
 *   TeamContent.set(id, {zh, en})   -> Promise<{ ok, where:'device'|'shared', message }>
 *   TeamContent.share(ids?)         -> Promise<{ ok, sent, message }>   push unshared items
 *   TeamContent.useShared(id)       drop this device's unshared edit, show the shared copy
 *   TeamContent.items(prefix)       -> [{ id, zh, en }] non-empty items whose id starts with prefix
 *   TeamContent.status()            -> { mode, shared:{ state, loadedAt, message }, dirty:[ids] }
 *   TeamContent.mode() / canEdit()
 *   TeamContent.onChange(fn)        fn() after any change; returns an unsubscribe function
 *   TeamContent.sheets              safe wrappers around window.UXSheets (never throw, never reject):
 *        available(), config(), hasEndpoint(), hasKey(), call(name, ...args) -> Promise<result>
 *   TeamContent.util                fmtDateTime(value), copyText(text) -> Promise<boolean>
 */
(function () {
  'use strict';
  var S = window.Site;
  if (!S) return;

  var store = S.store('teamtext.v1');
  var items = Object.create(null);
  var listeners = [];
  var shared = { state: 'idle', loadedAt: null, message: '' };
  var MAX_LEN = 20000; // one text block; keeps a runaway paste out of the Sheet

  // ── UXSheets, wrapped so a missing or failing client never breaks a page ──────────────────
  function client() { return window.UXSheets || null; }
  var sheets = {
    available: function () { return !!client(); },
    config: function () {
      var X = client(), c = null;
      if (!X || typeof X.config !== 'function') return { endpoint: '', key: '', source: '' };
      try { c = X.config(); } catch (e) { c = null; }
      c = c || {};
      return { endpoint: String(c.endpoint || ''), key: String(c.key || ''), source: String(c.source || '') };
    },
    hasEndpoint: function () { return !!sheets.config().endpoint; },
    hasKey: function () { var c = sheets.config(); return !!(c.endpoint && c.key); },
    call: function (name) {
      var X = client(), args = Array.prototype.slice.call(arguments, 1);
      function fail(error, message) { return { ok: false, error: error, message: message }; }
      if (!X || typeof X[name] !== 'function') {
        return Promise.resolve(fail('no-client', S.t('這個頁面沒有載入 Google 試算表連線程式（assets/sheets-client.js）。', 'The Google Sheets client (assets/sheets-client.js) is not loaded on this page.')));
      }
      try {
        return Promise.resolve(X[name].apply(X, args)).then(function (r) {
          return r && typeof r === 'object' ? r : fail('bad-answer', S.t('試算表沒有回傳可用的結果。', 'The Sheet returned no usable answer.'));
        }, function (e) {
          return fail('exception', S.t('連線時發生錯誤：', 'Connection error: ') + String(e && e.message ? e.message : e));
        });
      } catch (e2) {
        return Promise.resolve(fail('exception', S.t('連線時發生錯誤：', 'Connection error: ') + String(e2 && e2.message ? e2.message : e2)));
      }
    }
  };

  function mode() {
    var c = sheets.config();
    if (!c.endpoint) return 'local';
    return c.key ? 'team' : 'visitor';
  }
  function canEdit() { return mode() !== 'visitor'; }

  // ── storage ───────────────────────────────────────────────────────────────────────────────
  function clip(v) { v = (v === null || v === undefined) ? '' : String(v); return v.length > MAX_LEN ? v.slice(0, MAX_LEN) : v; }
  function clean(it) {
    it = it || {};
    return {
      zh: clip(it.zh), en: clip(it.en),
      updatedAt: it.updatedAt || null,
      dirty: !!it.dirty,
      origin: it.origin === 'shared' ? 'shared' : 'device',
      remote: it.remote && typeof it.remote === 'object' ? { zh: clip(it.remote.zh), en: clip(it.remote.en), updatedAt: it.remote.updatedAt || null } : null
    };
  }
  function readLocal() {
    var raw = store.get(null), k;
    items = Object.create(null);
    if (raw && typeof raw === 'object' && raw.items && typeof raw.items === 'object') {
      for (k in raw.items) if (Object.prototype.hasOwnProperty.call(raw.items, k)) items[k] = clean(raw.items[k]);
    }
  }
  function persist() {
    var out = {}, k;
    for (k in items) out[k] = items[k];
    store.set({ v: 1, items: out });
  }
  function notify() { listeners.slice().forEach(function (fn) { try { fn(); } catch (e) { if (window.console) console.error(e); } }); }
  function isBlank(it) { return !it || (!String(it.zh || '').trim() && !String(it.en || '').trim()); }

  function get(id) {
    var it = items[id];
    if (!it) return { zh: '', en: '', updatedAt: null, dirty: false, origin: 'none', remote: null };
    return { zh: it.zh, en: it.en, updatedAt: it.updatedAt, dirty: it.dirty, origin: isBlank(it) && !it.dirty ? 'none' : it.origin, remote: it.remote };
  }
  function text(id) {
    var it = get(id), zh = it.zh.trim(), en = it.en.trim();
    return S.lang() === 'en' ? (en || zh) : (zh || en);
  }

  // ── the shared copy ───────────────────────────────────────────────────────────────────────
  function mergeShared(list) {
    (list || []).forEach(function (s) {
      if (!s || s.id === null || s.id === undefined) return;
      var id = String(s.id), local = items[id];
      var remote = { zh: clip(s.zh), en: clip(s.en), updatedAt: s.updatedAt || null };
      if (local && local.dirty) {
        // an unshared edit on this device stays in effect; remember the shared copy for "use shared"
        if (local.zh === remote.zh && local.en === remote.en) { local.dirty = false; local.origin = 'shared'; local.updatedAt = remote.updatedAt; local.remote = null; }
        else local.remote = remote;
      } else {
        items[id] = { zh: remote.zh, en: remote.en, updatedAt: remote.updatedAt, dirty: false, origin: 'shared', remote: null };
      }
    });
  }
  function load() {
    readLocal();
    if (!sheets.hasEndpoint()) {
      shared = { state: 'off', loadedAt: null, message: '' };
      notify();
      return Promise.resolve(status());
    }
    shared = { state: 'loading', loadedAt: shared.loadedAt, message: '' };
    notify();
    return sheets.call('content').then(function (r) {
      if (r.ok) {
        mergeShared(Array.isArray(r.items) ? r.items : []);
        persist();
        shared = { state: 'ok', loadedAt: Date.now(), message: '' };
      } else {
        shared = { state: 'error', loadedAt: null, message: String(r.message || r.error || '') };
      }
      notify();
      return status();
    });
  }

  function set(id, value) {
    id = String(id);
    value = value || {};
    var zh = clip(value.zh).replace(/\r\n?/g, '\n').trim(), en = clip(value.en).replace(/\r\n?/g, '\n').trim();
    var prev = items[id];
    items[id] = { zh: zh, en: en, updatedAt: new Date().toISOString(), dirty: true, origin: 'device', remote: prev ? prev.remote : null };
    persist();
    notify();
    if (mode() !== 'team') {
      return Promise.resolve({ ok: true, where: 'device', message: '' });
    }
    return share([id]).then(function (r) {
      return r.ok ? { ok: true, where: 'shared', message: '' } : { ok: false, where: 'device', message: r.message };
    });
  }

  function dirtyIds() {
    var out = [], k;
    for (k in items) if (items[k].dirty) out.push(k);
    return out;
  }
  function share(ids) {
    var list = (ids || dirtyIds()).filter(function (id) { return items[id]; });
    if (!list.length) return Promise.resolve({ ok: true, sent: 0, message: '' });
    if (mode() !== 'team') {
      return Promise.resolve({ ok: false, sent: 0, message: S.t('這台裝置還沒有設定小組金鑰，文字只存在這台裝置。', 'No team key on this device yet, so the text stays on this device.') });
    }
    var payload = list.map(function (id) { return { id: id, zh: items[id].zh, en: items[id].en }; });
    var sentCopy = payload.map(function (p) { return p.zh + '\u0000' + p.en; });
    return sheets.call('saveContent', payload).then(function (r) {
      if (!r.ok) return { ok: false, sent: 0, message: String(r.message || r.error || '') };
      list.forEach(function (id, i) {
        var it = items[id];
        // only clear the flag if the text was not edited again while the request was on its way
        if (it && (it.zh + '\u0000' + it.en) === sentCopy[i]) { it.dirty = false; it.origin = 'shared'; it.remote = null; it.updatedAt = r.updatedAt || it.updatedAt; }
      });
      persist();
      shared = { state: 'ok', loadedAt: Date.now(), message: '' };
      notify();
      return { ok: true, sent: list.length, message: '' };
    });
  }
  function useShared(id) {
    var it = items[id];
    if (!it || !it.remote) return false;
    items[id] = { zh: it.remote.zh, en: it.remote.en, updatedAt: it.remote.updatedAt, dirty: false, origin: 'shared', remote: null };
    persist();
    notify();
    return true;
  }

  function list(prefix) {
    var out = [], k;
    for (k in items) {
      if (prefix && k.indexOf(prefix) !== 0) continue;
      if (isBlank(items[k])) continue;
      out.push({ id: k, zh: items[k].zh, en: items[k].en });
    }
    out.sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });
    return out;
  }
  function status() {
    return { mode: mode(), shared: { state: shared.state, loadedAt: shared.loadedAt, message: shared.message }, dirty: dirtyIds() };
  }

  // ── small helpers both pages need ─────────────────────────────────────────────────────────
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  /** "2026/12/10 15:02" in the visitor's own time zone; '' when the value is not a date. */
  function fmtDateTime(value) {
    if (value === null || value === undefined || value === '') return '';
    var d = value instanceof Date ? value : new Date(value);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  /** Copy plain text; resolves true when the clipboard took it. */
  function copyText(value) {
    function legacy() {
      var ta = S.el('textarea', { 'aria-hidden': 'true', tabindex: '-1', style: { position: 'fixed', left: '-9999px', top: '0', opacity: '0' } });
      ta.value = value;
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      return ok;
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function' && window.isSecureContext) {
      return navigator.clipboard.writeText(value).then(function () { return true; }, function () { return legacy(); });
    }
    return Promise.resolve(legacy());
  }

  readLocal();
  // another tab on this device changed the text
  window.addEventListener('storage', function (e) {
    if (e.key === 'watsons.report.teamtext.v1') { readLocal(); notify(); }
  });

  window.TeamContent = {
    load: load, get: get, text: text, set: set, share: share, useShared: useShared, items: list,
    status: status, mode: mode, canEdit: canEdit,
    onChange: function (fn) {
      listeners.push(fn);
      return function () { var i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); };
    },
    sheets: sheets,
    util: { fmtDateTime: fmtDateTime, copyText: copyText }
  };
})();
