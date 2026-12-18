/*!
 * test.html — the testing kit. Runs ONE participant session from start to finish.
 *
 * Needs assets/site.js (window.Site), assets/config.js (window.UX_CONFIG) and
 * assets/stats.js (window.UXStats). assets/sheets-client.js (window.UXSheets) is OPTIONAL:
 * every use of it is guarded, and the kit is fully usable with no Google Sheet connected.
 *
 * SESSION FLOW (order enforced, old before new)
 *   1 開始        researcher checklist + participant details; the 30-minute session clock starts
 *   2 舊版        the four UX_CONFIG.tasks on the OLD prototype, one at a time
 *   3 舊版 SUS    the ten SUS items (Brooke, 1996), 1-5
 *   4 新版        the same four tasks on the NEW prototype
 *   5 新版 SUS
 *   6 總結        both scores, the interview rule, the interview form, the times, then save
 *
 * TASK RUNNER (mode chosen once per session, step 1)
 *   'embedded'  the prototype runs in an iframe here: the kit removes that prototype's
 *               localStorage key, loads a fresh copy (new → quietUrl), starts the timer on the
 *               prototype's `ready` message or the iframe load event, and shows only a slim bar
 *               (task title · 完成 · 放棄). The participant never sees a running clock; the
 *               researcher can reveal it. Prototype events (see tools/BRIEF.md) are matched
 *               against task.detect: detect.completes stops the timer by itself, otherwise the
 *               researcher stops it after hearing the answer. The expected answer is shown ONLY
 *               after the stop.
 *   'device'    the participant uses the prototype on a second phone (the kit shows the absolute
 *               address) and the researcher runs a plain large start/stop timer here.
 *
 * WHERE THE DATA LIVES (localStorage on this device, this origin)
 *   uxreport.dataset.v1   { v:1, entries:[ { row, interview, savedAt, sync } ] }  saved rows
 *   uxreport.session.v1   the session in progress (survives a reload at any point)
 *   uxreport.settings.v1  runner mode, SUS wording, interview prompts
 *   (assets/site.js also keeps the language under watsons.report.lang;
 *    each prototype keeps its own state under UX_CONFIG.prototypes.*.storageKey.)
 *
 * A finished session becomes ONE row with exactly the columns of site/data-template.csv
 * (UXStats.COLUMNS). It is written to this device first and only then offered to the team's
 * Google Sheet, so the row is never lost to a network problem.
 */
(function () {
  'use strict';

  var S = window.Site, CFG = window.UX_CONFIG, ST = window.UXStats;
  var mount = document.getElementById('kit');
  var alerts = document.getElementById('kit-alerts');
  if (!mount) return;
  if (!S || !CFG || !ST) {
    mount.innerHTML = '<div class="callout callout--warn"><h3 class="h4">測試工具無法啟動 · The kit could not start</h3>' +
      '<p class="small muted">assets/site.js、assets/config.js 與 assets/stats.js 都必須先載入。' +
      'site.js, config.js and stats.js all have to load first.</p></div>';
    return;
  }

  var el = S.el, t = S.t, $ = S.$, $$ = S.$$;
  var COLUMNS = ST.COLUMNS, COURSE = ST.COURSE;
  var TASKS = CFG.tasks || [];
  var K_DATA = 'uxreport.dataset.v1';
  var K_SESSION = 'uxreport.session.v1';
  var K_SETTINGS = 'uxreport.settings.v1';
  var WARN_MS = 25 * 60 * 1000;
  var MAX_MS = COURSE.sessionMinutes * 60 * 1000;

  /* ── plain localStorage (documented keys, shared with the rest of the site) ─────────── */
  function lsGet(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      if (raw === null) return fallback;
      var v = JSON.parse(raw);
      return v === null || v === undefined ? fallback : v;
    } catch (e) { return fallback; }
  }
  function lsSet(key, value) {
    try { window.localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }
  function lsDel(key) { try { window.localStorage.removeItem(key); } catch (e) { /* ignore */ } }

  /* ── small helpers ─────────────────────────────────────────────────────────────────── */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function clockText(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    return pad2(Math.floor(s / 60)) + ':' + pad2(s % 60);
  }
  function stopwatchText(ms) {
    var tenths = Math.max(0, Math.round(ms / 100));
    return pad2(Math.floor(tenths / 600)) + ':' + pad2(Math.floor(tenths / 10) % 60) + '.' + (tenths % 10);
  }
  function secText(sec) { return (sec === null || sec === undefined || sec === '') ? '—' : Number(sec).toFixed(1); }
  function absolute(url) { try { return new URL(url, document.baseURI).href; } catch (e) { return url; } }
  function text(v) { return v === null || v === undefined ? '' : String(v); }
  function trimmed(v) { return text(v).replace(/^\s+|\s+$/g, ''); }
  function field(labelZh, labelEn, control, hintZh, hintEn, wide) {
    return el('label', { class: 'field' + (wide ? ' field--wide' : '') },
      el('span', { class: 'field-label', zh: labelZh, en: labelEn }),
      control,
      hintZh ? el('span', { class: 'field-hint', zh: hintZh, en: hintEn }) : null);
  }
  /* Language-pair helpers: a data-zh / data-en pair must never be built with t(). */
  function vZh(v) { return v === 'old' ? '舊版' : '新版'; }
  function vEn(v) { return v === 'old' ? 'Old version' : 'New version'; }
  function labZh(v) { var p = CFG.prototypes && CFG.prototypes[v]; return p && p.label ? p.label.zh : vZh(v); }
  function labEn(v) { var p = CFG.prototypes && CFG.prototypes[v]; return p && p.label ? p.label.en : vEn(v); }
  function versionLabel(v) { return t(labZh(v), labEn(v)); }
  function shortVersion(v) { return t(vZh(v), vEn(v)); }

  /* ── settings (runner mode, SUS wording, interview prompts) ────────────────────────── */
  function defaultSus() {
    return ST.SUS_ITEMS.map(function (it) { return { zh: it.zh, en: it.en }; });
  }
  function defaultQuestions() {
    return (CFG.interviewQuestions || []).map(function (q) { return { topic: q.topic || '', zh: q.zh, en: q.en }; });
  }
  var settings = (function () {
    var saved = lsGet(K_SETTINGS, null) || {};
    var sus = Array.isArray(saved.sus) && saved.sus.length === 10 ? saved.sus : defaultSus();
    var qs = Array.isArray(saved.questions) && saved.questions.length ? saved.questions : defaultQuestions();
    return {
      mode: saved.mode === 'device' ? 'device' : 'embedded',
      sus: sus.map(function (x, i) { return { zh: text(x.zh) || defaultSus()[i].zh, en: text(x.en) || defaultSus()[i].en }; }),
      questions: qs.map(function (q) { return { topic: text(q.topic), zh: text(q.zh), en: text(q.en) }; })
    };
  })();
  function saveSettings() { lsSet(K_SETTINGS, settings); }
  function susText(i) { var it = settings.sus[i] || defaultSus()[i]; return { zh: it.zh, en: it.en }; }

  /* ── dataset ───────────────────────────────────────────────────────────────────────── */
  function loadData() {
    var d = lsGet(K_DATA, null);
    if (!d || !Array.isArray(d.entries)) d = { v: 1, entries: [] };
    return d;
  }
  var dataset = loadData();
  function saveData() { return lsSet(K_DATA, dataset); }
  function ids() { return dataset.entries.map(function (e) { return trimmed(e.row && e.row.participant_id).toUpperCase(); }); }
  function hasId(id) { return ids().indexOf(trimmed(id).toUpperCase()) >= 0; }
  function nextCode() {
    var max = 0;
    dataset.entries.forEach(function (e) {
      var m = /^P(\d+)$/i.exec(trimmed(e.row && e.row.participant_id));
      if (m) max = Math.max(max, parseInt(m[1], 10));
    });
    var n = max + 1;
    return 'P' + (n < 10 ? '0' + n : String(n));
  }

  /* ── session ───────────────────────────────────────────────────────────────────────── */
  function blankRun() {
    return { sec: null, done: null, note: '', autoSec: null, autoNote: '', edited: false, wasSec: null, gaveUp: false, confirmed: false };
  }
  function blankSession() {
    var runs = { old: [], 'new': [] };
    for (var k = 0; k < 4; k++) { runs.old.push(blankRun()); runs['new'].push(blankRun()); }
    return {
      v: 1,
      startedAt: Date.now(),
      step: 1,
      reached: 1,
      mode: settings.mode,
      modeLocked: false,
      pre: { consent: false, recording: '', device: '' },
      info: { id: nextCode(), gender: '', age: '', department: '', occupation: '', usage: '' },
      runs: runs,
      sus: { old: [null, null, null, null, null, null, null, null, null, null], 'new': [null, null, null, null, null, null, null, null, null, null] },
      interview: { answers: [], notes: '', reason: '' },
      active: null,
      saved: null
    };
  }
  var session = (function () {
    var s = lsGet(K_SESSION, null);
    if (!s || s.v !== 1 || !s.runs || !s.runs.old) return null;
    if (!s.interview) s.interview = { answers: [], notes: '', reason: '' };
    if (!Array.isArray(s.interview.answers)) s.interview.answers = [];
    return s;
  })();
  function saveSession() { if (session) lsSet(K_SESSION, session); }
  function dropSession() { session = null; lsDel(K_SESSION); }

  /* ── toast, dialog ─────────────────────────────────────────────────────────────────── */
  var toastNode = null, toastTimer = null;
  function toast(zh, en) {
    if (!toastNode) {
      toastNode = el('div', { class: 'kit-toast', role: 'status', 'aria-live': 'polite' });
      document.body.appendChild(toastNode);
    }
    toastNode.setAttribute('data-zh', zh);
    toastNode.setAttribute('data-en', en || zh);
    S.apply(toastNode);
    toastNode.style.display = '';
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { if (toastNode) toastNode.style.display = 'none'; }, 3200);
  }

  /** Modal confirmation. Resolves true/false. Falls back to window.confirm without <dialog>. */
  function confirmBox(opt) {
    var titleZh = opt.titleZh, titleEn = opt.titleEn, bodyZh = opt.bodyZh, bodyEn = opt.bodyEn;
    var okZh = opt.okZh || '確定', okEn = opt.okEn || 'Confirm';
    if (typeof window.HTMLDialogElement !== 'function' || !window.HTMLDialogElement.prototype.showModal) {
      return Promise.resolve(window.confirm(t(titleZh, titleEn) + '\n\n' + t(bodyZh, bodyEn)));
    }
    return new Promise(function (resolve) {
      var done = false;
      function finish(v) { if (done) return; done = true; resolve(v); try { dlg.close(); } catch (e) { /* ignore */ } if (dlg.parentNode) dlg.parentNode.removeChild(dlg); }
      var dlg = el('dialog', { class: 'kit-dialog' },
        el('form', { method: 'dialog' },
          el('h2', { zh: titleZh, en: titleEn }),
          el('p', { class: 'muted small', zh: bodyZh, en: bodyEn }),
          el('div', { class: 'btn-row' },
            el('button', { class: 'btn', type: 'button', zh: '取消', en: 'Cancel', onClick: function () { finish(false); } }),
            el('button', { class: 'btn ' + (opt.danger ? 'btn--danger' : 'btn--primary'), type: 'button', zh: okZh, en: okEn, onClick: function () { finish(true); } }))));
      document.body.appendChild(dlg);
      S.apply(dlg);
      dlg.addEventListener('cancel', function (e) { e.preventDefault(); finish(false); });
      dlg.showModal();
    });
  }

  /* ── page-level alerts ─────────────────────────────────────────────────────────────── */
  function clearAlerts() { if (alerts) S.clear(alerts); }
  function alert_(kind, zh, en, actions) {
    if (!alerts) return;
    var box = el('div', { class: 'callout' + (kind === 'warn' ? ' callout--warn' : '') },
      el('p', { class: 'small', zh: zh, en: en }),
      actions && actions.length ? el('div', { class: 'btn-row' }, actions) : null);
    alerts.appendChild(box);
    S.apply(box);
    return box;
  }

  /* ════════════════════════════════════════════════════════════════════════════════════
     THE TASK RUNNER
     ════════════════════════════════════════════════════════════════════════════════════ */
  var run = null;         // the live run: { version, index, startedAt, stoppedAt, … }
  var runTick = null;

  function taskAt(i) { return TASKS[i] || null; }
  function proto(v) { return (CFG.prototypes && CFG.prototypes[v]) || {}; }

  /** Does this prototype message satisfy the task's detect rule? */
  function detectMatch(task, data, version) {
    var d = task && task.detect;
    if (!d || !data) return null;
    if (data.event === d.event) {
      if (d.productId && data.productId !== d.productId) return null;
      if (d.storeId && data.storeId !== d.storeId) return null;
      return 'event';
    }
    // t4: the new version only reports reaching the screen, never a store detail view.
    if (d.alsoScreen && version === 'new' && data.event === 'screen' && typeof data.path === 'string' &&
      (data.path === d.alsoScreen || data.path.indexOf(d.alsoScreen) === 0)) return 'screen';
    return null;
  }

  /** t3 only: compare the order with tasks[2].expected and describe the outcome in one short line. */
  function orderOutcome(task, data) {
    var exp = task && task.expected;
    if (!exp) return null;
    var bad = [];
    var coupon = data.coupon === null || data.coupon === undefined || data.coupon === '' ? null : String(data.coupon);
    if (exp.coupon && coupon !== exp.coupon) {
      bad.push(t('折價券用了 ' + (coupon || '（沒有用）'), 'coupon used: ' + (coupon || 'none')));
    }
    if (exp.total !== undefined && Number(data.total) !== Number(exp.total)) {
      bad.push(t('實付 NT$' + data.total, 'paid NT$' + data.total));
    }
    if (exp.delivery && String(data.delivery) !== exp.delivery) {
      bad.push(t('取貨方式 ' + data.delivery, 'delivery: ' + data.delivery));
    }
    if (!bad.length) return { ok: true, note: t('用了最划算的折價券', 'Used the best coupon') };
    return { ok: false, note: bad.join(t('、', '; ')) };
  }

  function runState() { return session && session.active ? session.active : null; }

  function openRunner(version, index, resume) {
    var task = taskAt(index);
    if (!task) return;
    closeRunner(true);
    run = {
      version: version, index: index, task: task,
      startedAt: resume && resume.startedAt ? resume.startedAt : null,
      stoppedAt: null,
      autoSec: resume && resume.autoSec !== undefined ? resume.autoSec : null,
      autoNote: resume ? text(resume.autoNote) : '',
      detected: false,
      revealed: false,
      notice: resume ? t('頁面重新載入過：原型已從頭開始，但場次計時沒有中斷。', 'The page was reloaded: the prototype started over, but the session clock kept running.') : ''
    };
    session.active = { version: version, index: index, startedAt: run.startedAt, autoSec: run.autoSec, autoNote: run.autoNote };
    saveSession();

    var cfg = proto(version);
    var frameBox, waitBox, barNode, sheetNode = null, shadeNode = null;
    var clocks = [];

    var overlay = el('div', { class: 'kit-run', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('任務進行中', 'Task in progress') });

    /* the researcher's task text (hidden on phones; the bar's title opens the same text there) */
    var sideTask = el('div', { class: 'kit-run-side kit-run-side--task' },
      el('p', { class: 'eyebrow', zh: '任務 ' + task.id + ' · ' + vZh(version), en: 'Task ' + task.id + ' · ' + vEn(version) }),
      el('h2', { class: 'kit-run-h', zh: task.title.zh, en: task.title.en }),
      el('p', { class: 'kit-run-scn', zh: task.scenario.zh, en: task.scenario.en }),
      task.key === 't3' ? personaLine('kit-run-persona') : null);

    var titleBtn = el('button', { class: 'kit-run-title', type: 'button', 'aria-haspopup': 'true' },
      el('span', { class: 'kit-run-title-k', zh: '任務 ' + task.id + ' · ' + vZh(version), en: 'Task ' + task.id + ' · ' + vEn(version) }),
      el('span', { class: 'kit-run-title-t', zh: task.title.zh, en: task.title.en }));
    titleBtn.addEventListener('click', function () { toggleSheet(); });

    var doneBtn = el('button', { class: 'btn btn--primary btn--small', type: 'button', zh: '完成', en: 'Done' });
    var giveBtn = el('button', { class: 'btn btn--small', type: 'button', zh: '放棄', en: 'Give up' });
    doneBtn.addEventListener('click', function () { stop(true); });
    giveBtn.addEventListener('click', function () {
      confirmBox({
        titleZh: '放棄這個任務？', titleEn: 'Give up this task?',
        bodyZh: '時間仍會記錄，完成欄會標為「否」。', bodyEn: 'The time is still recorded and the task is marked “no”.',
        okZh: '放棄', okEn: 'Give up', danger: true
      }).then(function (yes) { if (yes) stop(false); });
    });

    barNode = el('div', { class: 'kit-run-bar' }, titleBtn, giveBtn, doneBtn);

    var frame = el('iframe', {
      class: 'kit-run-iframe',
      title: versionLabel(version),
      'data-version': version
    });
    waitBox = el('div', { class: 'kit-run-wait', zh: '正在重新載入原型…', en: 'Reloading the prototype…' });
    frameBox = el('div', { class: 'kit-run-frame' }, frame, waitBox);

    var deviceBox = el('div', { class: 'kit-run-device' }, barNode, frameBox);

    var revealBtn = el('button', { class: 'btn btn--small', type: 'button', zh: '顯示計時', en: 'Show the clock' });
    var clockNode = el('p', { class: 'kit-run-clock', style: { display: 'none' } }, '00:00.0');
    clocks.push(clockNode);
    revealBtn.addEventListener('click', function () {
      run.revealed = !run.revealed;
      clocks.forEach(function (c) { c.style.display = run.revealed ? '' : 'none'; });
      revealBtn.setAttribute('data-zh', run.revealed ? '隱藏計時' : '顯示計時');
      revealBtn.setAttribute('data-en', run.revealed ? 'Hide the clock' : 'Show the clock');
      S.apply(revealBtn);
    });
    var sideTools = el('div', { class: 'kit-run-side kit-run-side--tools' },
      el('p', { class: 'eyebrow', zh: '研究者', en: 'Researcher' }),
      clockNode,
      el('div', { class: 'btn-row' }, revealBtn),
      el('p', { class: 'kit-run-tools-note', zh: '受測者看不到計時。偵測到任務完成時會自動停止；需要口頭回答的任務，聽到答案後按「完成」。正確答案只在停止後才顯示。', en: 'The participant never sees the clock. Tasks that the prototype can detect stop by themselves; for spoken answers press 完成 once you hear the answer. The expected answer appears only after the stop.' }));

    overlay.appendChild(sideTask);
    overlay.appendChild(deviceBox);
    overlay.appendChild(sideTools);
    document.body.appendChild(overlay);
    document.documentElement.classList.add('kit-running');
    S.apply(overlay);

    function toggleSheet(force) {
      if (sheetNode) {
        if (sheetNode.parentNode) sheetNode.parentNode.removeChild(sheetNode);
        if (shadeNode && shadeNode.parentNode) shadeNode.parentNode.removeChild(shadeNode);
        sheetNode = null; shadeNode = null;
        if (force === true) { /* fallthrough: reopen below */ } else return;
      }
      var small = el('div', { class: 'kit-run-only-small' },
        el('p', { class: 'eyebrow', zh: '任務 ' + task.id + ' · ' + vZh(version), en: 'Task ' + task.id + ' · ' + vEn(version) }),
        el('h2', { class: 'h4', zh: task.title.zh, en: task.title.en }),
        el('p', { class: 'small', zh: task.scenario.zh, en: task.scenario.en }),
        task.key === 't3' ? personaLine('kit-run-persona') : null);
      var sheetClock = el('p', { class: 'kit-run-clock', style: { display: run.revealed ? '' : 'none' } }, clockNode.textContent);
      clocks.push(sheetClock);
      var sheetReveal = el('button', {
        class: 'btn btn--small', type: 'button',
        zh: run.revealed ? '隱藏計時' : '顯示計時', en: run.revealed ? 'Hide the clock' : 'Show the clock',
        onClick: function () { revealBtn.click(); sheetReveal.setAttribute('data-zh', run.revealed ? '隱藏計時' : '顯示計時'); sheetReveal.setAttribute('data-en', run.revealed ? 'Hide the clock' : 'Show the clock'); S.apply(sheetReveal); }
      });
      sheetNode = el('div', { class: 'kit-run-sheet kit-run-sheet--top' },
        small,
        run.notice ? el('p', { class: 'small', style: { color: 'var(--red-text)' }, text: run.notice }) : null,
        sheetClock,
        el('div', { class: 'btn-row' },
          sheetReveal,
          el('button', { class: 'btn btn--small', type: 'button', zh: '關閉', en: 'Close', onClick: function () { toggleSheet(); } })));
      shadeNode = el('button', { class: 'kit-run-shade', type: 'button', 'aria-label': t('關閉', 'Close'), onClick: function () { toggleSheet(); } });
      frameBox.appendChild(shadeNode);
      frameBox.appendChild(sheetNode);
      S.apply(sheetNode);
    }
    if (run.notice) toggleSheet();

    /* ── reset this prototype, then load a fresh copy ─────────────────────────────── */
    var cleared = true;
    try { window.localStorage.removeItem(cfg.storageKey); } catch (e) { cleared = false; }
    if (!cleared) {
      waitBox.setAttribute('data-zh', '這個瀏覽器不允許清除原型狀態；只重新載入。');
      waitBox.setAttribute('data-en', 'This browser would not let the prototype state be cleared; reloading only.');
      S.apply(waitBox);
    }

    function startClock() {
      if (run.startedAt) return;
      run.startedAt = Date.now();
      session.active.startedAt = run.startedAt;
      saveSession();
      waitBox.style.display = 'none';
    }
    frame.addEventListener('load', function () { startClock(); });

    function onMessage(e) {
      if (e.origin !== window.location.origin) return;
      var d = e.data;
      if (!d || d.type !== 'ux-event' || d.version !== version) return;
      if (d.event === 'ready') { startClock(); return; }
      if (!run || run.stoppedAt) return;
      var hit = detectMatch(task, d, version);
      if (!hit) return;
      if (!run.startedAt) startClock();
      if (run.autoSec === null) {
        run.autoSec = Math.max(0, Date.now() - run.startedAt) / 1000;
        run.detected = true;
      }
      var parts = [];
      parts.push(t('系統偵測：', 'Detected: ') + d.event + (d.productId ? ' · ' + d.productId : '') + (d.storeId ? ' · ' + d.storeId : '') + (hit === 'screen' && d.path ? ' · ' + d.path : ''));
      if (d.event === 'order-placed') {
        var out = orderOutcome(task, d);
        if (out) parts.push(out.note);
      }
      run.autoNote = parts.join(t('；', '; '));
      session.active.autoSec = run.autoSec;
      session.active.autoNote = run.autoNote;
      saveSession();
      if (task.detect && task.detect.completes) stop(true, true);
    }
    window.addEventListener('message', onMessage);
    run.onMessage = onMessage;
    run.overlay = overlay;
    run.frame = frame;

    frame.src = (version === 'new' && cfg.quietUrl) ? cfg.quietUrl : cfg.url;

    runTick = window.setInterval(function () {
      if (!run || !run.startedAt) return;
      var ms = Date.now() - run.startedAt;
      var txt = stopwatchText(ms);
      clocks.forEach(function (c) { c.textContent = txt; });
      if (ms > 4 * 60 * 1000) barNode.classList.add('is-late');
    }, 100);

    function stop(completed, automatic) {
      if (!run || run.stoppedAt) return;
      run.stoppedAt = Date.now();
      var sec = run.startedAt ? Math.max(0, run.stoppedAt - run.startedAt) / 1000 : null;
      var rec = session.runs[version][index];
      rec.sec = sec === null ? null : Math.round(sec * 10) / 10;
      rec.done = !!completed;
      rec.gaveUp = !completed;
      rec.autoSec = run.autoSec === null ? null : Math.round(run.autoSec * 10) / 10;
      rec.autoNote = run.autoNote;
      rec.edited = false;
      rec.wasSec = null;
      rec.confirmed = false;
      if (automatic && run.autoSec !== null) { rec.sec = Math.round(run.autoSec * 10) / 10; }
      session.active = null;
      saveSession();
      closeRunner();
      render();
      var head = $('.kit-stage-head h2');
      if (head && head.focus) head.focus();
    }
    run.stop = stop;
  }

  function closeRunner(quiet) {
    if (runTick) { window.clearInterval(runTick); runTick = null; }
    if (!run) return;
    if (run.onMessage) window.removeEventListener('message', run.onMessage);
    // Remove the iframe first so the prototype cannot write its state back.
    if (run.frame && run.frame.parentNode) run.frame.parentNode.removeChild(run.frame);
    if (run.overlay && run.overlay.parentNode) run.overlay.parentNode.removeChild(run.overlay);
    document.documentElement.classList.remove('kit-running');
    run = null;
    if (!quiet && session && session.active) { session.active = null; saveSession(); }
  }

  function personaLine(cls) {
    var p = CFG.testPersona || {};
    return el('p', { class: cls || 'kit-persona' },
      el('span', null, t('測試資料：', 'Test details: ')),
      el('span', null, el('b', { text: p.name || '' }), ' · ', el('b', { text: p.phone || '' })),
      p.invoiceCarrier ? el('span', null, t('載具 ', 'Carrier '), el('b', { text: p.invoiceCarrier })) : null,
      p.address ? el('span', null, el('b', { text: p.address })) : null);
  }

  /* ── the researcher's own stopwatch (mode b) ───────────────────────────────────────── */
  var deviceTimer = null;
  function startDeviceTimer(version, index, node) {
    session.active = { version: version, index: index, startedAt: Date.now(), autoSec: null, autoNote: '', device: true };
    saveSession();
    tickDeviceTimer(node);
  }
  /** Only drives the readout — used both on start and after a reload, where startedAt must be kept. */
  function tickDeviceTimer(node) {
    stopDeviceTimer();
    node.classList.add('is-running');
    deviceTimer = window.setInterval(function () {
      if (!session || !session.active) return;
      node.textContent = stopwatchText(Date.now() - session.active.startedAt);
    }, 100);
  }
  function stopDeviceTimer() { if (deviceTimer) { window.clearInterval(deviceTimer); deviceTimer = null; } }
  function finishDeviceTask(version, index, completed) {
    var a = session.active;
    if (!a) return;
    stopDeviceTimer();
    var rec = session.runs[version][index];
    rec.sec = Math.round(Math.max(0, Date.now() - a.startedAt) / 100) / 10;
    rec.done = !!completed;
    rec.gaveUp = !completed;
    rec.autoSec = null;
    rec.autoNote = '';
    rec.edited = false;
    rec.wasSec = null;
    rec.confirmed = false;
    session.active = null;
    saveSession();
    render();
  }

  /* ════════════════════════════════════════════════════════════════════════════════════
     STEPS
     ════════════════════════════════════════════════════════════════════════════════════ */
  var STEPS = [
    { n: 1, zh: '開始', en: 'Start', subZh: '同意與基本資料', subEn: 'Consent and details' },
    { n: 2, zh: '舊版四個任務', en: 'Old version · tasks', subZh: '', subEn: '' },
    { n: 3, zh: '舊版 SUS', en: 'SUS · old version', subZh: '', subEn: '' },
    { n: 4, zh: '新版四個任務', en: 'New version · tasks', subZh: '', subEn: '' },
    { n: 5, zh: '新版 SUS', en: 'SUS · new version', subZh: '', subEn: '' },
    { n: 6, zh: '總結與儲存', en: 'Summary and save', subZh: '', subEn: '' }
  ];

  function startProblems() {
    var p = [], i = session.info;
    if (!session.pre.consent) p.push({ zh: '尚未勾選「已口頭說明並取得同意」。', en: 'Consent has not been ticked.' });
    if (!session.pre.recording) p.push({ zh: '尚未記錄是否可以錄音。', en: 'Whether recording is allowed has not been recorded.' });
    if (!session.pre.device) p.push({ zh: '尚未選擇受測者使用的裝置。', en: 'The participant’s device has not been chosen.' });
    if (!trimmed(i.id)) p.push({ zh: '請填受測者編號。', en: 'Enter a participant code.' });
    else if (hasId(i.id)) p.push({ zh: '編號 ' + trimmed(i.id) + ' 已經存在這台裝置：每位受測者只測一次。', en: 'Code ' + trimmed(i.id) + ' already exists on this device: each participant is tested once.' });
    if (trimmed(i.age) !== '' && !/^\d{1,3}$/.test(trimmed(i.age))) p.push({ zh: '年齡請填整數，或留白。', en: 'Age must be a whole number, or blank.' });
    if (!trimmed(i.gender)) p.push({ zh: '請填性別（可選「不透露」）。', en: 'Enter gender (“prefer not to say” is an option).' });
    if (!trimmed(i.usage)) p.push({ zh: '請選 App 使用頻率。', en: 'Choose the app usage frequency.' });
    return p;
  }
  function tasksDone(version) {
    return session.runs[version].every(function (r) { return r.sec !== null && r.done !== null && r.confirmed; });
  }
  function susAnswered(version) {
    return session.sus[version].filter(function (v) { return v !== null; }).length;
  }
  function stepDone(n) {
    if (!session) return false;
    if (n === 1) return session.reached > 1;
    if (n === 2) return tasksDone('old');
    if (n === 3) return susAnswered('old') === 10;
    if (n === 4) return tasksDone('new');
    if (n === 5) return susAnswered('new') === 10;
    if (n === 6) return !!session.saved;
    return false;
  }
  function maxOpenStep() {
    var n = 1;
    while (n < 6 && stepDone(n)) n++;
    return n;
  }
  function goStep(n) {
    var limit = maxOpenStep();
    if (n > limit) return;
    session.step = n;
    session.reached = Math.max(session.reached || 1, n);
    saveSession();
    render();
    window.scrollTo(0, 0);
    var head = $('.kit-stage-head h2');
    if (head && head.focus) head.focus();
  }

  /* ════════════════════════════════════════════════════════════════════════════════════
     RENDER — no session yet
     ════════════════════════════════════════════════════════════════════════════════════ */
  function sheetsStatus() {
    var U = window.UXSheets;
    if (!U) return { key: 'off', zh: '未連線（這台裝置只存本機）', en: 'Not connected (this device only)' };
    var c = null;
    try { c = U.config ? U.config() : null; } catch (e) { c = null; }
    if (!c || !c.endpoint) return { key: 'off', zh: '未設定試算表位址', en: 'No Sheet address set' };
    if (!c.key) return { key: 'off', zh: '已有位址，缺小組金鑰', en: 'Address set, team key missing' };
    return { key: 'on', zh: '已連線到小組的試算表', en: 'Connected to the team’s Sheet' };
  }

  function renderStart() {
    document.documentElement.classList.remove('kit-active');
    var st = sheetsStatus();
    var box = el('div', { class: 'dark' },
      el('div', { class: 'kit-start' },
        el('div', { class: 'kit-start-main' },
          el('p', { class: 'eyebrow', zh: '一位受測者 · 一次場次', en: 'One participant · one session' }),
          el('h2', { zh: '開始一場易用性測試', en: 'Start a usability test session' }),
          el('p', { class: 'lede', zh: '按下開始後，這一頁會帶著研究者依序走完六個步驟：同意與基本資料、舊版四個任務、舊版 SUS、新版四個任務、新版 SUS，最後是總結、訪談與儲存。中途重新整理不會遺失進度。', en: 'Pressing start walks the researcher through six steps in order: consent and details, the four tasks on the old version, SUS, the same tasks on the new version, SUS, then the summary, interview and save. Reloading in the middle does not lose the session.' }),
          el('div', { class: 'btn-row' },
            el('button', {
              class: 'btn btn--primary kit-go', type: 'button', zh: '開始新場次', en: 'Start a new session',
              onClick: function () { session = blankSession(); saveSession(); clearAlerts(); render(); window.scrollTo(0, 0); }
            }))),
        el('dl', { class: 'kit-start-side' },
          el('div', null, el('dt', { zh: '建議編號', en: 'Suggested code' }), el('dd', { class: 'num', text: nextCode() })),
          el('div', null, el('dt', { zh: '計時方式', en: 'Timing mode' }), el('dd', { zh: settings.mode === 'device' ? '另一台裝置' : '這台裝置', en: settings.mode === 'device' ? 'Another device' : 'This device' })),
          el('div', null, el('dt', { zh: '這台裝置已存', en: 'Saved here' }), el('dd', { class: 'num', text: String(dataset.entries.length) })),
          el('div', null, el('dt', { zh: '試算表', en: 'Google Sheet' }), el('dd', { zh: st.zh, en: st.en })))),
      el('div', { class: 'kit-rules stats' },
        stat(String(COURSE.sessionMinutes), t('分鐘', 'min'), '一場上限', 'Maximum per session', '超過 25 分鐘會提醒。', 'A warning appears after 25 minutes.'),
        stat('4', '×2', '任務：舊版先、新版後', 'Tasks: old first, then new', '每題記錄秒數與是否完成。', 'Seconds and completed yes/no for each.'),
        stat('2', '×10', 'SUS 問卷（每個版本一次）', 'SUS forms (one per version)', 'Brooke（1996）十題量表。', 'The ten-item scale, Brooke (1996).'),
        stat('70', '/50', '訪談門檻', 'Interview thresholds', '低於 70 邀請訪談，低於 50 必須訪談。', 'Under 70 invite; under 50 interview required.')),
      el('ol', { class: 'kit-protocol ruled' }, STEPS.map(function (s) {
        return el('li', null,
          el('h3', { class: 'h4', zh: s.n + '. ' + s.zh, en: s.n + '. ' + s.en }),
          el('p', { class: 'muted small', zh: stepBlurb(s.n).zh, en: stepBlurb(s.n).en }));
      })));
    S.clear(mount).appendChild(box);
  }
  function stat(num, unit, labelZh, labelEn, noteZh, noteEn) {
    return el('div', { class: 'stat' },
      el('p', null, el('span', { class: 'stat-num', text: num }, unit ? el('span', { class: 'stat-unit', text: unit }) : null)),
      el('p', { class: 'stat-label', zh: labelZh, en: labelEn }),
      noteZh ? el('p', { class: 'stat-note', zh: noteZh, en: noteEn }) : null);
  }
  function stepBlurb(n) {
    return [
      { zh: '口頭說明並取得同意、記錄是否錄音與使用的裝置，再填編號、性別、年齡、科系、職業與 App 使用頻率。', en: 'Explain the study and take verbal consent, note whether recording is allowed and which device is used, then fill in the code, gender, age, department, occupation and app usage frequency.' },
      { zh: '四個任務依序在舊版原型上進行，每題記錄秒數、是否完成與備註。', en: 'The four tasks in order on the old prototype, each with its seconds, completed yes/no and a note.' },
      { zh: '受測者針對舊版填一次 SUS，十題都要作答才能繼續。', en: 'The participant fills in SUS for the old version; all ten items are needed to continue.' },
      { zh: '同樣四個任務在新版原型上進行。', en: 'The same four tasks on the new prototype.' },
      { zh: '受測者針對新版填一次 SUS。', en: 'The participant fills in SUS for the new version.' },
      { zh: '兩個 SUS 分數、訪談規則、訪談記錄、任務秒數表，最後存成一列資料。', en: 'Both SUS scores, the interview rule, the interview record, the task times, and finally one saved row.' }
    ][n - 1];
  }

  /* ════════════════════════════════════════════════════════════════════════════════════
     RENDER — the session shell
     ════════════════════════════════════════════════════════════════════════════════════ */
  var clockTick = null;
  function renderShell() {
    document.documentElement.classList.add('kit-active');
    var step = session.step || 1;
    var limit = maxOpenStep();

    var railNum = el('div', { class: 'kit-rail-num', 'aria-hidden': 'true', text: '0' + step });
    var railNow = el('div', { class: 'kit-rail-now' },
      el('p', { class: 'eyebrow', zh: '步驟 ' + step + ' / 6', en: 'Step ' + step + ' of 6' }),
      el('p', { class: 'kit-rail-title', zh: STEPS[step - 1].zh, en: STEPS[step - 1].en }));

    var clockNow = el('span', { class: 'kit-clock-now', text: '00:00' });
    var clockBar = el('span', null);
    var clockProgress = el('div', { class: 'progress' }, clockBar);
    var clockNote = el('p', { class: 'kit-clock-note' });
    var clockBox = el('div', { class: 'kit-clock' },
      el('p', { class: 'eyebrow', zh: '場次時間', en: 'Session clock' }),
      el('div', { class: 'kit-clock-row' }, clockNow, el('span', { class: 'kit-clock-max', text: '/ ' + COURSE.sessionMinutes + ':00' })),
      clockProgress, clockNote);

    var stepsList = el('ol', { class: 'kit-steps' }, STEPS.map(function (s) {
      var done = stepDone(s.n), cur = s.n === step;
      var statusZh = done ? '已完成' : cur ? '進行中' : '尚未開始';
      var statusEn = done ? 'Done' : cur ? 'In progress' : 'Not started';
      var btn = el('button', {
        type: 'button', disabled: s.n > limit && !cur,
        onClick: function () { goStep(s.n); }
      },
        el('span', { class: 'kit-steps-n', text: '0' + s.n }),
        el('span', { class: 'kit-steps-label', zh: s.zh, en: s.en }),
        el('span', { class: 'status ' + (done ? 'status--done' : cur ? 'status--partial' : 'status--todo'), zh: statusZh, en: statusEn }));
      return el('li', { class: (done ? 'is-done ' : '') + (cur ? 'is-current' : '') }, btn);
    }));

    var rail = el('div', { class: 'kit-rail' }, railNum, railNow, clockBox, stepsList);
    var stage = el('div', { class: 'kit-stage' });
    var shell = el('div', { class: 'kit-shell' }, rail, stage);
    S.clear(mount).appendChild(shell);

    if (step === 1) renderStep1(stage);
    else if (step === 2 || step === 4) renderTasks(stage, step === 2 ? 'old' : 'new');
    else if (step === 3 || step === 5) renderSus(stage, step === 3 ? 'old' : 'new');
    else renderSummary(stage);

    S.apply(mount);

    /* the session clock: 25-minute warning, over 30 marked */
    if (clockTick) window.clearInterval(clockTick);
    function tickClock() {
      if (!session) return;
      var ms = (session.saved && session.saved.at ? session.saved.at : Date.now()) - session.startedAt;
      clockNow.textContent = clockText(ms);
      clockBar.style.width = Math.min(100, (ms / MAX_MS) * 100) + '%';
      var over = ms >= MAX_MS, warn = ms >= WARN_MS;
      clockBox.classList.toggle('is-warn', warn && !over);
      clockBox.classList.toggle('is-over', over);
      clockProgress.classList.toggle('is-over', over);
      rail.classList.toggle('is-warn', warn);
      var zh = over ? '已超過 ' + COURSE.sessionMinutes + ' 分鐘的上限，請盡快收尾。' : warn ? '已超過 25 分鐘，請留意剩餘時間。' : '';
      var en = over ? 'Past the ' + COURSE.sessionMinutes + '-minute limit — wrap up.' : warn ? 'Past 25 minutes — keep an eye on the time.' : '';
      if (clockNote.getAttribute('data-zh') !== zh) {
        clockNote.setAttribute('data-zh', zh);
        clockNote.setAttribute('data-en', en);
        S.apply(clockNote);
      }
    }
    tickClock();
    clockTick = window.setInterval(tickClock, 1000);
  }

  function stageHead(zh, en, subZh, subEn) {
    return el('div', { class: 'kit-stage-head' },
      el('p', { class: 'eyebrow', zh: '步驟 ' + session.step + ' / 6', en: 'Step ' + session.step + ' of 6' }),
      el('h2', { tabindex: '-1', zh: zh, en: en }),
      subZh ? el('p', { class: 'muted', zh: subZh, en: subEn }) : null);
  }
  function footRow(backTo, nextNode) {
    return el('div', { class: 'kit-foot' },
      backTo ? el('button', { class: 'btn btn--quiet', type: 'button', zh: '← 回上一步', en: '← Back', onClick: function () { goStep(backTo); } }) : el('span'),
      nextNode || el('span'));
  }
  function problemList(list) {
    if (!list.length) return null;
    return el('ul', { class: 'issue-list' }, list.map(function (p) {
      return el('li', { class: 'is-error' }, el('span', { zh: p.zh, en: p.en }));
    }));
  }

  /* ── step 1 ────────────────────────────────────────────────────────────────────────── */
  function renderStep1(stage) {
    var problems = el('div');
    function bindText(key, control, obj) {
      control.value = text(obj[key]);
      control.addEventListener('input', function () { obj[key] = control.value; saveSession(); });
      return control;
    }

    var consent = el('input', { type: 'checkbox' });
    consent.checked = !!session.pre.consent;
    consent.addEventListener('change', function () { session.pre.consent = consent.checked; saveSession(); });

    function segRadio(name, value, zh, en, current, onPick) {
      var input = el('input', { type: 'radio', name: name, value: value });
      input.checked = current === value;
      input.addEventListener('change', function () { if (input.checked) { onPick(value); saveSession(); } });
      return el('label', null, input, el('span', { zh: zh, en: en }));
    }

    var checks = el('ul', { class: 'kit-checks' },
      el('li', null,
        el('label', { class: 'check' }, consent, el('span', { zh: '已口頭說明研究內容，受測者口頭同意參加', en: 'The study was explained and the participant gave verbal consent' })),
        el('ul', { class: 'kit-points' },
          el('li', { zh: '說明目的、流程、所需時間（30 分鐘以內），以及可以隨時停止。', en: 'Purpose, steps, duration (within 30 minutes), and that they may stop at any time.' }),
          el('li', { zh: '說明資料只以編號記錄，不記姓名或學號。', en: 'Data is kept under a code only, with no name or student number.' }),
          el('li', { zh: '結帳任務使用任務卡上的測試資料，不輸入真實個資。', en: 'The checkout task uses the test details on the card, never real personal data.' }))),
      el('li', null,
        el('p', { class: 'field-label', zh: '錄音', en: 'Recording' }),
        el('div', { class: 'seg', role: 'radiogroup', 'aria-label': t('是否可以錄音', 'Recording allowed') },
          segRadio('rec', 'yes', '可以錄音', 'Allowed', session.pre.recording, function (v) { session.pre.recording = v; }),
          segRadio('rec', 'no', '不錄音', 'Not allowed', session.pre.recording, function (v) { session.pre.recording = v; })),
        el('p', { class: 'field-hint', zh: '錄音檔與逐字稿不經過這個網站，請依受測者同意的方式另外保存。', en: 'Recordings and transcripts never pass through this site; keep them as the participant agreed.' })),
      el('li', null,
        el('p', { class: 'field-label', zh: '受測者使用的裝置', en: 'Device the participant uses' }),
        el('div', { class: 'seg', role: 'radiogroup', 'aria-label': t('裝置', 'Device') },
          segRadio('dev', 'phone', '手機', 'Phone', session.pre.device, function (v) { session.pre.device = v; }),
          segRadio('dev', 'tablet', '平板', 'Tablet', session.pre.device, function (v) { session.pre.device = v; }),
          segRadio('dev', 'laptop', '筆電／桌機', 'Laptop', session.pre.device, function (v) { session.pre.device = v; }))));

    var idInput = el('input', { class: 'input', type: 'text', autocomplete: 'off', spellcheck: 'false', placeholder: nextCode() });
    bindText('id', idInput, session.info);
    var genderSel = el('select', { class: 'select' },
      el('option', { value: '', zh: '請選擇', en: 'Choose' }),
      ['女', '男', '其他', '不透露'].map(function (g, i) {
        return el('option', { value: g, zh: g, en: ['Female', 'Male', 'Other', 'Prefer not to say'][i] });
      }));
    bindText('gender', genderSel, session.info);
    var ageInput = el('input', { class: 'input num', type: 'number', min: '1', max: '120', step: '1', inputmode: 'numeric' });
    bindText('age', ageInput, session.info);
    var deptInput = el('input', { class: 'input', type: 'text', autocomplete: 'off' });
    bindText('department', deptInput, session.info);
    var occInput = el('input', { class: 'input', type: 'text', autocomplete: 'off' });
    bindText('occupation', occInput, session.info);
    var usageSel = el('select', { class: 'select' },
      el('option', { value: '', zh: '請選擇', en: 'Choose' }),
      [['每天', 'Daily'], ['每週', 'Weekly'], ['每月', 'Monthly'], ['很少', 'Rarely'], ['從未', 'Never']].map(function (u) {
        return el('option', { value: u[0], zh: u[0], en: u[1] });
      }));
    bindText('usage', usageSel, session.info);

    var form = el('div', { class: 'form-grid' },
      field('受測者編號', 'Participant code', idInput, '只用編號，絕不要填姓名或學號。建議下一個空編號：' + nextCode() + '。', 'A code only — never a name or a student number. Next free code: ' + nextCode() + '.'),
      field('性別', 'Gender', genderSel),
      field('年齡', 'Age', ageInput, '整數，可留白。', 'A whole number, or blank.'),
      field('科系', 'Department', deptInput),
      field('職業', 'Occupation', occInput),
      field('App 使用頻率', 'App usage frequency', usageSel));

    /* runner mode — chosen once per session */
    var locked = session.modeLocked;
    function modeRow(value, titleZh, titleEn, subZh, subEn) {
      var input = el('input', { type: 'radio', name: 'kit-mode', value: value, disabled: locked });
      input.checked = session.mode === value;
      input.addEventListener('change', function () {
        if (!input.checked) return;
        session.mode = value; settings.mode = value; saveSettings(); saveSession(); render();
      });
      return el('label', { class: 'kit-mode' + (locked ? ' is-locked' : '') + (session.mode === value ? ' is-chosen' : '') },
        input,
        el('span', { class: 'kit-mode-title', zh: titleZh, en: titleEn }),
        el('span', { class: 'kit-mode-sub', zh: subZh, en: subEn }));
    }
    var modes = el('div', { class: 'kit-modes' },
      modeRow('embedded', '這台裝置', 'On this device',
        '原型直接在這一頁裡以手機大小的畫面執行。每個任務開始前會清掉原型的狀態並重新載入，計時由原型回報的事件自動開始與（可偵測的任務）自動停止。受測者看不到計時。',
        'The prototype runs inside this page in a phone-sized frame. Each task resets the prototype and loads it fresh; the timer starts from the prototype’s own events and stops by itself on tasks it can detect. The participant never sees the clock.'),
      modeRow('device', '另一台裝置', 'On another device',
        '受測者在第二支手機上打開原型，這一頁只顯示要輸入的網址與一個大的開始／停止碼錶。無法自動偵測完成，也無法替另一台裝置清除狀態。',
        'The participant opens the prototype on a second phone; this page shows the address to type and a large start/stop stopwatch. Nothing is detected automatically and the kit cannot reset the other device.'));

    var go = el('button', { class: 'btn btn--primary kit-go', type: 'button', zh: '開始計時與任務', en: 'Start the tasks' });
    go.addEventListener('click', function () {
      var list = startProblems();
      S.clear(problems);
      if (list.length) { problems.appendChild(problemList(list)); S.apply(problems); return; }
      session.modeLocked = true;
      session.reached = Math.max(session.reached, 2);
      saveSession();
      goStep(2);
    });

    stage.appendChild(stageHead('同意與基本資料', 'Consent and participant details',
      '先確認口頭同意與錄音，再填受測者資料。場次計時已經開始。',
      'Confirm verbal consent and recording first, then the participant details. The session clock is already running.'));
    stage.appendChild(el('div', { class: 'kit-part' }, el('h3', { zh: '研究者檢查表', en: 'Researcher checklist' }), checks));
    stage.appendChild(el('div', { class: 'kit-part' },
      el('h3', { zh: '受測者資料', en: 'Participant details' }),
      el('p', { class: 'muted small', zh: '只記錄課程要求的欄位：編號、性別、年齡、科系、職業與 App 使用頻率。不要填姓名、學號、電話或電子郵件。', en: 'Only the fields the course asks for: code, gender, age, department, occupation and app usage frequency. No names, student numbers, phone numbers or e-mail addresses.' }),
      form));
    stage.appendChild(el('div', { class: 'kit-part' },
      el('h3', { zh: '計時方式', en: 'Timing mode' }),
      el('p', { class: 'muted small', zh: locked ? '這一場已經選定，無法再更改。' : '整場只能選一次，開始任務後就固定下來。', en: locked ? 'Chosen for this session and no longer changeable.' : 'Chosen once per session and fixed as soon as the tasks begin.' }),
      modes));
    stage.appendChild(problems);
    stage.appendChild(footRow(null, go));
  }

  /* ── steps 2 and 4 ─────────────────────────────────────────────────────────────────── */
  function renderTasks(stage, version) {
    var runs = session.runs[version];
    var current = -1, unconfirmed = -1, i;
    for (i = 0; i < 4; i++) { if (runs[i].sec !== null && !runs[i].confirmed) { unconfirmed = i; break; } }
    for (i = 0; i < 4; i++) { if (runs[i].sec === null) { current = i; break; } }
    var allDone = current < 0 && unconfirmed < 0;

    stage.appendChild(stageHead(
      vZh(version) + ' · 四個任務', vEn(version) + ' · four tasks',
      labZh(version) + '。依序完成四個任務；每題記錄秒數與是否完成。答錯或放棄也算未完成，但時間照樣記錄。',
      labEn(version) + '. Work through the four tasks in order; each records its seconds and completed yes/no. A wrong answer or a give-up counts as “no”, and the time is still recorded.'));

    stage.appendChild(el('ol', { class: 'kit-tasks' }, TASKS.map(function (task, k) {
      var r = runs[k];
      var cls = (r.sec !== null && r.confirmed) ? 'is-done' : ((k === current || k === unconfirmed) ? 'is-now' : 'is-todo');
      return el('li', { class: cls },
        el('span', { class: 'kit-tasks-n', text: String(task.id) }),
        el('span', { class: 'kit-tasks-title', zh: task.title.zh, en: task.title.en }),
        el('span', { class: 'kit-tasks-time num', text: r.sec === null ? '—' : secText(r.sec) + 's' }),
        el('span', { class: 'kit-tasks-meta' },
          r.sec === null
            ? el('span', { zh: k === current ? '進行中' : '尚未開始', en: k === current ? 'In progress' : 'Not started' })
            : el('span', { zh: (r.done ? '完成' : '未完成') + (r.note ? ' · ' + r.note : '') + (r.autoNote ? ' · ' + r.autoNote : ''), en: (r.done ? 'Completed' : 'Not completed') + (r.note ? ' · ' + r.note : '') + (r.autoNote ? ' · ' + r.autoNote : '') })));
    })));

    if (unconfirmed >= 0) {
      stage.appendChild(resultBlock(version, unconfirmed));
    } else if (!allDone) {
      stage.appendChild(taskCard(version, current));
    } else {
      stage.appendChild(el('div', { class: 'callout' },
        el('h3', { class: 'h4', zh: '四個任務都記錄完成了', en: 'All four tasks are recorded' }),
        el('p', { class: 'small muted', zh: '接下來請受測者針對' + vZh(version) + '填一次 SUS 問卷。需要重做某一題也可以。', en: 'Next, the participant fills in one SUS form for this version. A task can still be redone.' })));
      stage.appendChild(el('div', { class: 'kit-part' },
        el('h3', { zh: '重做某一個任務', en: 'Redo a task' }),
        el('div', { class: 'btn-row' }, TASKS.map(function (task, k) {
          return el('button', {
            class: 'btn btn--small', type: 'button',
            zh: '任務 ' + task.id + '：' + task.title.zh, en: 'Task ' + task.id + ': ' + task.title.en,
            onClick: function () { redoTask(version, k); }
          });
        }))));
    }

    var next = el('button', {
      class: 'btn btn--primary', type: 'button', disabled: !allDone,
      zh: '繼續到' + vZh(version) + ' SUS 問卷', en: 'Continue to the ' + (version === 'old' ? 'old' : 'new') + '-version SUS form',
      onClick: function () { goStep(version === 'old' ? 3 : 5); }
    });
    stage.appendChild(footRow(version === 'old' ? 1 : 3, next));
  }

  function redoTask(version, index) {
    confirmBox({
      titleZh: '重做任務 ' + TASKS[index].id + '？', titleEn: 'Redo task ' + TASKS[index].id + '?',
      bodyZh: '原本記錄的 ' + secText(session.runs[version][index].sec) + ' 秒會被新的一次取代。',
      bodyEn: 'The recorded ' + secText(session.runs[version][index].sec) + ' s will be replaced by the new attempt.',
      okZh: '重做', okEn: 'Redo'
    }).then(function (yes) {
      if (!yes) return;
      session.runs[version][index] = blankRun();
      saveSession();
      render();
    });
  }

  /** The card for one task: either the embedded runner or the second-device stopwatch. */
  function taskCard(version, index) {
    var task = taskAt(index);
    var wrap = el('div');
    var card = el('div', { class: 'kit-card' },
      el('p', { class: 'eyebrow', zh: '任務 ' + task.id + ' / 4 · ' + shortVersion(version), en: 'Task ' + task.id + ' of 4 · ' + shortVersion(version) }),
      el('h3', { class: 'kit-card-title', zh: task.title.zh, en: task.title.en }),
      el('p', { class: 'kit-card-scn', zh: task.scenario.zh, en: task.scenario.en }),
      el('p', { class: 'kit-card-hint', zh: '唸出或讓受測者讀這段情境，確認理解後再開始。成功條件：' + task.success.zh, en: 'Read the scenario aloud, check it is understood, then start. Success: ' + task.success.en }),
      task.key === 't3' ? personaLine() : null);

    if (session.mode === 'embedded') {
      card.appendChild(el('div', { class: 'btn-row' },
        el('button', {
          class: 'btn btn--primary kit-stop', type: 'button', zh: '開始', en: 'Start',
          onClick: function () { openRunner(version, index); }
        })));
      card.appendChild(el('p', { class: 'kit-card-hint', zh: '按下開始會清除這個原型在這台裝置上的狀態、重新載入一份乾淨的原型，並在原型就緒時開始計時。受測者只會看到一條窄列（任務名稱、完成、放棄），看不到碼錶。', en: 'Start clears this prototype’s state on this device, loads a fresh copy, and starts the clock when the prototype is ready. The participant sees only a slim bar (task title, 完成, 放棄) and no stopwatch.' }));
      wrap.appendChild(el('div', { class: 'dark' }, card));
    } else {
      wrap.appendChild(el('div', { class: 'dark' }, card));
      var cfg = proto(version);
      var addr = absolute(version === 'old' ? cfg.url + '?reset=1' : cfg.url);
      var urlNode = el('p', { class: 'kit-addr-url mono', text: addr });
      wrap.appendChild(el('div', { class: 'kit-part' },
        el('h3', { zh: '在另一台裝置上開啟', en: 'Open on the other device' }),
        el('div', { class: 'kit-addr' },
          el('p', { class: 'muted small', zh: '請受測者在第二支手機的瀏覽器輸入這個網址（同一個網路），或用其他方式把網址傳過去。', en: 'Ask the participant to type this address into the browser on the second phone (same network), or share it some other way.' }),
          urlNode,
          el('div', { class: 'btn-row' },
            el('button', { class: 'btn btn--small', type: 'button', zh: '複製網址', en: 'Copy the address', onClick: function () { copyText(addr, '已複製網址。', 'Address copied.'); } })),
          el('p', { class: 'field-hint', zh: '這個工具無法清除另一台裝置上的狀態：每個任務開始前，請先在那台裝置上重新整理，並確認購物袋是空的。', en: 'The kit cannot clear state on another device: before each task, reload there and check the bag is empty.' }))));

      var timerNode = el('p', { class: 'timer', text: '00:00.0' });
      var active = session.active && session.active.device && session.active.index === index && session.active.version === version;
      var startBtn = el('button', { class: 'btn btn--primary kit-stop', type: 'button', zh: '開始計時', en: 'Start the clock' });
      var doneBtn = el('button', { class: 'btn kit-stop', type: 'button', zh: '完成', en: 'Done', disabled: !active });
      var giveBtn = el('button', { class: 'btn btn--danger', type: 'button', zh: '放棄', en: 'Give up', disabled: !active });
      startBtn.addEventListener('click', function () {
        startDeviceTimer(version, index, timerNode);
        startBtn.disabled = true; doneBtn.disabled = false; giveBtn.disabled = false;
      });
      doneBtn.addEventListener('click', function () { finishDeviceTask(version, index, true); });
      giveBtn.addEventListener('click', function () {
        confirmBox({ titleZh: '放棄這個任務？', titleEn: 'Give up this task?', bodyZh: '時間仍會記錄，完成欄標為「否」。', bodyEn: 'The time is still recorded and the task is marked “no”.', okZh: '放棄', okEn: 'Give up', danger: true })
          .then(function (yes) { if (yes) finishDeviceTask(version, index, false); });
      });
      if (active) { startBtn.disabled = true; tickDeviceTimer(timerNode); }
      wrap.appendChild(el('div', { class: 'kit-part' },
        el('h3', { zh: '研究者碼錶', en: 'Researcher’s stopwatch' }),
        timerNode,
        el('div', { class: 'btn-row' }, startBtn, doneBtn, giveBtn),
        task.answer ? el('details', { class: 'disclosure' },
          el('summary', { zh: '正確答案（停止計時後再看）', en: 'Expected answer (look only after stopping)' }),
          el('p', { class: 'small', zh: task.answer.zh, en: task.answer.en })) : null));
    }
    return wrap;
  }

  /**
   * After the stop: time, completed yes/no, note — and ONLY here the expected answer, which must
   * never be on screen while the participant is working.
   */
  function resultBlock(version, index) {
    var r = session.runs[version][index];
    var task = taskAt(index);
    var miss = el('p', { class: 'kit-miss' });
    var box = el('div', { class: 'kit-result' });

    box.appendChild(el('p', { class: 'eyebrow', zh: '任務 ' + task.id + ' · ' + vZh(version) + ' · 結果', en: 'Task ' + task.id + ' · ' + vEn(version) + ' · result' }));
    box.appendChild(el('h3', { zh: task.title.zh, en: task.title.en }));
    box.appendChild(el('div', { class: 'kit-result-time' },
      el('span', { class: 'num', text: secText(r.sec) }),
      el('span', { class: 'muted', zh: '秒', en: 'seconds' }),
      r.autoSec !== null && r.autoSec !== undefined
        ? el('span', { class: 'tag tag--teal', zh: '系統偵測 ' + secText(r.autoSec) + ' 秒', en: 'detected at ' + secText(r.autoSec) + ' s' })
        : el('span', { class: 'tag tag--observed', zh: '研究者按下停止', en: 'stopped by the researcher' })));

    /* completed yes / no */
    var choice = el('div', { class: 'kit-choice' },
      el('span', { class: 'field-label', zh: '完成了嗎？', en: 'Completed?' }),
      el('div', { class: 'seg', role: 'radiogroup', 'aria-label': t('是否完成', 'Completed') },
        [[true, '是', 'Yes'], [false, '否', 'No']].map(function (o) {
          var input = el('input', { type: 'radio', name: 'done-' + version + '-' + index });
          input.checked = r.done === o[0];
          input.addEventListener('change', function () {
            if (!input.checked) return;
            r.done = o[0];
            if (o[0]) r.gaveUp = false;
            saveSession();
            miss.setAttribute('data-zh', ''); miss.setAttribute('data-en', ''); S.apply(miss);
          });
          return el('label', null, input, el('span', { zh: o[1], en: o[2] }));
        })));
    box.appendChild(choice);
    box.appendChild(el('p', { class: 'field-hint', zh: '放棄、答錯或做到別的地方都算「否」；時間一樣會記錄下來。', en: 'A give-up, a wrong answer or ending up somewhere else all count as “no”; the time is recorded either way.' }));

    /* what the prototype reported */
    var facts = el('dl', { class: 'kit-facts' });
    function fact(zh, en, valueNode) { facts.appendChild(el('div', null, el('dt', { zh: zh, en: en }), el('dd', null, valueNode))); }
    fact('成功條件', 'Success', el('span', { zh: task.success.zh, en: task.success.en }));
    fact('原型回報', 'Reported by the prototype', r.autoNote
      ? el('span', { text: r.autoNote })
      : el('span', { class: 'muted', zh: session.mode === 'device' ? '另一台裝置模式不會回報事件。' : '沒有收到可辨識的事件。', en: session.mode === 'device' ? 'Nothing is reported in “another device” mode.' : 'No recognisable event arrived.' }));
    box.appendChild(facts);

    /* the expected answer — shown only now, after the stop */
    if (task.answer) {
      box.appendChild(el('div', { class: 'kit-answer' },
        el('p', { class: 'eyebrow', zh: '正確答案（停止後才顯示，請勿讓受測者看到）', en: 'Expected answer (shown only after the stop — keep it off the participant’s screen)' }),
        el('p', { zh: task.answer.zh, en: task.answer.en })));
    }

    /* note */
    var note = el('textarea', { class: 'textarea', rows: '2' });
    note.value = text(r.note);
    note.addEventListener('input', function () { r.note = note.value; saveSession(); });
    box.appendChild(field('備註（選填）', 'Note (optional)', note,
      '受測者說了什麼、卡在哪裡。會寫進資料列的 notes 欄。',
      'What the participant said or where they got stuck. It goes into the row’s notes column.', true));
    box.appendChild(miss);

    var nextBtn = el('button', {
      class: 'btn btn--primary', type: 'button',
      zh: index < 3 ? '記錄並進入下一個任務' : '記錄並完成這個版本',
      en: index < 3 ? 'Record and go to the next task' : 'Record and finish this version'
    });
    nextBtn.addEventListener('click', function () {
      if (r.done === null) {
        miss.setAttribute('data-zh', '請先選擇這個任務是否完成。');
        miss.setAttribute('data-en', 'Choose whether this task was completed.');
        S.apply(miss);
        return;
      }
      r.confirmed = true;
      saveSession();
      render();
      window.scrollTo(0, 0);
    });
    box.appendChild(el('div', { class: 'btn-row' }, nextBtn,
      el('button', {
        class: 'btn btn--quiet', type: 'button', zh: '重做這個任務', en: 'Redo this task',
        onClick: function () { redoTask(version, index); }
      })));
    return box;
  }

  /* ── steps 3 and 5: SUS ────────────────────────────────────────────────────────────── */
  function renderSus(stage, version) {
    var answers = session.sus[version];
    var missFlag = null;
    var countNode = el('p', { class: 'kit-dock-count num' });
    function refreshCount() {
      var n = answers.filter(function (v) { return v !== null; }).length;
      countNode.textContent = n + ' / 10';
    }

    stage.appendChild(stageHead(
      vZh(version) + ' · SUS 問卷', vEn(version) + ' · SUS form',
      '請受測者針對' + labZh(version) + '作答。1 = 非常不同意，5 = 非常同意；十題都要作答。',
      'The participant answers about ' + labEn(version) + '. 1 = strongly disagree, 5 = strongly agree; all ten items are required.'));

    stage.appendChild(el('div', { class: 'callout' },
      el('p', { class: 'small', zh: '系統易用性量表（System Usability Scale, SUS），Brooke（1996）。英文為標準題目（system 改為 App）；中文是本小組的工作翻譯，可在下方「設定」改成小組審定的版本。', en: 'System Usability Scale (SUS), Brooke (1996). The English wording is the standard form with “system” replaced by “app”; the Chinese is this team’s working translation and can be replaced with the team’s approved wording under Settings.' })));

    var list = el('ol', { class: 'kit-sus' }, ST.SUS_ITEMS.map(function (item, i) {
      var words = susText(i);
      var name = 'sus-' + version + '-' + (i + 1);
      var likert = el('div', { class: 'likert', role: 'radiogroup', 'aria-label': t('第 ' + (i + 1) + ' 題，1 到 5', 'Item ' + (i + 1) + ', 1 to 5') },
        [1, 2, 3, 4, 5].map(function (v) {
          var input = el('input', { type: 'radio', name: name, value: String(v), 'aria-label': String(v) });
          input.checked = answers[i] === v;
          input.addEventListener('change', function () {
            if (!input.checked) return;
            answers[i] = v;
            saveSession();
            refreshCount();
            li.classList.remove('is-missing');
            if (missFlag && missFlag.parentNode) { missFlag.parentNode.removeChild(missFlag); missFlag = null; }
          });
          return el('label', { class: 'likert-opt' }, input, el('span', { text: String(v) }));
        }));
      var li = el('li', { id: name },
        el('span', { class: 'kit-sus-n', text: String(i + 1) }),
        el('span', { class: 'kit-sus-text' },
          el('span', { class: 'kit-sus-zh', text: words.zh }),
          el('span', { class: 'kit-sus-en', text: words.en })),
        el('div', { class: 'kit-sus-scale' }, likert,
          el('div', { class: 'likert-ends' },
            el('span', { zh: '非常不同意', en: 'Strongly disagree' }),
            el('span', { zh: '非常同意', en: 'Strongly agree' }))));
      return li;
    }));
    stage.appendChild(list);
    refreshCount();

    stage.appendChild(el('p', { class: 'muted small', zh: '計分（Brooke, 1996）：單數題取「作答 − 1」，雙數題取「5 − 作答」，十題相加（0–40）再乘以 2.5，得到 0–100。分數不是百分比。', en: 'Scoring (Brooke, 1996): odd items contribute answer − 1, even items 5 − answer; the sum (0–40) × 2.5 gives 0–100. The score is not a percentage.' }));

    var next = el('button', { class: 'btn btn--primary btn--small', type: 'button', zh: '完成並繼續', en: 'Done, continue' });
    next.addEventListener('click', function () {
      var missing = [];
      answers.forEach(function (v, i) { if (v === null) missing.push(i); });
      $$('.kit-sus > li', stage).forEach(function (li, i) { li.classList.toggle('is-missing', missing.indexOf(i) >= 0); });
      if (missFlag && missFlag.parentNode) { missFlag.parentNode.removeChild(missFlag); missFlag = null; }
      if (missing.length) {
        var li = $$('.kit-sus > li', stage)[missing[0]];
        missFlag = el('p', { class: 'kit-sus-flag kit-miss', zh: '還有 ' + missing.length + ' 題沒有作答（第 ' + missing.map(function (m) { return m + 1; }).join('、') + ' 題）。十題都作答才能繼續。', en: missing.length + ' item(s) still unanswered (' + missing.map(function (m) { return m + 1; }).join(', ') + '). All ten are needed to continue.' });
        li.appendChild(missFlag);
        S.apply(missFlag);
        li.scrollIntoView({ block: 'center' });
        return;
      }
      goStep(session.step + 1);
    });

    stage.appendChild(footRow(session.step - 1, null));
    stage.appendChild(el('div', { class: 'dock' },
      el('div', { class: 'dock-main' },
        el('p', { class: 'eyebrow', zh: vZh(version) + ' SUS · 已作答', en: vEn(version) + ' SUS · answered' }),
        countNode),
      next));
  }

  /* ── step 6: summary, interview, times, save ───────────────────────────────────────── */
  function renderSummary(stage) {
    var susOld = ST.susScore(session.sus.old);
    var susNew = ST.susScore(session.sus['new']);
    var lower = (susOld === null || susNew === null) ? null : Math.min(susOld, susNew);
    var flag = ST.interviewFlag(lower);
    var interview = session.interview;
    var questions = settings.questions;

    stage.appendChild(stageHead('總結、訪談與儲存', 'Summary, interview and save',
      '確認兩份 SUS 的分數與訪談規則，必要時完成訪談記錄，再把這一場存成一列資料。',
      'Check both SUS scores and the interview rule, record the interview when the rule asks for it, then save this session as one row.'));

    /* the two scores */
    function susStat(score, version) {
      var interp = score === null ? null : ST.susInterpret(score);
      return el('div', { class: 'stat' },
        el('p', null, score === null
          ? el('span', { class: 'stat-num is-empty', text: '—' })
          : el('span', { class: 'stat-num', text: ST.fmt(score, 1) })),
        el('p', { class: 'stat-label', zh: vZh(version) + ' SUS', en: vEn(version) + ' SUS' }),
        el('p', { class: 'stat-note', zh: interp ? '等第 ' + interp.grade + ' · ' + interp.acceptability.zh : 'SUS 未完成', en: interp ? 'Grade ' + interp.grade + ' · ' + interp.acceptability.en : 'SUS incomplete' }));
    }
    stage.appendChild(el('div', { class: 'stats' }, susStat(susOld, 'old'), susStat(susNew, 'new'),
      el('div', { class: 'stat stat--plain' },
        el('p', null, lower === null ? el('span', { class: 'stat-num is-empty', text: '—' }) : el('span', { class: 'stat-num', text: ST.fmt(lower, 1) })),
        el('p', { class: 'stat-label', zh: '兩者中較低的分數', en: 'The lower of the two' }),
        el('p', { class: 'stat-note', zh: '訪談規則用這個分數判斷。', en: 'The interview rule is applied to this score.' }))));

    /* the interview rule, applied visibly */
    var labels = ST.INTERVIEW_LABELS[flag] || ST.INTERVIEW_LABELS.unknown;
    var ruleZh, ruleEn;
    if (flag === 'mandatory') { ruleZh = '必須訪談：較低的分數 ' + ST.fmt(lower, 1) + ' 低於 50。訪談記錄填完之前無法儲存。'; ruleEn = 'Interview required: the lower score, ' + ST.fmt(lower, 1) + ', is under 50. Saving is blocked until the interview is recorded.'; }
    else if (flag === 'invite') { ruleZh = '邀請訪談：較低的分數 ' + ST.fmt(lower, 1) + ' 低於 70。建議訪談，但不強制。'; ruleEn = 'Invite to interview: the lower score, ' + ST.fmt(lower, 1) + ', is under 70. An interview is recommended but not required.'; }
    else if (flag === 'none') { ruleZh = '不需訪談：兩份 SUS 都達到 70 以上。仍可自願記錄訪談。'; ruleEn = 'No interview needed: both SUS scores are 70 or above. An interview may still be recorded.'; }
    else { ruleZh = '兩份 SUS 問卷都填完之後才能套用訪談規則。'; ruleEn = 'The interview rule can only be applied once both SUS forms are complete.'; }
    stage.appendChild(el('div', { class: 'kit-part' },
      el('h3', { zh: '訪談規則', en: 'Interview rule' }),
      el('div', { class: 'kit-rule' },
        el('p', { class: 'kit-rule-flag', zh: labels.zh, en: labels.en }),
        el('p', { class: 'muted small', zh: ruleZh, en: ruleEn }),
        el('p', { class: 'muted small', zh: '課程規定 SUS 低於 70 邀請訪談、低於 50 必須訪談，但沒有說以哪一個版本的分數為準。本工具採用同一位受測者兩個分數中較低的一個，並在報告中註明。', en: 'The course asks for an interview invitation under 70 and a required interview under 50, but does not say which version’s score counts. This kit applies the rule to the LOWER of the participant’s two scores and says so in the report.' }))));

    /* interview form */
    var qNodes = el('ol', { class: 'kit-prompts' }, questions.map(function (q, i) {
      var area = el('textarea', { class: 'textarea', rows: '3' });
      area.value = text(interview.answers[i]);
      area.addEventListener('input', function () { interview.answers[i] = area.value; saveSession(); });
      return el('li', null,
        el('p', { class: 'kit-prompt-q', text: t(q.zh, q.en) }),
        q.topic ? el('p', { class: 'muted small', text: q.topic }) : null,
        area);
    }));
    var notesArea = el('textarea', { class: 'textarea', rows: '3' });
    notesArea.value = text(interview.notes);
    notesArea.addEventListener('input', function () { interview.notes = notesArea.value; saveSession(); });
    var reasonArea = el('textarea', { class: 'textarea', rows: '2' });
    reasonArea.value = text(interview.reason);
    reasonArea.addEventListener('input', function () { interview.reason = reasonArea.value; saveSession(); refreshSave(); });
    $$('textarea', qNodes).forEach(function (a) { a.addEventListener('input', function () { refreshSave(); }); });

    stage.appendChild(el('div', { class: 'kit-part' },
      el('h3', { zh: '訪談記錄', en: 'Interview record' }),
      el('p', { class: 'muted small', zh: '訪談應錄音並另外謄成逐字稿；這裡只放現場的重點筆記。題目可在下方「設定」修改，修改後存在這台裝置。', en: 'The interview should be recorded and transcribed separately; these boxes are for notes taken on the spot. The prompts can be changed under Settings and are kept on this device.' }),
      qNodes,
      field('其他筆記', 'Other notes', notesArea, '觀察到的行為、受測者的原話（請照實記錄，不要改寫）。', 'Observed behaviour and the participant’s own words — recorded as said, never rewritten.', true),
      flag === 'mandatory' ? field('如果無法訪談，請寫下原因', 'If the interview could not happen, record why', reasonArea, '只有在確實無法訪談時才填；填了就可以儲存。', 'Fill this in only when an interview was genuinely impossible; saving is then allowed.', true) : null));

    /* the times, with manual corrections */
    var table = el('table', { class: 'table table--compact kit-times' },
      el('thead', null, el('tr', null,
        el('th', { scope: 'col', zh: '任務', en: 'Task' }),
        el('th', { scope: 'col', class: 'num', zh: '舊版 秒', en: 'Old · sec' }),
        el('th', { scope: 'col', zh: '舊版 完成', en: 'Old · done' }),
        el('th', { scope: 'col', class: 'num', zh: '新版 秒', en: 'New · sec' }),
        el('th', { scope: 'col', zh: '新版 完成', en: 'New · done' }))),
      el('tbody', null, TASKS.map(function (task, k) {
        function secCell(version) {
          var r = session.runs[version][k];
          var input = el('input', { class: 'input num', type: 'number', min: '0', step: '0.1', inputmode: 'decimal' });
          input.value = r.sec === null ? '' : String(r.sec);
          var note = el('span', { class: 'kit-cell-edit' });
          function showNote() {
            var zh = r.edited ? '已手動修正（原為 ' + secText(r.wasSec) + ' 秒）' : (r.autoSec !== null && Math.abs(r.autoSec - (r.sec || 0)) > 0.05 ? '系統偵測 ' + secText(r.autoSec) + ' 秒' : '');
            var en = r.edited ? 'Edited by hand (was ' + secText(r.wasSec) + ' s)' : (r.autoSec !== null && Math.abs(r.autoSec - (r.sec || 0)) > 0.05 ? 'Detected at ' + secText(r.autoSec) + ' s' : '');
            note.setAttribute('data-zh', zh); note.setAttribute('data-en', en); S.apply(note);
          }
          showNote();
          input.addEventListener('change', function () {
            var v = trimmed(input.value);
            var num = v === '' ? null : Number(v);
            if (num !== null && (!isFinite(num) || num <= 0)) { input.setAttribute('aria-invalid', 'true'); return; }
            input.removeAttribute('aria-invalid');
            if (num !== r.sec) {
              if (!r.edited) r.wasSec = r.sec;
              r.edited = true;
              r.sec = num === null ? null : Math.round(num * 10) / 10;
              saveSession();
              showNote();
              refreshSave();
            }
          });
          return el('td', { 'data-label': t(shortVersion(version) + ' 秒', shortVersion(version) + ' sec') },
            el('div', { class: 'kit-cell' }, input, el('span', { class: 'kit-cell-unit', zh: '秒', en: 's' }), note));
        }
        function doneCell(version) {
          var r = session.runs[version][k];
          var sel = el('select', { class: 'select' },
            el('option', { value: '', zh: '—', en: '—' }),
            el('option', { value: 'yes', zh: '完成', en: 'Completed' }),
            el('option', { value: 'no', zh: '未完成', en: 'Not completed' }));
          sel.value = r.done === true ? 'yes' : r.done === false ? 'no' : '';
          var note = el('span', { class: 'kit-cell-edit' });
          sel.addEventListener('change', function () {
            r.done = sel.value === 'yes' ? true : sel.value === 'no' ? false : null;
            r.edited = true;
            if (r.wasSec === null) r.wasSec = r.sec;
            note.setAttribute('data-zh', '已手動修正'); note.setAttribute('data-en', 'Edited by hand'); S.apply(note);
            saveSession(); refreshSave();
          });
          return el('td', { 'data-label': t(shortVersion(version) + ' 完成', shortVersion(version) + ' done') },
            el('div', { class: 'kit-cell' }, sel, note));
        }
        return el('tr', null,
          el('th', { scope: 'row' }, el('span', { zh: task.id + '. ' + task.title.zh, en: task.id + '. ' + task.title.en })),
          secCell('old'), doneCell('old'), secCell('new'), doneCell('new'));
      })));

    stage.appendChild(el('div', { class: 'kit-part' },
      el('h3', { zh: '任務秒數', en: 'Task times' }),
      el('p', { class: 'muted small', zh: '需要更正時可以直接改，每一處更動都會標示「已手動修正」並記下原值。放棄或答錯的任務時間照樣保留。', en: 'Correct a value by typing over it; every change is marked “edited by hand” with the original value. Times for tasks that were given up or answered wrongly are kept.' }),
      el('div', { class: 'table-wrap' }, table),
      el('p', { class: 'table-note', zh: '自動偵測到的時間與第 3 題的結帳結果會寫進資料列的 notes 欄。', en: 'Detected times and the task 3 checkout outcome are written into the row’s notes column.' })));

    /* save */
    var blockReason = el('p', { class: 'kit-block-reason' });
    var saveBtn = el('button', { class: 'btn btn--primary kit-stop', type: 'button', zh: '儲存這一場', en: 'Save this session' });
    var syncBox = el('div');
    function interviewFilled() {
      var answered = questions.every(function (q, i) { return trimmed(interview.answers[i]) !== ''; });
      return answered || trimmed(interview.reason) !== '';
    }
    function saveBlockers() {
      var list = [];
      if (susOld === null) list.push({ zh: '舊版 SUS 還沒填完。', en: 'The old-version SUS form is incomplete.' });
      if (susNew === null) list.push({ zh: '新版 SUS 還沒填完。', en: 'The new-version SUS form is incomplete.' });
      session.runs.old.forEach(function (r, k) { if (r.sec === null) list.push({ zh: '舊版任務 ' + TASKS[k].id + ' 沒有時間。', en: 'Old-version task ' + TASKS[k].id + ' has no time.' }); });
      session.runs['new'].forEach(function (r, k) { if (r.sec === null) list.push({ zh: '新版任務 ' + TASKS[k].id + ' 沒有時間。', en: 'New-version task ' + TASKS[k].id + ' has no time.' }); });
      if (flag === 'mandatory' && !interviewFilled()) {
        list.push({ zh: '較低的 SUS 低於 50，必須訪談：請填完每一題訪談記錄，或在「如果無法訪談」寫下原因。', en: 'The lower SUS is under 50, so an interview is required: fill in every interview prompt, or record why it could not happen.' });
      }
      if (!session.saved && hasId(session.info.id)) list.push({ zh: '編號 ' + trimmed(session.info.id) + ' 已存在這台裝置。', en: 'Code ' + trimmed(session.info.id) + ' already exists on this device.' });
      return list;
    }
    function refreshSave() {
      if (session.saved) {
        saveBtn.disabled = true;
        saveBtn.setAttribute('data-zh', '已儲存');
        saveBtn.setAttribute('data-en', 'Saved');
        S.apply(saveBtn);
        S.clear(blockReason);
        return;
      }
      var list = saveBlockers();
      saveBtn.disabled = list.length > 0;
      S.clear(blockReason);
      if (list.length) {
        blockReason.appendChild(problemList(list));
        S.apply(blockReason);
      }
    }
    saveBtn.addEventListener('click', function () { doSave(false); });

    stage.appendChild(el('div', { class: 'kit-part' },
      el('h3', { zh: '儲存', en: 'Save' }),
      el('div', { class: 'kit-save' },
        el('p', { class: 'muted small', zh: '儲存會先在這台裝置的瀏覽器裡新增一列（欄位與 data-template.csv 完全相同），之後才嘗試送到小組的 Google 試算表。不論網路怎麼樣，資料都已經在這台裝置上。', en: 'Saving first adds one row in this device’s browser (exactly the columns of data-template.csv) and only then tries the team’s Google Sheet. Whatever the network does, the row is already safe on this device.' }),
        blockReason,
        el('div', { class: 'btn-row' }, saveBtn),
        syncBox)));
    refreshSave();

    stage.appendChild(footRow(5, null));

    if (session.saved) {
      var send = sendOnRender;
      sendOnRender = null;
      renderSaved(syncBox, send || {});
    }
  }
  /* set by doSave so that exactly one render actually talks to the Sheet */
  var sendOnRender = null;

  /* ── building and saving the row ───────────────────────────────────────────────────── */
  function buildParticipant() {
    var p = ST.newParticipant(trimmed(session.info.id));
    p.gender = trimmed(session.info.gender);
    var age = trimmed(session.info.age);
    p.age = age === '' ? null : parseInt(age, 10);
    p.department = trimmed(session.info.department);
    p.occupation = trimmed(session.info.occupation);
    p.usage = trimmed(session.info.usage);
    for (var k = 0; k < 4; k++) {
      p.tasks[k].old = { sec: session.runs.old[k].sec, done: session.runs.old[k].done };
      p.tasks[k]['new'] = { sec: session.runs['new'][k].sec, done: session.runs['new'][k].done };
    }
    p.susOldItems = session.sus.old.slice();
    p.susNewItems = session.sus['new'].slice();
    p.notes = buildNotes();
    return ST.finalizeParticipant(p);
  }
  function buildNotes() {
    var bits = [];
    bits.push(t('錄音', 'recording') + ':' + (session.pre.recording === 'yes' ? t('是', 'yes') : t('否', 'no')));
    bits.push(t('裝置', 'device') + ':' + (session.pre.device || '-'));
    bits.push(t('計時', 'timing') + ':' + (session.mode === 'device' ? t('另一台裝置', 'other device') : t('這台裝置', 'this device')));
    ['old', 'new'].forEach(function (v) {
      session.runs[v].forEach(function (r, k) {
        var tag = 't' + TASKS[k].id + (v === 'old' ? t('舊', 'old') : t('新', 'new'));
        var parts = [];
        if (r.autoSec !== null && r.autoSec !== undefined) parts.push(t('偵測 ', 'detected ') + secText(r.autoSec) + 's');
        if (r.autoNote) parts.push(r.autoNote.replace(/^系統偵測：|^Detected: /, ''));
        if (r.gaveUp) parts.push(t('放棄', 'gave up'));
        if (r.edited) parts.push(t('時間經手動修正', 'time edited by hand'));
        if (trimmed(r.note)) parts.push(trimmed(r.note));
        if (parts.length) bits.push(tag + ' ' + parts.join(' / '));
      });
    });
    var out = bits.join('；');
    return out.length > 900 ? out.slice(0, 897) + '…' : out;
  }
  function participantToRow(p) {
    var r = {};
    r.participant_id = p.id;
    r.gender = p.gender;
    r.age = p.age === null ? '' : p.age;
    r.department = p.department;
    r.occupation = p.occupation;
    r.app_usage_frequency = p.usage;
    for (var k = 1; k <= 4; k++) {
      ['old', 'new'].forEach(function (v) {
        var cell = p.tasks[k - 1][v] || {};
        r['t' + k + '_' + v + '_sec'] = cell.sec === null || cell.sec === undefined ? '' : cell.sec;
        r['t' + k + '_' + v + '_done'] = cell.done === true ? 'yes' : cell.done === false ? 'no' : '';
      });
    }
    for (var i = 1; i <= 10; i++) {
      r['sus_old_' + i] = p.susOldItems[i - 1] === null ? '' : p.susOldItems[i - 1];
      r['sus_new_' + i] = p.susNewItems[i - 1] === null ? '' : p.susNewItems[i - 1];
    }
    r.notes = p.notes;
    return r;
  }

  function doSave(replaceRemote) {
    var p = buildParticipant();
    var check = ST.validate([p]);
    if (check.errors.length) {
      clearAlerts();
      alert_('warn', '資料不符合欄位規則，沒有儲存：' + check.errors.map(function (is) { return is.zh; }).join(' '),
        'The row does not satisfy the column rules and was not saved: ' + check.errors.map(function (is) { return is.en; }).join(' '));
      return;
    }
    var row = participantToRow(p);
    var entry = {
      row: row,
      interview: {
        answers: settings.questions.map(function (q, i) { return text(session.interview.answers[i]); }),
        notes: text(session.interview.notes),
        reason: text(session.interview.reason),
        flag: ST.interviewFlag(Math.min(p.susOld === null ? 999 : p.susOld, p.susNew === null ? 999 : p.susNew))
      },
      savedAt: Date.now(),
      sync: { state: 'pending', message: '' }
    };
    if (!session.saved) {
      dataset.entries.push(entry);
      if (!saveData()) {
        dataset.entries.pop();
        clearAlerts();
        alert_('warn',
          '這個瀏覽器無法寫入 localStorage（可能是無痕視窗或空間已滿）。請立刻下載 CSV，否則這一場會遺失。',
          'This browser cannot write to localStorage (a private window, or it is full). Download the CSV now or this session will be lost.');
        return;
      }
      session.saved = { at: Date.now(), index: dataset.entries.length - 1 };
      saveSession();
    } else {
      entry.sync = dataset.entries[session.saved.index].sync || entry.sync;
      dataset.entries[session.saved.index] = entry;
      saveData();
    }
    renderDataSection();
    sendOnRender = { send: true, replace: !!replaceRemote };
    render();
  }

  /* ── the sync report (sent / queued / refused / duplicate) ─────────────────────────── */
  function syncItem(state, titleZh, titleEn, bodyZh, bodyEn, actions) {
    return el('li', { class: 'is-' + state },
      el('p', { class: 'kit-sync-title', zh: titleZh, en: titleEn }),
      bodyZh ? el('p', { class: 'muted small', zh: bodyZh, en: bodyEn }) : null,
      actions && actions.length ? el('div', { class: 'btn-row' }, actions) : null);
  }

  function renderSaved(syncBox, opts) {
    opts = opts || {};
    var replaceRemote = !!opts.replace;
    if (!session || !session.saved) return;
    var entry = dataset.entries[session.saved.index];
    if (!entry) return;
    var list = el('ul', { class: 'kit-sync' });
    list.appendChild(syncItem('ok', '已存在這台裝置', 'Saved on this device',
      '編號 ' + entry.row.participant_id + ' 已寫入這台裝置的資料集（localStorage 的 ' + K_DATA + '）。清除瀏覽資料會一併刪除，請記得下載 CSV。',
      'Code ' + entry.row.participant_id + ' is in this device’s dataset (localStorage key ' + K_DATA + '). Clearing browsing data removes it, so download the CSV.'));
    var pending = el('li');
    list.appendChild(pending);
    var again = el('div', { class: 'btn-row' },
      el('button', { class: 'btn', type: 'button', zh: '開始下一位受測者', en: 'Start the next participant', onClick: function () { finishSession(); } }),
      el('a', { class: 'btn btn--quiet', href: '#data', zh: '看這台裝置已存的資料', en: 'See what is saved here' }));

    S.clear(syncBox);
    syncBox.appendChild(list);
    syncBox.appendChild(again);
    S.apply(syncBox);

    function setPending(node) { S.clear(pending); pending.className = node.className; while (node.firstChild) pending.appendChild(node.firstChild); S.apply(pending); }

    /* Already settled on an earlier render: show what happened, never send the row twice. */
    if (!opts.send && entry.sync && entry.sync.state !== 'pending') {
      var s = entry.sync.state;
      if (s === 'ok') {
        setPending(syncItem('ok', '已送到小組的試算表', 'Sent to the team’s Sheet', '試算表與這台裝置一致。', 'The Sheet and this device agree.'));
      } else if (s === 'wait') {
        queuedView(setPending, entry);
      } else if (s === 'bad' && entry.sync.duplicate) {
        duplicateView(setPending, entry, syncBox);
      } else if (s === 'bad') {
        setPending(syncItem('bad', '試算表拒絕了這一列', 'The Sheet refused this row', text(entry.sync.message), text(entry.sync.message),
          [el('button', { class: 'btn btn--small', type: 'button', zh: '再試一次', en: 'Try again', onClick: function () { renderSaved(syncBox, { send: true }); } })]));
      } else {
        setPending(syncItem('off', '沒有連線到試算表', 'No Google Sheet connected',
          '資料只留在這台裝置。', 'The data stays on this device only.',
          [el('a', { class: 'btn btn--small', href: 'sheets.html', zh: '資料收集設定', en: 'Data collection' })]));
      }
      return;
    }

    var U = window.UXSheets;
    var st = sheetsStatus();
    if (!U || st.key !== 'on') {
      setPending(syncItem('off', '沒有連線到試算表', 'No Google Sheet connected',
        '資料只留在這台裝置。要讓全組看到同一份資料，請在「資料收集設定」接上小組自己的 Google 試算表。',
        'The data stays on this device only. To share one dataset across the team, connect the team’s own Google Sheet under “Data collection”.',
        [el('a', { class: 'btn btn--small', href: 'sheets.html', zh: '資料收集設定', en: 'Data collection' })]));
      entry.sync = { state: 'off', message: t('只存在這台裝置', 'This device only') };
      saveData();
      return;
    }

    setPending(syncItem('wait', '正在送到小組的試算表…', 'Sending to the team’s Sheet…', '', ''));
    entry.sync = { state: 'pending', message: '' };
    var sendOpts = { unique: 'participant_id' };
    if (replaceRemote) sendOpts.mode = 'replace';
    var call;
    try { call = U.append('responses', entry.row, sendOpts); } catch (e) { call = Promise.resolve({ ok: false, error: 'bad-request', message: String(e && e.message || e) }); }
    Promise.resolve(call).then(function (res) {
      res = res || {};
      if (res.ok) {
        entry.sync = { state: 'ok', message: t('已送到試算表', 'Sent to the Sheet'), replaced: !!res.replaced };
        saveData();
        setPending(syncItem('ok', res.replaced ? '已覆寫試算表上的舊資料列' : '已送到小組的試算表',
          res.replaced ? 'The earlier row in the Sheet was replaced' : 'Sent to the team’s Sheet',
          '試算表與這台裝置現在一致。', 'The Sheet and this device now agree.'));
        sendInterview(entry);
        renderDataSection();
        return;
      }
      if (res.queued) {
        entry.sync = { state: 'wait', message: t('在離線佇列中等待', 'Waiting in the offline queue') };
        saveData();
        queuedView(setPending, entry);
        renderDataSection();
        return;
      }
      if (res.error === 'duplicate') {
        entry.sync = { state: 'bad', duplicate: true, message: t('試算表已有這個編號', 'The Sheet already has this code') };
        saveData();
        duplicateView(setPending, entry, syncBox);
        renderDataSection();
        return;
      }
      entry.sync = { state: 'bad', message: text(res.message) || text(res.error) };
      saveData();
      setPending(syncItem('bad', '試算表拒絕了這一列', 'The Sheet refused this row',
        (text(res.message) || text(res.error)) + ' 這一列已經存在這台裝置，可以稍後再試或改用 CSV 匯入。',
        (text(res.message) || text(res.error)) + ' The row is already on this device; retry later or import the CSV instead.',
        [el('button', { class: 'btn btn--small', type: 'button', zh: '再試一次', en: 'Try again', onClick: function () { renderSaved(syncBox, { send: true, replace: replaceRemote }); } }),
        el('a', { class: 'btn btn--small btn--quiet', href: 'sheets.html', zh: '檢查連線設定', en: 'Check the connection' })]));
      renderDataSection();
    });
  }

  function pendingCount() {
    var U = window.UXSheets;
    if (!U || !U.pending) return Promise.resolve(null);
    var p;
    try { p = U.pending(); } catch (e) { return Promise.resolve(null); }
    return Promise.resolve(p).then(function (v) {
      if (typeof v === 'number') return v;
      if (Array.isArray(v)) return v.length;
      if (v && typeof v.count === 'number') return v.count;
      return null;
    }).catch(function () { return null; });
  }

  function queuedView(setPending, entry) {
    pendingCount().then(function (n) {
      var retry = el('button', { class: 'btn btn--small', type: 'button', zh: '重試傳送', en: 'Retry sending' });
      retry.addEventListener('click', function () {
        var U = window.UXSheets;
        if (!U || !U.flush) return;
        retry.disabled = true;
        Promise.resolve(U.flush()).then(function () {
          return pendingCount();
        }).then(function (left) {
          retry.disabled = false;
          if (left === 0) {
            entry.sync = { state: 'ok', message: t('已送到試算表', 'Sent to the Sheet') };
            saveData();
            setPending(syncItem('ok', '離線佇列已送出', 'The offline queue went through', '', ''));
            sendInterview(entry);
            renderDataSection();
          } else {
            toast('仍有 ' + (left === null ? '' : left + ' 筆') + '資料在等待傳送。', 'Still ' + (left === null ? 'items' : left + ' item(s)') + ' waiting to be sent.');
            queuedView(setPending, entry);
          }
        });
      });
      setPending(syncItem('wait', '已放進離線佇列', 'Queued while offline',
        '目前連不上試算表，這一列（' + (n === null ? '佇列中' : '佇列中共 ' + n + ' 筆') + '）會在下次連線時送出。資料已經存在這台裝置。',
        'The Sheet cannot be reached right now; this row (' + (n === null ? 'in the queue' : n + ' item(s) in the queue') + ') will go out on the next connection. The row is already saved on this device.',
        [retry]));
    });
  }

  function duplicateView(setPending, entry, syncBox) {
    var changeInput = el('input', { class: 'input', type: 'text', value: entry.row.participant_id });
    var changeBtn = el('button', { class: 'btn btn--small', type: 'button', zh: '改用新編號再送一次', en: 'Use the new code and send again' });
    changeBtn.addEventListener('click', function () {
      var v = trimmed(changeInput.value);
      if (!v) return;
      if (hasId(v) && v.toUpperCase() !== trimmed(entry.row.participant_id).toUpperCase()) {
        toast('這個編號在這台裝置上已經有人用了。', 'That code is already used on this device.');
        return;
      }
      session.info.id = v;
      entry.row.participant_id = v;
      saveData(); saveSession();
      renderDataSection();
      renderSaved(syncBox, { send: true });
    });
    var replaceBtn = el('button', { class: 'btn btn--small btn--danger', type: 'button', zh: '確定要覆寫舊資料列', en: 'Replace the earlier row' });
    replaceBtn.addEventListener('click', function () {
      confirmBox({
        titleZh: '覆寫試算表上的 ' + entry.row.participant_id + '？',
        titleEn: 'Replace ' + entry.row.participant_id + ' in the Sheet?',
        bodyZh: '試算表上原本那一列會被這一場的資料取代，無法復原。只有在確定先前那一列是錯的時候才這樣做。',
        bodyEn: 'The existing row in the Sheet will be replaced by this session and cannot be recovered. Do this only if the earlier row is known to be wrong.',
        okZh: '覆寫', okEn: 'Replace', danger: true
      }).then(function (yes) { if (yes) renderSaved(syncBox, { send: true, replace: true }); });
    });
    setPending(syncItem('bad', '試算表上已經有這個編號', 'The Sheet already has this code',
      '課程規定每位受測者只參加一次，所以同一個編號不能有兩列。如果這是新的受測者，請改一個沒用過的編號；如果先前那一列是錯的，可以明確確認後覆寫。這一場已經存在這台裝置，不會因此遺失。',
      'The course rule is that each participant takes part only once, so one code cannot have two rows. If this is a new participant, change the code; if the earlier row is wrong, you can replace it after an explicit confirmation. This session is already saved on this device either way.',
      [changeInput, changeBtn, replaceBtn]));
  }

  function sendInterview(entry) {
    var U = window.UXSheets;
    if (!U || sheetsStatus().key !== 'on') return;
    var iv = entry.interview || {};
    var any = (iv.answers || []).some(function (a) { return trimmed(a) !== ''; }) || trimmed(iv.notes) !== '' || trimmed(iv.reason) !== '';
    if (!any) return;
    var rec = {
      participant_id: entry.row.participant_id,
      sus_old: ST.susScore(susItemsFromRow(entry.row, 'old')),
      sus_new: ST.susScore(susItemsFromRow(entry.row, 'new')),
      interview_rule: iv.flag || ''
    };
    (iv.answers || []).forEach(function (a, i) { rec['q' + (i + 1)] = text(a); });
    rec.notes = [text(iv.notes), trimmed(iv.reason) ? t('無法訪談的原因：', 'Could not interview: ') + iv.reason : ''].filter(Boolean).join(' / ');
    try {
      Promise.resolve(U.append('interviews', rec, { unique: 'participant_id', mode: 'replace' })).then(function (res) {
        if (res && res.ok) toast('訪談記錄也送到試算表了。', 'The interview record was sent to the Sheet too.');
      });
    } catch (e) { /* the row is already safe on this device */ }
  }
  function susItemsFromRow(row, version) {
    var a = [], i;
    for (i = 1; i <= 10; i++) {
      var v = row['sus_' + version + '_' + i];
      a.push(v === '' || v === null || v === undefined ? null : Number(v));
    }
    return a;
  }

  function finishSession() {
    closeRunner();
    stopDeviceTimer();
    dropSession();
    clearAlerts();
    render();
    window.scrollTo(0, 0);
  }

  /* ════════════════════════════════════════════════════════════════════════════════════
     SAVED PARTICIPANTS, EXPORT, IMPORT  (#kit-data)
     ════════════════════════════════════════════════════════════════════════════════════ */
  var lastDeleted = null;

  function csvCell(v) {
    if (v === null || v === undefined) return '';
    var s = String(v);
    return /[",;\t\r\n]/.test(s) || /^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function rowsText(delimiter, withHeader) {
    var lines = [];
    if (withHeader) lines.push(COLUMNS.join(delimiter));
    dataset.entries.forEach(function (e) {
      lines.push(COLUMNS.map(function (c) {
        var v = e.row[c];
        return delimiter === '\t' ? String(v === null || v === undefined ? '' : v).replace(/[\t\r\n]+/g, ' ') : csvCell(v);
      }).join(delimiter));
    });
    return lines.join(delimiter === '\t' ? '\n' : '\r\n');
  }
  function csvText() { return '﻿' + rowsText(',', true) + '\r\n'; }

  function copyText(txt, zh, en) {
    function fallback() {
      var ta = el('textarea', { style: { position: 'fixed', left: '-9999px' } });
      ta.value = txt;
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      if (ok) toast(zh, en); else toast('這個瀏覽器不允許自動複製，請手動選取。', 'This browser would not copy automatically; select the text by hand.');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { toast(zh, en); }, fallback);
    } else fallback();
  }

  function renderDataSection() {
    var host = document.getElementById('kit-data');
    if (!host) return;
    S.clear(host);

    var tools = el('div', { class: 'kit-tools' });

    if (!dataset.entries.length) {
      tools.appendChild(el('div', { class: 'callout' },
        el('p', { class: 'small', zh: '這台裝置還沒有存任何受測者。完成一場之後就會出現在這裡。', en: 'No participants are saved on this device yet. A finished session appears here.' })));
    } else {
      var list = el('ul', { class: 'kit-saved-list' }, dataset.entries.map(function (e, i) {
        var so = ST.susScore(susItemsFromRow(e.row, 'old'));
        var sn = ST.susScore(susItemsFromRow(e.row, 'new'));
        var sync = e.sync || { state: 'off', message: '' };
        var del = el('button', { class: 'btn btn--small btn--danger', type: 'button', zh: '刪除', en: 'Delete' });
        del.addEventListener('click', function () {
          confirmBox({
            titleZh: '刪除 ' + e.row.participant_id + '？', titleEn: 'Delete ' + e.row.participant_id + '?',
            bodyZh: '只會從這台裝置刪除。已經送到試算表的資料不會跟著刪除。',
            bodyEn: 'Deleted from this device only. A row already sent to the Sheet is not removed there.',
            okZh: '刪除', okEn: 'Delete', danger: true
          }).then(function (yes) {
            if (!yes) return;
            lastDeleted = { entry: e, index: i };
            dataset.entries.splice(i, 1);
            saveData();
            if (session && session.saved && session.saved.index >= i) session.saved = null;
            renderDataSection();
          });
        });
        return el('li', null,
          el('div', { class: 'kit-saved-head' },
            el('span', { class: 'kit-saved-code', text: e.row.participant_id }),
            el('span', { class: 'kit-saved-sus' },
              el('span', { zh: '舊 ', en: 'old ' }), el('b', { text: so === null ? '—' : ST.fmt(so, 1) }),
              ' · ', el('span', { zh: '新 ', en: 'new ' }), el('b', { text: sn === null ? '—' : ST.fmt(sn, 1) }))),
          el('p', { class: 'muted small', text: [e.row.gender, e.row.age, e.row.department, e.row.occupation, e.row.app_usage_frequency].filter(function (x) { return trimmed(x) !== ''; }).join(' · ') }),
          el('div', { class: 'row row--between' },
            el('span', { class: 'kit-dot is-' + (sync.state === 'ok' ? 'ok' : sync.state === 'wait' ? 'wait' : sync.state === 'bad' ? 'bad' : 'off'), text: text(sync.message) || t('只存在這台裝置', 'This device only') }),
            del));
      }));
      tools.appendChild(list);
    }

    if (lastDeleted) {
      var undo = el('div', { class: 'kit-undo' },
        el('span', { zh: '已刪除 ' + lastDeleted.entry.row.participant_id + '。', en: 'Deleted ' + lastDeleted.entry.row.participant_id + '.' }),
        el('button', {
          class: 'btn btn--small', type: 'button', zh: '復原', en: 'Undo',
          onClick: function () {
            dataset.entries.splice(Math.min(lastDeleted.index, dataset.entries.length), 0, lastDeleted.entry);
            lastDeleted = null;
            saveData();
            renderDataSection();
          }
        }));
      tools.appendChild(undo);
    }

    var headerToggle = el('input', { type: 'checkbox' });
    headerToggle.checked = true;
    tools.appendChild(el('div', null,
      el('p', { class: 'eyebrow', zh: '匯出', en: 'Export' }),
      el('div', { class: 'btn-row mt-1' },
        el('button', {
          class: 'btn', type: 'button', zh: '下載 CSV', en: 'Download CSV',
          onClick: function () {
            if (!dataset.entries.length) { toast('還沒有資料可以下載。', 'There is nothing to download yet.'); return; }
            S.download('watsons-usability-' + new Date().toISOString().slice(0, 10) + '.csv', csvText());
          }
        }),
        el('button', {
          class: 'btn', type: 'button', zh: '複製到 Google 試算表', en: 'Copy for Google Sheets',
          onClick: function () {
            if (!dataset.entries.length) { toast('還沒有資料可以複製。', 'There is nothing to copy yet.'); return; }
            copyText(rowsText('\t', headerToggle.checked), '已複製，可直接貼到試算表。', 'Copied — paste straight into the Sheet.');
          }
        })),
      el('label', { class: 'check mt-1' }, headerToggle, el('span', { zh: '複製時包含標題列', en: 'Include the header row when copying' })),
      el('p', { class: 'field-hint', zh: 'CSV 含 UTF-8 BOM，Excel 開啟時中文不會變亂碼。「複製」用 Tab 分隔，貼進試算表會自動分欄。', en: 'The CSV carries a UTF-8 BOM so Excel shows the Chinese correctly. “Copy” uses tabs, which Google Sheets splits into columns on paste.' })));

    /* import */
    var fileInput = el('input', { type: 'file', accept: '.csv,.tsv,.txt,text/csv', style: { display: 'none' } });
    var report = el('div');
    function handleFile(file) {
      if (!file) return;
      S.readFile(file).then(function (txt) { importText(txt, report); }, function () {
        S.clear(report);
        report.appendChild(el('p', { class: 'kit-miss', zh: '讀不到這個檔案。', en: 'That file could not be read.' }));
        S.apply(report);
      });
    }
    fileInput.addEventListener('change', function () { handleFile(fileInput.files && fileInput.files[0]); fileInput.value = ''; });
    var zone = el('div', { class: 'dropzone' },
      el('p', { class: 'h4', zh: '匯入 CSV／TSV', en: 'Import CSV or TSV' }),
      el('p', { class: 'muted small', zh: '把別台裝置匯出的檔案拖進來或選擇檔案；資料會合併進這台裝置。編號重複的列會被拒絕，不會覆蓋既有資料。', en: 'Drop or choose a file exported from another device; the rows are merged into this device. Rows whose participant code already exists are rejected, never overwritten.' }),
      el('button', { class: 'btn btn--small', type: 'button', zh: '選擇檔案', en: 'Choose a file', onClick: function () { fileInput.click(); } }),
      fileInput, report);
    ['dragenter', 'dragover'].forEach(function (ev) {
      zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.add('is-over'); });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.remove('is-over'); });
    });
    zone.addEventListener('drop', function (e) {
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
    });
    var paste = el('textarea', { class: 'textarea kit-paste', 'data-zh-placeholder': '也可以直接把試算表的內容貼在這裡（含標題列）…', 'data-en-placeholder': 'Or paste the Sheet’s contents here (with the header row)…' });
    tools.appendChild(el('div', null,
      el('p', { class: 'eyebrow', zh: '匯入', en: 'Import' }),
      el('div', { class: 'mt-1' }, zone),
      el('div', { class: 'mt-2' }, paste,
        el('div', { class: 'btn-row mt-1' },
          el('button', {
            class: 'btn btn--small', type: 'button', zh: '匯入貼上的內容', en: 'Import the pasted text',
            onClick: function () { importText(paste.value, report); paste.value = ''; }
          })))));

    tools.appendChild(el('p', { class: 'field-hint', zh: '這台裝置的資料集存在 localStorage 的 ' + K_DATA + '；進行中的場次存在 ' + K_SESSION + '；這一頁的設定存在 ' + K_SETTINGS + '。', en: 'This device’s dataset lives in localStorage under ' + K_DATA + '; the session in progress under ' + K_SESSION + '; this page’s settings under ' + K_SETTINGS + '.' }));

    host.appendChild(tools);
    S.apply(host);
  }

  function importText(txt, report) {
    S.clear(report);
    if (!trimmed(txt)) { report.appendChild(el('p', { class: 'kit-miss', zh: '沒有內容可以匯入。', en: 'Nothing to import.' })); S.apply(report); return; }
    var res = ST.parseCSV(txt);
    var added = 0, rejected = [];
    res.participants.forEach(function (p) {
      var id = trimmed(p.id);
      if (!id) return;
      if (hasId(id)) { rejected.push(id); return; }
      dataset.entries.push({
        row: participantToRow(p),
        interview: null,
        savedAt: Date.now(),
        sync: { state: 'off', message: t('由匯入而來', 'Imported') }
      });
      added++;
    });
    if (added) saveData();
    var lines = el('ul', { class: 'issue-list' });
    lines.appendChild(el('li', null, el('span', { zh: '匯入了 ' + added + ' 位受測者。', en: 'Imported ' + added + ' participant(s).' })));
    if (rejected.length) {
      lines.appendChild(el('li', { class: 'is-warning' }, el('span', {
        zh: '拒絕 ' + rejected.length + ' 列，編號已經存在：' + rejected.join('、') + '。每位受測者只能有一列。',
        en: 'Rejected ' + rejected.length + ' row(s) whose code already exists: ' + rejected.join(', ') + '. Each participant has one row only.'
      })));
    }
    res.issues.slice(0, 12).forEach(function (is) {
      lines.appendChild(el('li', { class: is.severity === 'error' ? 'is-error' : 'is-warning' },
        el('span', { zh: '第 ' + is.row + ' 列：' + is.zh, en: 'Line ' + is.row + ': ' + is.en })));
    });
    report.appendChild(lines);
    S.apply(report);
    if (added) renderDataSection();
  }

  /* ════════════════════════════════════════════════════════════════════════════════════
     THE INSTRUMENT  (#kit-questionnaire)
     ════════════════════════════════════════════════════════════════════════════════════ */
  function renderQuestionnaire() {
    var host = document.getElementById('kit-questionnaire');
    if (!host) return;
    S.clear(host);
    var box = el('div', { class: 'stack' });

    box.appendChild(el('h3', { class: 'h4', zh: '系統易用性量表（SUS）· 10 題 · 1–5', en: 'System Usability Scale (SUS) · 10 items · 1–5' }));
    box.appendChild(el('p', { class: 'muted small', zh: '量表出自 Brooke, J. (1996). SUS: A “quick and dirty” usability scale. 中文題目是本小組的工作翻譯，不是官方中文版；可在下方「設定」改成小組審定的用語。每個版本各填一次：先舊版，再新版。', en: 'The instrument is Brooke, J. (1996). SUS: A “quick and dirty” usability scale. The Chinese wording is this team’s working translation, not an official Chinese edition; it can be replaced under Settings. One form per version: the old version first, then the new one.' }));
    box.appendChild(el('ol', { class: 'kit-q-list' }, ST.SUS_ITEMS.map(function (item, i) {
      var words = susText(i);
      return el('li', null,
        el('span', { class: 'kit-q-n', text: String(i + 1) }),
        el('div', { class: 'kit-q-text' },
          el('p', { class: 'kit-q-zh', text: words.zh }),
          el('p', { class: 'kit-q-en', text: words.en })),
        el('div', { class: 'kit-q-scale', 'aria-hidden': 'true' },
          [1, 2, 3, 4, 5].map(function (n) { return el('span', { text: String(n) }); })));
    })));
    box.appendChild(el('p', { class: 'muted small', zh: '計分：單數題「作答 − 1」，雙數題「5 − 作答」，十題相加後乘以 2.5，得到 0–100 分（不是百分比）。', en: 'Scoring: odd items answer − 1, even items 5 − answer; the sum × 2.5 gives 0–100 (not a percentage).' }));

    box.appendChild(el('h3', { class: 'h4 mt-3', zh: '訪談規則', en: 'Interview rule' }));
    box.appendChild(el('ul', { class: 'ruled ruled--tight' },
      el('li', null, el('p', null, el('span', { zh: 'SUS 低於 70：邀請受測者接受訪談。', en: 'SUS under 70: invite the participant to an interview.' }))),
      el('li', null, el('p', null, el('span', { zh: 'SUS 低於 50：必須訪談；在這個工具裡，訪談記錄填完（或寫下無法訪談的原因）之前無法儲存。', en: 'SUS under 50: an interview is required; in this kit the session cannot be saved until the interview is recorded, or a reason why it could not happen is given.' }))),
      el('li', null, el('p', null, el('span', { zh: '以同一位受測者兩個分數中「較低」的一個為準，並在報告中註明這個判斷方式。', en: 'The rule is applied to the LOWER of the participant’s two scores, and the report says so.' })))));

    box.appendChild(el('h3', { class: 'h4 mt-3', zh: '訪談題目', en: 'Interview prompts' }));
    box.appendChild(el('p', { class: 'muted small', zh: '課程要求 3–5 題，涵蓋易用性、效率、視覺設計與整體經驗，並且錄音、謄成逐字稿。', en: 'The course asks for 3–5 prompts covering usability, efficiency, visual design and the overall experience, recorded and transcribed.' }));
    box.appendChild(el('ol', { class: 'kit-q-list' }, settings.questions.map(function (q, i) {
      return el('li', null,
        el('span', { class: 'kit-q-n', text: String(i + 1) }),
        el('div', { class: 'kit-q-text' },
          el('p', { class: 'kit-q-zh', text: q.zh }),
          el('p', { class: 'kit-q-en', text: q.en })));
    })));

    host.appendChild(box);
    S.apply(host);
  }

  /* ════════════════════════════════════════════════════════════════════════════════════
     SETTINGS  (#kit-settings)
     ════════════════════════════════════════════════════════════════════════════════════ */
  function renderSettings() {
    var host = document.getElementById('kit-settings');
    if (!host) return;
    S.clear(host);
    var box = el('div', { class: 'stack--lg stack' });

    /* mode */
    var seg = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': t('預設計時方式', 'Default timing mode') },
      [['embedded', '這台裝置', 'This device'], ['device', '另一台裝置', 'Another device']].map(function (m) {
        var input = el('input', { type: 'radio', name: 'kit-set-mode' });
        input.checked = settings.mode === m[0];
        input.addEventListener('change', function () { if (input.checked) { settings.mode = m[0]; saveSettings(); if (session && !session.modeLocked) { session.mode = m[0]; saveSession(); render(); } } });
        return el('label', null, input, el('span', { zh: m[1], en: m[2] }));
      }));
    box.appendChild(el('div', null,
      el('h3', { class: 'h4', zh: '預設計時方式', en: 'Default timing mode' }),
      el('p', { class: 'muted small', zh: '新場次的預設值。場次開始後就不能再改。', en: 'The default for a new session. It cannot be changed once a session has begun.' }),
      el('div', { class: 'mt-1' }, seg)));

    /* SUS wording */
    var susList = el('ul', { class: 'kit-wording' }, ST.SUS_ITEMS.map(function (item, i) {
      var zhA = el('textarea', { class: 'textarea', rows: '2', 'aria-label': t('第 ' + (i + 1) + ' 題中文', 'Item ' + (i + 1) + ' Chinese') });
      var enA = el('textarea', { class: 'textarea', rows: '2', 'aria-label': t('第 ' + (i + 1) + ' 題英文', 'Item ' + (i + 1) + ' English') });
      zhA.value = settings.sus[i].zh;
      enA.value = settings.sus[i].en;
      zhA.addEventListener('input', function () { settings.sus[i].zh = zhA.value; saveSettings(); });
      enA.addEventListener('input', function () { settings.sus[i].en = enA.value; saveSettings(); });
      return el('li', null,
        el('span', { class: 'kit-wording-n', text: String(i + 1) }),
        el('div', { class: 'kit-wording-fields' }, zhA, enA));
    }));
    box.appendChild(el('div', null,
      el('h3', { class: 'h4', zh: 'SUS 題目用語', en: 'SUS wording' }),
      el('p', { class: 'muted small', zh: '若小組採用自己審定的中文翻譯，請在這裡換掉。題目順序與正負向不可更動，否則計分會錯。改動只存在這台裝置：全組請使用同一套用語。', en: 'Replace the wording here if the team uses its own approved translation. Do not change the order or the positive/negative pattern or the scoring breaks. Changes stay on this device, so keep every device the same.' }),
      el('div', { class: 'mt-1' }, susList),
      el('div', { class: 'btn-row mt-1' },
        el('button', {
          class: 'btn btn--small', type: 'button', zh: '恢復預設題目', en: 'Restore the default wording',
          onClick: function () { settings.sus = defaultSus(); saveSettings(); renderSettings(); renderQuestionnaire(); render(); }
        }))));

    /* interview prompts */
    var qList = el('ul', { class: 'kit-wording' }, settings.questions.map(function (q, i) {
      var zhA = el('textarea', { class: 'textarea', rows: '2', 'aria-label': t('訪談題目 ' + (i + 1) + ' 中文', 'Prompt ' + (i + 1) + ' Chinese') });
      var enA = el('textarea', { class: 'textarea', rows: '2', 'aria-label': t('訪談題目 ' + (i + 1) + ' 英文', 'Prompt ' + (i + 1) + ' English') });
      zhA.value = q.zh; enA.value = q.en;
      zhA.addEventListener('input', function () { q.zh = zhA.value; saveSettings(); });
      enA.addEventListener('input', function () { q.en = enA.value; saveSettings(); });
      var del = el('button', {
        class: 'btn btn--small btn--quiet', type: 'button', zh: '刪除這一題', en: 'Remove this prompt',
        onClick: function () {
          if (settings.questions.length <= 3) { toast('課程要求至少 3 題訪談題目。', 'The course asks for at least 3 prompts.'); return; }
          settings.questions.splice(i, 1); saveSettings(); renderSettings(); renderQuestionnaire(); render();
        }
      });
      return el('li', null,
        el('span', { class: 'kit-wording-n', text: String(i + 1) }),
        el('div', { class: 'kit-wording-fields' }, zhA, enA, el('div', { class: 'btn-row' }, del)));
    }));
    box.appendChild(el('div', null,
      el('h3', { class: 'h4', zh: '訪談題目', en: 'Interview prompts' }),
      el('p', { class: 'muted small', zh: '課程要求 3–5 題。改動存在這台裝置，並且會用在上方的訪談記錄與下載的資料裡。', en: 'The course asks for 3–5 prompts. Changes stay on this device and are used by the interview record above.' }),
      el('div', { class: 'mt-1' }, qList),
      el('div', { class: 'btn-row mt-1' },
        el('button', {
          class: 'btn btn--small', type: 'button', zh: '新增一題', en: 'Add a prompt',
          onClick: function () {
            if (settings.questions.length >= 5) { toast('課程建議最多 5 題。', 'The course suggests at most 5 prompts.'); return; }
            settings.questions.push({ topic: '', zh: '', en: '' }); saveSettings(); renderSettings(); renderQuestionnaire(); render();
          }
        }),
        el('button', {
          class: 'btn btn--small btn--quiet', type: 'button', zh: '恢復預設題目', en: 'Restore the default prompts',
          onClick: function () { settings.questions = defaultQuestions(); saveSettings(); renderSettings(); renderQuestionnaire(); render(); }
        }))));

    /* connection */
    var st = sheetsStatus();
    var statusNode = el('p', { class: 'kit-dot is-' + (st.key === 'on' ? 'ok' : 'off'), zh: st.zh, en: st.en });
    var testBtn = el('button', { class: 'btn btn--small', type: 'button', zh: '測試連線', en: 'Test the connection' });
    testBtn.addEventListener('click', function () {
      var U = window.UXSheets;
      if (!U || !U.ping) { toast('這台裝置還沒有載入試算表連線程式。', 'The Sheets client is not loaded on this device.'); return; }
      testBtn.disabled = true;
      Promise.resolve(U.ping()).then(function (res) {
        testBtn.disabled = false;
        if (res && res.ok) toast('連線正常。', 'The connection works.');
        else toast(text(res && res.message) || t('連不上試算表。', 'The Sheet could not be reached.'), text(res && res.message) || 'The Sheet could not be reached.');
      }).catch(function () { testBtn.disabled = false; });
    });
    box.appendChild(el('div', null,
      el('h3', { class: 'h4', zh: '資料收集連線', en: 'Data collection' }),
      statusNode,
      el('p', { class: 'muted small', zh: '位址與金鑰在「資料收集設定」頁設定，並且只存在這台裝置。沒有連線時，這個工具仍然完整可用：資料存在瀏覽器裡，可以下載 CSV 或複製到試算表。', en: 'The address and key are set on the “Data collection” page and stay on this device. With no connection the kit still works in full: rows live in the browser and can be downloaded as CSV or copied into a Sheet.' }),
      el('div', { class: 'btn-row mt-1' },
        el('a', { class: 'btn btn--small', href: 'sheets.html', zh: '開啟資料收集設定', en: 'Open data collection settings' }),
        testBtn)));

    host.appendChild(box);
    S.apply(host);
  }

  /* ════════════════════════════════════════════════════════════════════════════════════
     BOOT
     ════════════════════════════════════════════════════════════════════════════════════ */
  function render() {
    if (session) renderShell(); else renderStart();
  }

  function recoverRun() {
    if (!session || !session.active) return;
    var a = session.active;
    var task = taskAt(a.index);
    if (!task) { session.active = null; saveSession(); return; }
    if (a.device) {
      // the researcher's own stopwatch: it kept its start time, so it simply carries on
      alert_('warn',
        '頁面重新載入過：任務 ' + task.id + '（' + shortVersion(a.version) + '）的碼錶仍在計時。',
        'The page was reloaded: the stopwatch for task ' + task.id + ' (' + shortVersion(a.version) + ') is still running.');
      return;
    }
    var elapsed = a.startedAt ? Math.round((Date.now() - a.startedAt) / 100) / 10 : null;
    var resumeBtn = el('button', {
      class: 'btn btn--small', type: 'button', zh: '回到任務（計時繼續）', en: 'Back to the task (clock continues)',
      onClick: function () { clearAlerts(); openRunner(a.version, a.index, a); }
    });
    var stopBtn = el('button', {
      class: 'btn btn--small', type: 'button',
      zh: '停止並記錄 ' + (elapsed === null ? '—' : elapsed.toFixed(1)) + ' 秒',
      en: 'Stop and record ' + (elapsed === null ? '—' : elapsed.toFixed(1)) + ' s',
      onClick: function () {
        var rec = session.runs[a.version][a.index];
        rec.sec = elapsed;
        rec.done = false;
        rec.gaveUp = true;
        rec.autoSec = a.autoSec === undefined ? null : a.autoSec;
        rec.autoNote = text(a.autoNote);
        session.active = null;
        saveSession();
        clearAlerts();
        render();
      }
    });
    var redoBtn = el('button', {
      class: 'btn btn--small btn--quiet', type: 'button', zh: '重做這個任務', en: 'Redo this task',
      onClick: function () { session.active = null; session.runs[a.version][a.index] = blankRun(); saveSession(); clearAlerts(); render(); }
    });
    alert_('warn',
      '頁面在任務 ' + task.id + '（' + shortVersion(a.version) + '）進行中重新載入。原型的畫面已經不見了，但場次與計時都還在（目前 ' + (elapsed === null ? '—' : elapsed.toFixed(1)) + ' 秒）。',
      'The page was reloaded while task ' + task.id + ' (' + shortVersion(a.version) + ') was running. The prototype’s screen is gone, but the session and the clock are intact (' + (elapsed === null ? '—' : elapsed.toFixed(1)) + ' s so far).',
      [resumeBtn, stopBtn, redoBtn]);
  }

  S.ready(function () {
    renderQuestionnaire();
    renderSettings();
    renderDataSection();
    render();
    recoverRun();
    S.onLang(function () {
      renderQuestionnaire();
      renderSettings();
      renderDataSection();
      if (!run) render();
    });
  });

  // handy for the QA scripts in tools/qa/ (and for a researcher debugging a session)
  window.UXKit = {
    keys: { data: K_DATA, session: K_SESSION, settings: K_SETTINGS },
    session: function () { return session; },
    dataset: function () { return dataset; },
    csv: csvText,
    render: render
  };
})();
