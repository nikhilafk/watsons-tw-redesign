/*!
 * results.js — builds the usability testing report on results.html.
 *
 * NOTHING HERE INVENTS DATA. Every figure on the page is computed by
 * window.UXStats (assets/stats.js) from one of these sources, chosen by the
 * visitor with the control at the top of the page and remembered on this device:
 *
 *   'device'     the dataset the testing kit saved in this browser.
 *                KEY: "uxreport.dataset.v1" (raw localStorage key). site/test.html
 *                names no key of its own, so this is the documented default; the
 *                namespaced variants Site.store() would produce
 *                ("watsons.report.uxreport.dataset.v1", "watsons.report.dataset.v1")
 *                are read as well, and any value shaped like a CSV text, a
 *                {csv|text|tsv} wrapper or an array of participant rows is accepted.
 *   'sheet'      the team's Google Sheet, through UXSheets.rows('responses') and
 *                UXSheets.rows('interviews'), when an endpoint AND a team key are
 *                configured. Shows the time of the last load and a 重新整理 button.
 *   'paste'      CSV or tab-separated text pasted or uploaded straight out of
 *                Google Sheets (UXSheets.parseTable when available, otherwise the
 *                parser below). Stays on this device.
 *   'published'  the snapshot the team published (UXSheets.published()), read-only,
 *                with its publish time — this is what a visitor with no key sees.
 *   'fixture'    the SYNTHETIC fixture below. Loads ONLY on an explicit click and
 *                is never restored automatically; while it is loaded the page shows
 *                a persistent banner on screen and a stamp on every printed page,
 *                and publishing is refused.
 *
 * window.UXSheets (assets/sheets-client.js) is optional: every call goes through
 * sheetCall(), which answers {ok:false} when the client is absent, so the page
 * works completely without it.
 */
(function () {
  'use strict';

  var S = window.Site;
  if (!S) return;
  var X = window.UXStats;
  var CFG = window.UX_CONFIG || {};
  var TC = window.TeamContent || null;

  // ════════════════════════════════════════════════════════════════════════
  // THE SYNTHETIC FIXTURE — a copy of tools/report-fixture.csv.
  // Twelve made-up rows whose participant ids all start with "FIXTURE-".
  // They exist only to check that the statistics and the charts are right.
  // They are NOT participants, NOT measurements and NOT results, and they are
  // loaded only when somebody clicks the button that says so.
  // ════════════════════════════════════════════════════════════════════════
  var SYNTHETIC_FIXTURE_SOURCE_FILE = 'tools/report-fixture.csv';
  var SYNTHETIC_FIXTURE_ID_PREFIX = 'FIXTURE-';
  var SYNTHETIC_FIXTURE_ROW_COUNT = 12;
  var SYNTHETIC_FIXTURE_BANNER = {
    zh: '合成測試資料，非實驗結果 · Synthetic fixture, not study results',
    en: '合成測試資料，非實驗結果 · Synthetic fixture, not study results'
  };
  var SYNTHETIC_FIXTURE_CSV = [
    'participant_id,gender,age,department,occupation,app_usage_frequency,t1_old_sec,t1_old_done,t1_new_sec,t1_new_done,t2_old_sec,t2_old_done,t2_new_sec,t2_new_done,t3_old_sec,t3_old_done,t3_new_sec,t3_new_done,t4_old_sec,t4_old_done,t4_new_sec,t4_new_done,sus_old_1,sus_old_2,sus_old_3,sus_old_4,sus_old_5,sus_old_6,sus_old_7,sus_old_8,sus_old_9,sus_old_10,sus_new_1,sus_new_2,sus_new_3,sus_new_4,sus_new_5,sus_new_6,sus_new_7,sus_new_8,sus_new_9,sus_new_10,notes',
    'FIXTURE-01,女,21,模擬系所,模擬學生,從未,33,yes,24.4,yes,24.5,yes,15.1,yes,82.4,yes,58.5,yes,31.4,yes,27.1,yes,2,3,4,4,3,2,4,2,2,4,5,3,5,2,3,3,5,1,4,3,SYNTHETIC fixture row — not real data',
    'FIXTURE-02,女,20,模擬系所,模擬學生,很少,51.5,yes,37.1,yes,38.3,yes,30.8,yes,147,yes,72.5,yes,57.3,yes,31.6,yes,2,2,2,2,3,2,2,3,4,3,5,3,4,1,5,2,5,3,4,1,SYNTHETIC fixture row — not real data',
    'FIXTURE-03,女,19,模擬系所,模擬學生,很少,42.4,yes,30.5,yes,24.1,yes,19.8,yes,73.3,no,62.6,yes,36.1,yes,19.6,yes,3,4,3,4,2,3,4,2,3,4,3,3,3,3,4,1,5,2,3,3,SYNTHETIC fixture row — not real data',
    'FIXTURE-04,男,24,模擬系所,模擬學生,每週,67.6,yes,37.7,yes,57.1,yes,31.4,yes,113.2,yes,80,yes,40,yes,36.4,yes,2,3,2,4,3,2,2,3,3,3,3,4,4,3,2,4,3,4,4,3,SYNTHETIC fixture row — not real data',
    'FIXTURE-05,男,24,模擬系所,模擬學生,從未,62.8,yes,31.4,yes,44.3,yes,26.4,yes,127.6,yes,71.3,yes,53.1,yes,31.1,yes,3,3,2,5,2,3,3,3,2,5,4,2,5,2,4,2,4,2,3,2,SYNTHETIC fixture row — not real data',
    'FIXTURE-06,女,21,模擬系所,模擬學生,每週,57.1,yes,39.3,yes,47.9,yes,19.6,yes,100.2,yes,63.9,yes,38,yes,29.9,yes,2,4,3,4,4,2,4,4,4,4,3,2,4,1,3,3,5,3,5,2,"SYNTHETIC fixture row — not real data, with a comma"',
    'FIXTURE-07,男,26,模擬系所,模擬學生,很少,66.5,yes,45.6,yes,54.8,yes,29.1,yes,115.9,yes,116.3,yes,61.2,yes,41.2,yes,3,3,2,3,3,4,2,4,2,3,2,4,2,4,2,5,3,5,2,4,SYNTHETIC fixture row — not real data',
    'FIXTURE-08,女,19,模擬系所,模擬學生,很少,46.4,yes,35.6,yes,35.2,yes,20.1,yes,106.7,yes,65.8,yes,42.7,yes,22.2,yes,2,4,4,3,4,4,2,2,2,4,2,4,2,2,3,3,4,3,4,3,SYNTHETIC fixture row — not real data',
    'FIXTURE-09,女,22,模擬系所,模擬學生,每週,38.9,yes,33.4,yes,39.4,yes,17.4,yes,78.3,yes,77.5,yes,120,no,25.9,yes,2,3,2,4,3,4,3,2,2,4,5,1,3,1,5,3,5,3,3,1,SYNTHETIC fixture row — not real data',
    'FIXTURE-10,男,22,模擬系所,模擬學生,從未,72.7,yes,32.4,yes,47.3,yes,26.3,yes,123.9,yes,72,yes,43.9,yes,27.2,yes,2,4,1,5,1,3,2,5,2,4,5,1,3,1,4,1,5,3,3,1,SYNTHETIC fixture row — not real data',
    'FIXTURE-11,女,19,模擬系所,模擬學生,每週,66.5,yes,28.9,yes,34.9,yes,25.2,yes,88.2,yes,95,yes,58.4,yes,26.2,yes,2,4,4,4,4,2,2,3,2,2,5,3,4,1,3,3,4,2,5,3,SYNTHETIC fixture row — not real data',
    'FIXTURE-12,不透露,19,模擬系所,模擬學生,每月,46,yes,35.4,yes,39.9,yes,24.3,yes,89.3,yes,83.2,yes,34,yes,24.1,yes,2,3,4,4,3,2,3,4,4,2,4,4,2,2,3,2,4,2,3,4,SYNTHETIC fixture row — not real data'
  ].join('\n');

  // ── where this device's dataset is looked for ───────────────────────────
  var DEVICE_DATASET_KEYS = [
    'uxreport.dataset.v1',
    'watsons.report.uxreport.dataset.v1',
    'watsons.report.dataset.v1',
    'watsons.report.kit.dataset.v1'
  ];

  // The interview rule is applied to the LOWER of a participant's two SUS scores.
  var INTERVIEW_FLAG_BASIS = 'either';

  var sourceStore = S.store('results.source.v1');
  var pasteStore = S.store('results.paste.v1');

  // ════════════════════════════════════════════════════════════════════════
  // small helpers
  // ════════════════════════════════════════════════════════════════════════
  function t(zh, en) { return S.t(zh, en); }
  function el() { return S.el.apply(null, arguments); }
  function sv() { return S.svg.apply(null, arguments); }
  function $(id) { return document.getElementById(id); }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function fmt(v, d) { return X ? X.fmt(v, d) : (isNum(v) ? v.toFixed(d === undefined ? 2 : d) : '—'); }
  function fmtP(p) { return X ? X.fmtP(p) : '—'; }
  function pct(v, d) { return isNum(v) ? fmt(v * 100, d === undefined ? 1 : d) + '%' : '—'; }
  function setHidden(node, hidden) { if (node) { if (hidden) node.setAttribute('hidden', ''); else node.removeAttribute('hidden'); } }

  function fmtWhen(value) {
    if (TC && TC.util && typeof TC.util.fmtDateTime === 'function') {
      var s = TC.util.fmtDateTime(value);
      if (s) return s;
    }
    if (!value) return '—';
    var d = value instanceof Date ? value : new Date(value);
    if (isNaN(d.getTime())) return String(value);
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
  }

  /** Plain numbers for CSV output: no U+2212, no thousands separators. */
  function csvNum(v, d) { return isNum(v) ? v.toFixed(d === undefined ? 3 : d) : ''; }
  function csvCell(v) {
    var s = (v === null || v === undefined) ? '' : String(v);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function csvLine(cells) { return cells.map(csvCell).join(','); }

  /** A text label for a task, from UX_CONFIG when it is loaded. */
  function taskLabel(i) {
    var task = (CFG.tasks || [])[i];
    if (task && task.title) return t(task.title.zh, task.title.en);
    var d = X && X.DEFAULT_TASKS[i];
    return d ? t(d.zh, d.en) : 't' + (i + 1);
  }

  // ════════════════════════════════════════════════════════════════════════
  // state
  // ════════════════════════════════════════════════════════════════════════
  var state = {
    source: 'none',          // device | sheet | paste | published | fixture | none
    participants: [],
    parse: null,             // UXStats.parseCSV result, when the data came from text
    analysis: null,
    interviews: null,        // { questions:[{label, answers:[text]}], ids:{id:true}, count }
    loadedAt: null,
    publishedAt: null,
    busy: false,
    message: '',             // a problem worth showing next to the source control
    sheetCounts: null
  };

  // ════════════════════════════════════════════════════════════════════════
  // UXSheets, always guarded
  // ════════════════════════════════════════════════════════════════════════
  function sheets() { return window.UXSheets || null; }
  function sheetConfig() {
    var Xs = sheets();
    if (!Xs || typeof Xs.config !== 'function') return { endpoint: '', key: '' };
    try {
      var c = Xs.config() || {};
      return { endpoint: String(c.endpoint || ''), key: String(c.key || '') };
    } catch (e) { return { endpoint: '', key: '' }; }
  }
  function hasEndpoint() { return !!sheetConfig().endpoint; }
  function hasKey() { var c = sheetConfig(); return !!(c.endpoint && c.key); }
  function sheetCall(name) {
    var Xs = sheets(), args = Array.prototype.slice.call(arguments, 1);
    if (!Xs || typeof Xs[name] !== 'function') {
      return Promise.resolve({
        ok: false, error: 'no-client',
        message: t('這一頁沒有載入 Google 試算表連線程式（assets/sheets-client.js），所以只能使用這台裝置的資料、貼上的資料或合成測試資料。',
          'The Google Sheets client (assets/sheets-client.js) is not loaded on this page, so only this device’s data, pasted data or the synthetic fixture can be used.')
      });
    }
    try {
      return Promise.resolve(Xs[name].apply(Xs, args)).then(
        function (r) { return (r && typeof r === 'object') ? r : { ok: false, error: 'bad-answer', message: t('試算表沒有回傳可用的結果。', 'The Sheet returned no usable answer.') }; },
        function (e) { return { ok: false, error: 'exception', message: String((e && e.message) || e) }; }
      );
    } catch (e2) {
      return Promise.resolve({ ok: false, error: 'exception', message: String((e2 && e2.message) || e2) });
    }
  }

  // ════════════════════════════════════════════════════════════════════════
  // reading data
  // ════════════════════════════════════════════════════════════════════════

  /** Tab or comma separated text -> rows of cells. Used only when UXSheets is absent. */
  function parseTableFallback(text) {
    var rows = X ? X.parseCSVText(String(text || '')) : [];
    if (rows.length && rows[0].length === 1 && /\t/.test(String(text))) rows = X.parseCSVText(String(text), '\t');
    return rows;
  }
  function parseTable(text) {
    var Xs = sheets();
    if (Xs && typeof Xs.parseTable === 'function') {
      try {
        var r = Xs.parseTable(text);
        if (Array.isArray(r)) return r;
        if (r && Array.isArray(r.rows)) return (r.header ? [r.header] : []).concat(r.rows);
      } catch (e) { /* fall through to our own parser */ }
    }
    return parseTableFallback(text);
  }

  /** Rows of cells (first row = header) -> CSV text with exactly UXStats.COLUMNS. */
  function tableToCanonicalCSV(table) {
    if (!X || !table || !table.length) return '';
    var header = table[0].map(function (h) { return String(h || '').trim().toLowerCase(); });
    var index = {};
    X.COLUMNS.forEach(function (name) { index[name] = header.indexOf(name); });
    var lines = [X.HEADER];
    table.slice(1).forEach(function (row) {
      if (!row || !row.length) return;
      if (row.every(function (c) { return String(c === null || c === undefined ? '' : c).trim() === ''; })) return;
      lines.push(csvLine(X.COLUMNS.map(function (name) {
        var i = index[name];
        return i >= 0 && i < row.length ? row[i] : '';
      })));
    });
    return lines.join('\r\n');
  }

  /** Any shape the testing kit might have saved -> CSV/TSV text, or ''. */
  function datasetToText(value) {
    if (!value) return '';
    if (typeof value === 'string') return value;
    if (Array.isArray(value)) return listToCSV(value);
    if (typeof value === 'object') {
      var k, keys = ['csv', 'text', 'tsv', 'content'];
      for (k = 0; k < keys.length; k++) {
        if (typeof value[keys[k]] === 'string' && value[keys[k]].trim()) return value[keys[k]];
      }
      var lists = ['participants', 'rows', 'records', 'data', 'items'];
      for (k = 0; k < lists.length; k++) {
        if (Array.isArray(value[lists[k]])) return listToCSV(value[lists[k]]);
      }
    }
    return '';
  }

  /** A list of row objects (or arrays) -> CSV text with exactly UXStats.COLUMNS. */
  function listToCSV(list) {
    if (!X || !list || !list.length) return '';
    if (Array.isArray(list[0])) return tableToCanonicalCSV(list);
    if (typeof list[0] !== 'object') return '';
    var lines = [X.HEADER];
    list.forEach(function (row) {
      if (!row || typeof row !== 'object') return;
      lines.push(csvLine(X.COLUMNS.map(function (name) {
        var v = row[name];
        return (v === null || v === undefined) ? '' : v;
      })));
    });
    return lines.join('\r\n');
  }

  function readDeviceText() {
    var i, raw, parsed;
    for (i = 0; i < DEVICE_DATASET_KEYS.length; i++) {
      try { raw = window.localStorage.getItem(DEVICE_DATASET_KEYS[i]); } catch (e) { raw = null; }
      if (!raw) continue;
      try { parsed = JSON.parse(raw); } catch (e2) { parsed = raw; }
      var text = datasetToText(parsed);
      if (text && String(text).trim()) return { text: text, key: DEVICE_DATASET_KEYS[i] };
    }
    return null;
  }

  /** Build state.participants from CSV/TSV text. */
  function useText(text, source, extra) {
    if (!X) return false;
    var table = parseTable(text);
    var canonical = tableToCanonicalCSV(table);
    var parsed = X.parseCSV(canonical || String(text));
    state.parse = parsed;
    state.participants = parsed.participants || [];
    state.source = source;
    state.loadedAt = Date.now();
    state.publishedAt = (extra && extra.publishedAt) || null;
    return true;
  }

  // ── interviews ──────────────────────────────────────────────────────────
  var IDENTIFYING = /(^|_)(name|姓名|phone|電話|mobile|email|信箱|mail|address|地址|contact|聯絡|line_?id|ig|instagram)(_|$)/i;
  var SKIP_COLUMNS = /^(submitted_at|client_id|participant_id|timestamp|送出時間|researcher|研究者|recorded|錄音|consent|同意)$/i;

  /** Sheet rows from the "interviews" tab -> answers grouped by question, with no ids. */
  function buildInterviews(header, rows) {
    header = (header || []).map(function (h) { return String(h === null || h === undefined ? '' : h).trim(); });
    rows = rows || [];
    var idCol = -1, i;
    for (i = 0; i < header.length; i++) if (/^participant_id$/i.test(header[i])) idCol = i;

    var prompts = CFG.interviewQuestions || [];
    var cols = [];
    header.forEach(function (name, c) {
      if (!name) return;
      if (SKIP_COLUMNS.test(name) || IDENTIFYING.test(name)) return;
      var label = name, m = /^(?:q|question|a|answer|ans)[_-]?(\d{1,2})$/i.exec(name);
      if (m) {
        var p = prompts[+m[1] - 1];
        label = p ? t(p.zh, p.en) : t('第 ' + m[1] + ' 題', 'Question ' + m[1]);
      } else {
        var byTopic = null;
        prompts.forEach(function (p2) { if (p2.topic && p2.topic.toLowerCase() === name.toLowerCase()) byTopic = p2; });
        if (byTopic) label = t(byTopic.zh, byTopic.en);
      }
      cols.push({ column: name, index: c, label: label });
    });

    var ids = Object.create(null), count = 0;
    var questions = cols.map(function (c) { return { label: c.label, column: c.column, answers: [] }; });
    rows.forEach(function (row) {
      if (!row || !row.length) return;
      var any = false;
      cols.forEach(function (c, qi) {
        var v = String(row[c.index] === null || row[c.index] === undefined ? '' : row[c.index]).trim();
        if (v) { questions[qi].answers.push(v); any = true; }
      });
      if (idCol >= 0) {
        var id = String(row[idCol] || '').trim();
        if (id) ids[id] = true;
      }
      if (any || idCol >= 0) count++;
    });
    return { questions: questions.filter(function (q) { return q.answers.length; }), ids: ids, count: count };
  }

  // ── sources ─────────────────────────────────────────────────────────────
  function clearData(source) {
    state.participants = [];
    state.parse = null;
    state.analysis = null;
    state.interviews = null;
    state.loadedAt = null;
    state.publishedAt = null;
    state.source = source || 'none';
  }

  function loadDevice() {
    var found = readDeviceText();
    if (!found) {
      clearData('device');
      state.message = '';
      return Promise.resolve(false);
    }
    useText(found.text, 'device');
    state.message = '';
    return Promise.resolve(true);
  }

  function loadPaste(text) {
    text = String(text || '');
    if (!text.trim()) {
      clearData('paste');
      state.message = t('還沒有貼上任何資料。', 'No data has been pasted yet.');
      return Promise.resolve(false);
    }
    useText(text, 'paste');
    pasteStore.set({ text: text, at: Date.now() });
    state.message = '';
    return Promise.resolve(true);
  }

  function loadSheet() {
    state.busy = true;
    render();
    return sheetCall('rows', 'responses').then(function (r) {
      if (!r.ok) {
        clearData('sheet');
        state.message = String(r.message || r.error || '');
        state.busy = false;
        return false;
      }
      useText(tableToCanonicalCSV([r.header || []].concat(r.rows || [])), 'sheet');
      state.message = '';
      return sheetCall('rows', 'interviews').then(function (ri) {
        if (ri.ok) state.interviews = buildInterviews(ri.header, ri.rows);
        state.busy = false;
        return true;
      });
    }, function () { state.busy = false; return false; });
  }

  function loadPublished() {
    state.busy = true;
    render();
    return sheetCall('published').then(function (r) {
      state.busy = false;
      if (!r.ok || !r.snapshot) {
        clearData('published');
        state.message = r.ok
          ? t('小組還沒有發布任何快照。', 'The team has not published a snapshot yet.')
          : String(r.message || r.error || '');
        return false;
      }
      var snap = r.snapshot;
      var text = snap.csv || (snap.participants ? listToCSV(snap.participants) : '');
      if (!text) {
        clearData('published');
        state.message = t('已發布的快照裡沒有可以重新計算的資料列。', 'The published snapshot holds no rows that can be recomputed.');
        return false;
      }
      useText(text, 'published', { publishedAt: r.publishedAt || snap.publishedAt });
      if (snap.interviews) state.interviews = snap.interviews;
      state.message = '';
      return true;
    });
  }

  function loadFixture() {
    useText(SYNTHETIC_FIXTURE_CSV, 'fixture');
    state.message = '';
    return Promise.resolve(true);
  }

  var LOADERS = {
    device: loadDevice,
    paste: function () {
      var box = $('paste-text');
      var live = box ? box.value : '';
      return loadPaste(live.trim() ? live : ((pasteStore.get({}) || {}).text || ''));
    },
    sheet: loadSheet,
    published: loadPublished,
    fixture: loadFixture
  };

  function selectSource(id, remember) {
    var fn = LOADERS[id];
    if (!fn) { clearData('none'); analyse(); render(); return Promise.resolve(false); }
    if (remember !== false) sourceStore.set({ source: id === 'fixture' ? 'none' : id });
    return Promise.resolve(fn()).then(function (ok) {
      analyse();
      render();
      return ok;
    });
  }

  function analyse() {
    if (!X) { state.analysis = null; return; }
    var tasks = (CFG.tasks || []).length === X.TASK_COUNT
      ? CFG.tasks.map(function (task, i) { return { key: 't' + (i + 1), zh: task.title.zh, en: task.title.en }; })
      : X.DEFAULT_TASKS;
    state.analysis = X.analyze(state.participants, { tasks: tasks, flagOn: INTERVIEW_FLAG_BASIS });
    if (state.interviews) {
      state.interviews = {
        questions: Array.isArray(state.interviews.questions) ? state.interviews.questions : [],
        ids: state.interviews.ids && typeof state.interviews.ids === 'object' ? state.interviews.ids : {},
        count: isNum(state.interviews.count) ? state.interviews.count : 0
      };
    }
  }

  function isFixture() { return state.source === 'fixture' || !!(state.analysis && state.analysis.hasFixture); }
  function hasData() { return !!(state.analysis && state.analysis.n > 0); }

  // ════════════════════════════════════════════════════════════════════════
  // chart scaffolding (hand-written SVG, accessible, legible in print)
  // ════════════════════════════════════════════════════════════════════════

  /**
   * A .chart figure. draw(width) returns an <svg>. tableRows() returns
   * { head:[...], rows:[[...]] } so every charted value is also readable as text.
   */
  var chartStops = [];
  function stopCharts() {
    chartStops.forEach(function (stop) { try { stop(); } catch (e) { /* ignore */ } });
    chartStops = [];
  }

  function chartFigure(opts) {
    var body = el('div', { class: 'chart-body' });
    var head = el('div', { class: 'chart-head' },
      el('div', {},
        el('p', { class: 'chart-title', zh: opts.titleZh, en: opts.titleEn }),
        opts.subZh ? el('p', { class: 'chart-sub', zh: opts.subZh, en: opts.subEn }) : null
      ),
      opts.legend && opts.legend.length
        ? el('div', { class: 'chart-legend' }, opts.legend.map(function (k) {
          return el('span', { class: 'key' + (k.kind ? ' key--' + k.kind : ''), zh: k.zh, en: k.en });
        }))
        : null
    );
    var fig = el('figure', { class: 'chart' }, head, body);
    if (opts.noteZh) fig.appendChild(el('figcaption', { class: 'chart-note', zh: opts.noteZh, en: opts.noteEn }));

    var data = opts.table && opts.table();
    if (data && data.rows && data.rows.length) {
      var table = el('table', { class: 'table table--compact' },
        el('thead', {}, el('tr', {}, data.head.map(function (h, i) {
          return el('th', { class: i ? 'num' : null, zh: h.zh, en: h.en });
        }))),
        el('tbody', {}, data.rows.map(function (r) {
          return el('tr', {}, r.map(function (c, i) {
            return i === 0 ? el('th', { text: String(c) }) : el('td', { class: 'num', text: String(c) });
          }));
        }))
      );
      fig.appendChild(el('details', { class: 'disclosure chart-data' },
        el('summary', { zh: '圖表數值表', en: 'The values in this chart' }),
        el('div', { class: 'table-wrap' }, table)
      ));
    }

    chartStops.push(S.observeWidth(body, function (w) {
      S.clear(body);
      body.appendChild(opts.draw(Math.max(260, w)));
      S.apply(body);
    }));
    return fig;
  }

  function svgFrame(w, h, titleZh, titleEn, descZh, descEn) {
    var g = sv('svg', { width: w, height: h, viewBox: '0 0 ' + w + ' ' + h, role: 'img' });
    g.appendChild(sv('title', { zh: titleZh, en: titleEn }));
    g.appendChild(sv('desc', { zh: descZh || titleZh, en: descEn || titleEn }));
    return g;
  }

  function emptyPlot(w, titleZh, titleEn) {
    var h = 140;
    var g = svgFrame(w, h, titleZh, titleEn,
      '尚無資料，因此沒有畫出任何圖形。', 'No data yet, so nothing is plotted.');
    g.appendChild(sv('line', { class: 'axis', x1: 1, y1: h - 26, x2: w - 1, y2: h - 26 }));
    g.appendChild(sv('line', { class: 'grid', x1: 1, y1: 24, x2: w - 1, y2: 24 }));
    g.appendChild(sv('line', { class: 'grid', x1: 1, y1: 74, x2: w - 1, y2: 74 }));
    g.appendChild(sv('text', { class: 'tick', x: w / 2, y: h / 2, 'text-anchor': 'middle', zh: '尚無資料', en: 'No data yet' }));
    return g;
  }

  /**
   * Rough width of a label, enough to decide whether it fits. CJK is counted as
   * one full em per character, Latin and digits as about 0.6 em.
   */
  function textWidth(s, size) {
    var px = size || 11, total = 0, i, code;
    s = String(s);
    for (i = 0; i < s.length; i++) {
      code = s.charCodeAt(i);
      total += (code > 0x2e80 && code < 0xffdc) ? px : px * 0.6;
    }
    return total;
  }

  /**
   * One .stat block. valueText is the already-formatted string, or null/'—' for
   * the empty state, which gets .stat-num.is-empty — never a stand-in number.
   */
  function statBlock(o) {
    var empty = o.value === null || o.value === undefined || o.value === '' || o.value === '—';
    return el('div', { class: 'stat' + (o.plain ? ' stat--plain' : '') },
      el('p', { class: 'stat-num' + (empty ? ' is-empty' : '') },
        document.createTextNode(empty ? '—' : String(o.value)),
        (!empty && o.unitZh) ? el('span', { class: 'stat-unit', zh: o.unitZh, en: o.unitEn || o.unitZh }) : null),
      el('p', { class: 'stat-label', zh: o.labelZh, en: o.labelEn }),
      o.noteZh ? el('p', { class: 'stat-note', zh: o.noteZh, en: o.noteEn || o.noteZh }) : null
    );
  }

  /** Shorten a label so it cannot overflow its column; the table view keeps the full text. */
  function fitLabel(label, maxW, size) {
    var s = String(label);
    if (textWidth(s, size) <= maxW) return s;
    while (s.length > 1 && textWidth(s + '…', size) > maxW) s = s.slice(0, -1);
    return s + '…';
  }

  function niceStep(span, target) {
    var raw = span / Math.max(1, target);
    var mag = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
    var norm = raw / mag;
    var step = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
    return step * mag;
  }

  // ── chart 1: who took part ──────────────────────────────────────────────
  var USAGE_ORDER = ['每週', '每月', '很少', '從未'];

  function demoGroups(a) {
    if (!a) return [];
    function entries(dict, order) {
      var keys = Object.keys(dict || {});
      keys.sort(function (p, q) {
        var ip = order ? order.indexOf(p) : -1, iq = order ? order.indexOf(q) : -1;
        if (ip >= 0 || iq >= 0) return (ip < 0 ? 99 : ip) - (iq < 0 ? 99 : iq);
        if (dict[q] !== dict[p]) return dict[q] - dict[p];
        return p < q ? -1 : 1;
      });
      return keys.map(function (k) {
        return { label: k === '' ? t('未填', 'Not given') : k, value: dict[k] };
      });
    }
    return [
      { zh: '性別', en: 'Gender', items: entries(a.demographics.gender, null) },
      { zh: 'App 使用頻率', en: 'App usage frequency', items: entries(a.demographics.usage, USAGE_ORDER) }
    ].filter(function (g) { return g.items.length; });
  }

  function drawDemographics(w, a) {
    var groups = demoGroups(a);
    if (!groups.length) return emptyPlot(w, t('受測者組成', 'Who took part'), 'Who took part');
    var labelW = Math.min(104, Math.max(58, Math.round(w * 0.26)));
    var padR = 44;
    var barH = 14, barGap = 9, headH = 22, groupGap = 14;
    var plotL = labelW + 10, plotR = w - padR, plotW = Math.max(40, plotR - plotL);
    var maxV = 1;
    groups.forEach(function (g) { g.items.forEach(function (it) { maxV = Math.max(maxV, it.value); }); });

    var h = 6;
    groups.forEach(function (g) { h += headH + g.items.length * (barH + barGap) + groupGap; });
    var g0 = svgFrame(w, h,
      '受測者組成：各類別人數', 'Who took part: number of participants in each category',
      '以長條顯示每個性別與每種 App 使用頻率的人數；數字標在長條末端。',
      'Horizontal bars give the number of participants in each gender and each app usage frequency; the count is printed at the end of each bar.');

    var y = 6;
    groups.forEach(function (grp) {
      g0.appendChild(sv('text', { class: 'tick-strong', x: 0, y: y + 13, zh: grp.zh, en: grp.en }));
      y += headH;
      grp.items.forEach(function (it) {
        var bw = Math.max(it.value > 0 ? 3 : 0, Math.round(plotW * it.value / maxV));
        g0.appendChild(sv('text', { class: 'tick', x: labelW, y: y + barH - 2, 'text-anchor': 'end', text: fitLabel(it.label, labelW - 4, 11) }));
        if (bw > 0) {
          g0.appendChild(sv('rect', { class: 'bar-new', x: plotL, y: y, width: bw, height: barH, rx: 3 }));
        }
        g0.appendChild(sv('text', { class: 'val', x: plotL + bw + 7, y: y + barH - 2, text: String(it.value) }));
        y += barH + barGap;
      });
      y += groupGap;
    });
    g0.appendChild(sv('line', { class: 'axis', x1: plotL, y1: 6, x2: plotL, y2: h - 6 }));
    return g0;
  }

  // ── chart 2: completion time, old vs new (dumbbell) ─────────────────────
  function timeRows(a) {
    if (!a) return [];
    var rows = a.tasks.map(function (task, i) {
      return { label: 't' + (i + 1) + ' ' + taskLabel(i), old: task.old.mean, now: task.new.mean, n: task.n, total: false };
    });
    rows.push({ label: t('四個任務合計', 'All four tasks'), old: a.overallTime.old.mean, now: a.overallTime.new.mean, n: a.overallTime.n, total: true });
    return rows;
  }

  function drawTimeDumbbell(w, a) {
    var rows = timeRows(a).filter(function (r) { return isNum(r.old) && isNum(r.now); });
    if (!rows.length) return emptyPlot(w, t('任務完成時間', 'Task completion time'), 'Task completion time');
    var labelW = Math.min(120, Math.max(62, Math.round(w * 0.3)));
    var plotL = labelW + 46, plotR = w - 46;
    var maxV = 0;
    rows.forEach(function (r) { maxV = Math.max(maxV, r.old, r.now); });
    var step = niceStep(maxV, 4), axisMax = Math.ceil(maxV / step) * step;
    var rowH = 38, topPad = 10, axisH = 30;
    var h = topPad + rows.length * rowH + axisH;
    var xf = function (v) { return plotL + (plotR - plotL) * (axisMax ? v / axisMax : 0); };

    var g = svgFrame(w, h,
      '每個任務與合計的平均完成時間，舊版與新版', 'Mean completion time per task and in total, old version and new version',
      '每一列是一個任務：空心點是舊版的平均秒數，實心點是新版的平均秒數，中間的粗線是兩者的差距。',
      'Each row is one task: the hollow dot is the old version’s mean in seconds, the filled dot is the new version’s mean, and the thick line between them is the gap.');

    // gridlines and the seconds axis
    var v;
    for (v = 0; v <= axisMax + 0.001; v += step) {
      g.appendChild(sv('line', { class: 'grid', x1: xf(v), y1: topPad, x2: xf(v), y2: topPad + rows.length * rowH }));
      g.appendChild(sv('text', { class: 'tick', x: xf(v), y: h - axisH + 22, 'text-anchor': 'middle', text: String(Math.round(v)) }));
    }
    g.appendChild(sv('line', { class: 'axis', x1: plotL, y1: topPad + rows.length * rowH, x2: plotR, y2: topPad + rows.length * rowH }));
    g.appendChild(sv('text', { class: 'tick', x: plotR, y: h - axisH + 6, 'text-anchor': 'end', zh: '秒', en: 'seconds' }));

    rows.forEach(function (r, i) {
      var cy = topPad + i * rowH + rowH / 2;
      if (r.total) g.appendChild(sv('line', { class: 'grid', x1: 0, y1: topPad + i * rowH, x2: w, y2: topPad + i * rowH }));
      g.appendChild(sv('text', { class: r.total ? 'tick-strong' : 'tick', x: 0, y: cy + 4, text: fitLabel(r.label, labelW - 4, 11) }));
      var xo = xf(r.old), xn = xf(r.now);
      var lo = Math.min(xo, xn), hi = Math.max(xo, xn);
      g.appendChild(sv('line', { class: 'rep-dumbbell', x1: lo, y1: cy, x2: hi, y2: cy }));
      g.appendChild(sv('circle', { class: 'dot-old', cx: xo, cy: cy, r: 5.5 }));
      g.appendChild(sv('circle', { class: 'dot-new', cx: xn, cy: cy, r: 5.5 }));
      // the two values, outside the pair, so they can never collide with each other
      var loVal = xo <= xn ? r.old : r.now, hiVal = xo <= xn ? r.now : r.old;
      var loCls = xo <= xn ? 'val-old' : 'val', hiCls = xo <= xn ? 'val' : 'val-old';
      var loText = fmt(loVal, 0), hiText = fmt(hiVal, 0);
      if (lo - 8 - textWidth(loText, 11) >= labelW + 4) {
        g.appendChild(sv('text', { class: loCls, x: lo - 8, y: cy + 4, 'text-anchor': 'end', text: loText }));
      } else {
        g.appendChild(sv('text', { class: loCls, x: lo, y: cy - 10, 'text-anchor': 'middle', text: loText }));
      }
      g.appendChild(sv('text', { class: hiCls, x: hi + 8, y: cy + 4, text: hiText }));
    });
    return g;
  }

  // ── chart 3: SUS distribution ───────────────────────────────────────────
  function susBins(a) {
    var bins = [], i;
    for (i = 0; i < 10; i++) bins.push({ from: i * 10, to: i * 10 + 10, old: 0, now: 0 });
    if (!a) return bins;
    (a.sus.perParticipant || []).forEach(function (p) {
      if (isNum(p.old)) bins[Math.min(9, Math.floor(p.old / 10))].old++;
      if (isNum(p.new)) bins[Math.min(9, Math.floor(p.new / 10))].now++;
    });
    return bins;
  }

  function drawSusDistribution(w, a) {
    if (!a || !a.n) return emptyPlot(w, t('SUS 分數分布', 'Distribution of SUS scores'), 'Distribution of SUS scores');
    var bins = susBins(a);
    var maxV = 1;
    bins.forEach(function (b) { maxV = Math.max(maxV, b.old, b.now); });
    var yStep = maxV <= 5 ? 1 : niceStep(maxV, 4);
    var yMax = Math.ceil(maxV / yStep) * yStep;

    var padL = 26, padR = 6, padT = 14, plotH = 150, axisH = 40;
    var h = padT + plotH + axisH;
    var plotL = padL, plotR = w - padR, plotW = plotR - plotL;
    var binW = plotW / 10;
    var barW = Math.max(5, Math.min(22, (binW - 6) / 2));
    var yf = function (v) { return padT + plotH - plotH * (yMax ? v / yMax : 0); };
    var xf = function (score) { return plotL + plotW * score / 100; };

    var g = svgFrame(w, h,
      'SUS 分數分布，每 10 分一組，舊版與新版', 'Distribution of SUS scores in 10-point bins, old version and new version',
      '每 10 分一組的人數：左邊較淺的長條是舊版，右邊深色的長條是新版；紅色虛線是文獻上的 SUS 跨研究平均 68 分。',
      'The number of participants in each 10-point bin: the lighter bar on the left is the old version, the dark bar on the right is the new one. The dashed red line marks the cross-study mean SUS of 68 from the literature.');

    var v;
    for (v = 0; v <= yMax + 0.001; v += yStep) {
      g.appendChild(sv('line', { class: 'grid', x1: plotL, y1: yf(v), x2: plotR, y2: yf(v) }));
      g.appendChild(sv('text', { class: 'tick', x: plotL - 6, y: yf(v) + 4, 'text-anchor': 'end', text: String(Math.round(v)) }));
    }

    bins.forEach(function (b, i) {
      var cx = plotL + binW * i + binW / 2;
      function bar(value, cls, dx) {
        if (!value) return;
        var bh = Math.max(2, padT + plotH - yf(value));
        g.appendChild(sv('rect', { class: cls, x: cx + dx - barW / 2, y: padT + plotH - bh, width: barW, height: bh, rx: 3 }));
        g.appendChild(sv('text', { class: 'val', x: cx + dx, y: padT + plotH - bh - 5, 'text-anchor': 'middle', text: String(value) }));
      }
      bar(b.old, 'bar-old', -(barW / 2 + 1));
      bar(b.now, 'bar-new', barW / 2 + 1);
      if (i % 2 === 0) {
        g.appendChild(sv('text', { class: 'tick', x: plotL + binW * i, y: padT + plotH + 18, 'text-anchor': 'middle', text: String(i * 10) }));
      }
    });
    g.appendChild(sv('text', { class: 'tick', x: plotR, y: padT + plotH + 18, 'text-anchor': 'end', text: '100' }));
    g.appendChild(sv('line', { class: 'axis', x1: plotL, y1: padT + plotH, x2: plotR, y2: padT + plotH }));

    // the literature reference line at 68
    var xref = xf(X ? X.SUS_AVERAGE : 68);
    g.appendChild(sv('line', { class: 'ref', x1: xref, y1: padT - 6, x2: xref, y2: padT + plotH }));
    g.appendChild(sv('text', { class: 'tick', x: xref, y: padT - 10, 'text-anchor': 'middle', zh: '文獻平均 68', en: 'Literature mean 68' }));
    g.appendChild(sv('text', { class: 'tick', x: plotL - 6, y: padT - 10, 'text-anchor': 'end', zh: '人數', en: 'people' }));
    g.appendChild(sv('text', { class: 'tick', x: plotL + plotW / 2, y: h - 10, 'text-anchor': 'middle', zh: 'SUS 分數（0–100）', en: 'SUS score (0–100)' }));
    return g;
  }

  // ════════════════════════════════════════════════════════════════════════
  // statistics helpers shared by the sections
  // ════════════════════════════════════════════════════════════════════════

  /** Why a paired test is or is not reported, in plain words. */
  function testability(cmp) {
    var n = cmp ? cmp.n : 0;
    if (!n) return { ok: false, zh: '沒有任何可用的配對（受測者必須在兩個版本都有紀錄）。', en: 'There is no usable pair yet (a participant needs a record on both versions).' };
    if (n < 3) {
      return {
        ok: false,
        zh: '只有 ' + n + ' 組配對資料。配對 t 檢定與 Wilcoxon 符號等級檢定在少於 3 組配對時無法得到有意義的結果（也無法檢定常態性），因此這裡不做顯著性檢定。',
        en: 'Only ' + n + ' paired observation' + (n === 1 ? '' : 's') + '. A paired t-test and a Wilcoxon signed-rank test cannot give a meaningful result with fewer than 3 pairs (normality cannot be assessed either), so no significance test is reported here.'
      };
    }
    return { ok: true, zh: '', en: '' };
  }

  function normalityBlock(cmp, whatZh, whatEn) {
    var box = el('div', { class: 'result' });
    var ok = testability(cmp);
    var head = el('div', { class: 'result-head' },
      el('h3', { zh: '常態性與該採用的檢定（' + whatZh + '）', en: 'Normality and which test to report (' + whatEn + ')' })
    );
    box.appendChild(head);
    var bodyChildren = [];
    if (!ok.ok) {
      bodyChildren.push(el('p', { class: 'result-apa', zh: ok.zh, en: ok.en }));
    } else {
      var nrm = cmp.normality || {};
      var rec = cmp.recommended || nrm.recommended;
      head.appendChild(el('span', { class: 'tag ' + (rec === 'wilcoxon' ? 'tag--warn' : 'tag--teal'), zh: rec === 'wilcoxon' ? '採用 Wilcoxon' : '採用配對 t 檢定', en: rec === 'wilcoxon' ? 'Report Wilcoxon' : 'Report the paired t-test' }));
      bodyChildren.push(el('p', { class: 'result-apa', text: 'Shapiro–Wilk: W = ' + fmt(nrm.W, 3) + ', ' + fmtP(nrm.p) + ' (n = ' + nrm.n + ')' }));
      bodyChildren.push(el('p', { class: 'small', zh: nrm.zh || '', en: nrm.en || '' }));
      bodyChildren.push(el('p', {
        class: 'small muted',
        zh: rec === 'wilcoxon'
          ? '差值的常態性假設不成立（p < .05），因此本項以無母數的 Wilcoxon 符號等級檢定為主要報告結果，配對 t 檢定僅供參考。'
          : '差值未顯著偏離常態（p ≥ .05），因此本項以配對 t 檢定為主要報告結果，Wilcoxon 符號等級檢定作為穩健性佐證。',
        en: rec === 'wilcoxon'
          ? 'The differences depart from normality (p < .05), so the non-parametric Wilcoxon signed-rank test is the result to report for this comparison; the paired t-test is shown for reference only.'
          : 'The differences do not depart from normality (p ≥ .05), so the paired t-test is the result to report for this comparison, with the Wilcoxon signed-rank test as a robustness check.'
      }));
    }
    box.appendChild(el('div', { class: 'result-body' }, bodyChildren));
    return box;
  }

  function resultBlock(titleZh, titleEn, cmp, unitZh, unitEn, extraZh, extraEn) {
    var box = el('div', { class: 'result' });
    var ok = testability(cmp);
    box.appendChild(el('div', { class: 'result-head' },
      el('h3', { zh: titleZh, en: titleEn }),
      el('span', { class: 'tag', zh: 'n = ' + (cmp ? cmp.n : 0), en: 'n = ' + (cmp ? cmp.n : 0) })
    ));
    var kids = [];
    if (!ok.ok) {
      kids.push(el('p', { class: 'result-apa', zh: ok.zh, en: ok.en }));
    } else {
      kids.push(el('p', { class: 'result-apa', text: t('配對 t 檢定（新版 − 舊版）：', 'Paired t-test (new − old): ') + X.formatT(cmp.t) }));
      kids.push(el('p', { class: 'result-apa', text: t('Wilcoxon 符號等級檢定：', 'Wilcoxon signed-rank test: ') + X.formatWilcoxon(cmp.wilcoxon) }));
      kids.push(el('p', {
        class: 'small',
        zh: '平均差 ' + fmt(cmp.diff.mean, 2) + ' ' + unitZh + '（新版 − 舊版），變化 ' + (isNum(cmp.pctChange) ? fmt(cmp.pctChange * 100, 1) + '%' : '—') + '；Cohen’s d(z) = ' + fmt(cmp.t.ok ? cmp.t.dz : null, 2) + '。',
        en: 'Mean difference ' + fmt(cmp.diff.mean, 2) + ' ' + unitEn + ' (new − old), a change of ' + (isNum(cmp.pctChange) ? fmt(cmp.pctChange * 100, 1) + '%' : '—') + '; Cohen’s d(z) = ' + fmt(cmp.t.ok ? cmp.t.dz : null, 2) + '.'
      }));
    }
    if (extraZh) kids.push(el('p', { class: 'small muted', zh: extraZh, en: extraEn }));
    box.appendChild(el('div', { class: 'result-body' }, kids));
    return box;
  }

  /**
   * A neutral FACT summary, built only from the computed numbers. It never
   * says "better", never claims a cause, and phrases a non-significant result
   * as "not enough evidence", not as "no difference".
   */
  function factLines(a) {
    var out = [];
    if (!a || !a.n) {
      out.push({
        zh: '目前沒有任何資料，因此這一節沒有可以陳述的事實。',
        en: 'There is no data yet, so there is no fact to state in this section.'
      });
      return out;
    }
    var course = X.COURSE;
    out.push({
      zh: '受測者 ' + a.n + ' 位（課程要求 ' + course.minParticipants + '–' + course.maxParticipants + ' 位；目前' +
        (a.sample.status === 'below' ? '尚少 ' + a.sample.missing + ' 位' : a.sample.status === 'above' ? '已超過上限' : '在範圍內') + '）。',
      en: a.n + ' participant' + (a.n === 1 ? '' : 's') + ' (the course asks for ' + course.minParticipants + '–' + course.maxParticipants +
        '; currently ' + (a.sample.status === 'below' ? a.sample.missing + ' short' : a.sample.status === 'above' ? 'above the upper limit' : 'within range') + ').'
    });

    var ot = a.overallTime, okT = testability(ot);
    if (!okT.ok) {
      out.push({ zh: '四個任務合計時間：' + okT.zh, en: 'Total time over the four tasks: ' + okT.en });
    } else {
      var rec = ot.recommended === 'wilcoxon' ? ot.wilcoxon : ot.t;
      var sig = isNum(rec.p) && rec.p < 0.05;
      var dir = ot.diff.mean < 0 ? t('較短', 'shorter') : ot.diff.mean > 0 ? t('較長', 'longer') : t('相同', 'the same');
      out.push({
        zh: '四個任務合計時間（n = ' + ot.n + '）：舊版平均 ' + fmt(ot.old.mean, 1) + ' 秒（SD ' + fmt(ot.old.sd, 1) + '），新版平均 ' +
          fmt(ot.new.mean, 1) + ' 秒（SD ' + fmt(ot.new.sd, 1) + '），平均差 ' + fmt(ot.diff.mean, 1) + ' 秒（' + fmt(ot.pctChange * 100, 1) + '%）。' +
          (sig
            ? '在 α = .05 下達統計顯著（' + (ot.recommended === 'wilcoxon' ? X.formatWilcoxon(ot.wilcoxon) : X.formatT(ot.t)) + '），亦即新版的完成時間' + dir + '。'
            : '未達統計顯著（' + (ot.recommended === 'wilcoxon' ? X.formatWilcoxon(ot.wilcoxon) : X.formatT(ot.t)) + '），表示目前資料不足以判定兩版本的合計時間有差異；這不等於兩者沒有差異。'),
        en: 'Total time over the four tasks (n = ' + ot.n + '): old M = ' + fmt(ot.old.mean, 1) + ' s (SD ' + fmt(ot.old.sd, 1) + '), new M = ' +
          fmt(ot.new.mean, 1) + ' s (SD ' + fmt(ot.new.sd, 1) + '), mean difference ' + fmt(ot.diff.mean, 1) + ' s (' + fmt(ot.pctChange * 100, 1) + '%). ' +
          (sig
            ? 'This is statistically significant at α = .05 (' + (ot.recommended === 'wilcoxon' ? X.formatWilcoxon(ot.wilcoxon) : X.formatT(ot.t)) + '): completion time on the new version was ' + dir + '.'
            : 'This is not statistically significant (' + (ot.recommended === 'wilcoxon' ? X.formatWilcoxon(ot.wilcoxon) : X.formatT(ot.t)) + '), so the data so far cannot establish a difference in total time; that is not the same as showing there is none.')
      });
      out.push({
        zh: '這項時間比較含有順序效應：每位受測者都先做舊版、後做新版，後做的版本享有練習的好處。',
        en: 'This time comparison carries an order effect: every participant did the old version first and the new one second, and whichever version comes second benefits from practice.'
      });
    }

    var su = a.sus, okS = testability(su);
    var oi = su.oldInterp, ni = su.newInterp;
    out.push({
      zh: 'SUS 平均：舊版 ' + fmt(su.oldAll.mean, 1) + '（n = ' + su.oldAll.n + '，SD ' + fmt(su.oldAll.sd, 1) + (oi ? '，等第 ' + oi.grade + '，形容詞「' + oi.adjective.zh + '」' : '') + '），新版 ' +
        fmt(su.newAll.mean, 1) + '（n = ' + su.newAll.n + '，SD ' + fmt(su.newAll.sd, 1) + (ni ? '，等第 ' + ni.grade + '，形容詞「' + ni.adjective.zh + '」' : '') + '）。文獻跨研究平均為 ' + X.SUS_AVERAGE + ' 分。',
      en: 'Mean SUS: old ' + fmt(su.oldAll.mean, 1) + ' (n = ' + su.oldAll.n + ', SD ' + fmt(su.oldAll.sd, 1) + (oi ? ', grade ' + oi.grade + ', adjective “' + oi.adjective.en + '”' : '') + '), new ' +
        fmt(su.newAll.mean, 1) + ' (n = ' + su.newAll.n + ', SD ' + fmt(su.newAll.sd, 1) + (ni ? ', grade ' + ni.grade + ', adjective “' + ni.adjective.en + '”' : '') + '). The cross-study mean in the literature is ' + X.SUS_AVERAGE + '.'
    });
    if (!okS.ok) {
      out.push({ zh: 'SUS 兩版本比較：' + okS.zh, en: 'SUS, old vs new: ' + okS.en });
    } else {
      var recS = su.recommended === 'wilcoxon' ? su.wilcoxon : su.t;
      var sigS = isNum(recS.p) && recS.p < 0.05;
      out.push({
        zh: 'SUS 兩版本比較（n = ' + su.n + '）：平均差 ' + fmt(su.diff.mean, 1) + ' 分（新版 − 舊版）' +
          (sigS ? '，在 α = .05 下達統計顯著（' : '，未達統計顯著（') +
          (su.recommended === 'wilcoxon' ? X.formatWilcoxon(su.wilcoxon) : X.formatT(su.t)) + '）。' +
          (sigS ? '' : '目前資料不足以判定兩版本的 SUS 有差異。'),
        en: 'SUS, old vs new (n = ' + su.n + '): mean difference ' + fmt(su.diff.mean, 1) + ' points (new − old)' +
          (sigS ? ', statistically significant at α = .05 (' : ', not statistically significant (') +
          (su.recommended === 'wilcoxon' ? X.formatWilcoxon(su.wilcoxon) : X.formatT(su.t)) + ').' +
          (sigS ? '' : ' The data so far cannot establish a difference in SUS between the two versions.')
      });
    }

    var iv = a.interviews;
    out.push({
      zh: '依「兩次 SUS 中較低的一次」判定：必須訪談 ' + iv.mandatory.length + ' 位（SUS < ' + course.interviewMandatory + '），邀請訪談 ' + iv.invite.length + ' 位（SUS < ' + course.interviewInvite + '），尚無法判定 ' + iv.unknown.length + ' 位。',
      en: 'Applying the rule to the lower of each participant’s two SUS scores: ' + iv.mandatory.length + ' must be interviewed (SUS < ' + course.interviewMandatory + '), ' + iv.invite.length + ' are invited (SUS < ' + course.interviewInvite + '), and ' + iv.unknown.length + ' cannot be decided yet.'
    });

    var completion = a.tasks.map(function (task, i) {
      return 't' + (i + 1) + ' ' + (isNum(task.completion.old.rate) ? pct(task.completion.old.rate, 0) : '—') + ' → ' + (isNum(task.completion.new.rate) ? pct(task.completion.new.rate, 0) : '—');
    }).join('、');
    out.push({
      zh: '任務完成率（舊版 → 新版）：' + completion + '。',
      en: 'Task completion rate (old → new): ' + completion.replace(/、/g, '; ') + '.'
    });
    return out;
  }

  function factBlock(a, titleZh, titleEn) {
    var box = el('div', { class: 'callout' },
      el('h4', { zh: titleZh, en: titleEn }),
      el('p', { class: 'small muted', zh: '以下每一句都只由上面算出來的數字組成，由這一頁自動產生，不含任何解讀或主張。請小組在下面的欄位寫自己的討論。', en: 'Every sentence below is assembled from the numbers computed above and generated by this page. It contains no interpretation or claim. The team writes its own discussion in the field underneath.' }),
      el('ul', { class: 'ruled ruled--tight' }, factLines(a).map(function (line) {
        return el('li', {}, el('p', { class: 'small', zh: line.zh, en: line.en }));
      }))
    );
    return box;
  }

  // ════════════════════════════════════════════════════════════════════════
  // editable team text
  // ════════════════════════════════════════════════════════════════════════
  var TEAM_TEXT = [
    { node: 'text-design', id: 'results.design', titleZh: '實驗設計補充（由小組填寫）', titleEn: 'Notes on the design (written by the team)', whatZh: '招募方式、測試地點與裝置、研究者分工、同意程序，以及任何與上面流程不同的地方。', whatEn: 'How participants were recruited, where and on what device the sessions ran, who did what, the consent procedure, and anything that differed from the protocol above.' },
    { node: 'text-findings-usability', id: 'results.findings.usability', titleZh: '訪談發現：易用性', titleEn: 'Interview findings: usability', whatZh: '從逐字稿整理出的易用性發現，附上受測者編號。只寫受測者真的說過的內容。', whatEn: 'Usability findings drawn from the transcripts, with participant codes. Only what participants actually said.' },
    { node: 'text-findings-efficiency', id: 'results.findings.efficiency', titleZh: '訪談發現：效率', titleEn: 'Interview findings: efficiency', whatZh: '關於完成任務快慢、步驟多寡、卡住的地方的發現。', whatEn: 'Findings about how quickly tasks were done, how many steps were needed, and where people got stuck.' },
    { node: 'text-findings-visual', id: 'results.findings.visual', titleZh: '訪談發現：視覺設計', titleEn: 'Interview findings: visual design', whatZh: '關於版面、文字大小、顏色、圖片與可讀性的發現。', whatEn: 'Findings about layout, text size, colour, imagery and legibility.' },
    { node: 'text-findings-experience', id: 'results.findings.experience', titleZh: '訪談發現：使用體驗', titleEn: 'Interview findings: user experience', whatZh: '整體感受、信任感、願不願意繼續使用，以及讓人不想用的原因。', whatEn: 'Overall impressions, trust, willingness to keep using the app, and what would put people off.' },
    { node: 'text-discussion', id: 'results.discussion', titleZh: '討論（由小組填寫）', titleEn: 'Discussion (written by the team)', whatZh: '把上面的統計與訪談放在一起解讀：哪些結果符合設計假設、哪些不符合、可能的原因，以及順序效應與樣本規模造成的限制。', whatEn: 'Read the statistics and the interviews together: which results match the design hypothesis and which do not, the likely reasons, and the limits imposed by the order effect and the sample size.' },
    { node: 'text-conclusion', id: 'results.conclusion', titleZh: '結論（由小組填寫）', titleEn: 'Conclusion (written by the team)', whatZh: '這次測試回答了什麼、還沒回答什麼，以及下一步會改什麼。結論必須與上面的數字一致。', whatEn: 'What this test answered, what it did not, and what the team will change next. The conclusion must be consistent with the numbers above.' }
  ];

  function teamTextState() {
    if (!TC) {
      return { zh: '這一頁沒有載入 assets/team-content.js，因此無法儲存文字。', en: 'assets/team-content.js is not loaded on this page, so text cannot be saved.', canEdit: false };
    }
    var st = TC.status(), mode = st.mode;
    if (mode === 'visitor') return { zh: '唯讀：這台裝置沒有小組金鑰，顯示的是小組共用的版本。', en: 'Read-only: this device has no team key, so the shared copy is shown.', canEdit: false };
    if (mode === 'team') return { zh: '已連上小組試算表：存檔會同時存在這台裝置並與小組共用。', en: 'Connected to the team Sheet: saving keeps a copy on this device and shares it with the team.', canEdit: true };
    return { zh: '只存在這台裝置：尚未設定試算表，文字不會與其他人共用。', en: 'This device only: no Sheet is configured, so the text is not shared with anyone.', canEdit: true };
  }

  function renderTeamText(spec) {
    var host = $(spec.node);
    if (!host) return;
    S.clear(host);
    var item = TC ? TC.get(spec.id) : { zh: '', en: '', origin: 'none', updatedAt: null, dirty: false };
    var env = teamTextState();
    var body = (S.lang() === 'en' ? (item.en || item.zh) : (item.zh || item.en)) || '';

    var originZh = item.origin === 'shared' ? '目前顯示：小組共用的版本' : item.origin === 'device' ? (item.dirty ? '目前顯示：這台裝置的版本（尚未與小組共用）' : '目前顯示：這台裝置的版本') : '尚未填寫';
    var originEn = item.origin === 'shared' ? 'In effect: the copy shared with the team' : item.origin === 'device' ? (item.dirty ? 'In effect: this device’s copy (not shared with the team yet)' : 'In effect: this device’s copy') : 'Not written yet';

    host.appendChild(el('div', { class: 'teamtext-head' },
      el('h4', { zh: spec.titleZh, en: spec.titleEn }),
      el('p', { class: 'teamtext-state', zh: originZh + (item.updatedAt ? ' · ' + fmtWhen(item.updatedAt) : ''), en: originEn + (item.updatedAt ? ' · ' + fmtWhen(item.updatedAt) : '') })
    ));

    if (body.trim()) {
      host.appendChild(el('div', { class: 'prose teamtext-out' }, el('p', { text: body })));
    } else {
      host.appendChild(el('div', { class: 'slot' },
        el('p', { class: 'slot-tag', zh: '待填入 · 由小組填寫', en: 'To be filled in by the team' }),
        el('p', { class: 'slot-title', zh: spec.titleZh, en: spec.titleEn }),
        el('p', { class: 'slot-what', zh: spec.whatZh, en: spec.whatEn }),
        el('p', { class: 'slot-how', zh: '如何加入：按下方的「編輯」，中英文各寫一段，然後存檔。', en: 'How to add it: press “Edit” below, write one passage in Chinese and one in English, and save.' })
      ));
    }

    var edit = el('div', { class: 'teamtext-edit stack' });
    var zhArea = el('textarea', { class: 'textarea', id: spec.node + '-zh', spellcheck: 'false' });
    var enArea = el('textarea', { class: 'textarea', id: spec.node + '-en', spellcheck: 'false' });
    zhArea.value = item.zh || '';
    enArea.value = item.en || '';
    var saveNote = el('p', { class: 'teamtext-state', text: '' });
    edit.appendChild(el('label', { class: 'field field--wide' }, el('span', { class: 'field-label', zh: '中文', en: 'Chinese' }), zhArea));
    edit.appendChild(el('label', { class: 'field field--wide' }, el('span', { class: 'field-label', zh: 'English', en: 'English' }), enArea));
    edit.appendChild(el('div', { class: 'btn-row' },
      el('button', {
        class: 'btn btn--primary btn--small', type: 'button', zh: '存檔', en: 'Save',
        onClick: function () {
          if (!TC) return;
          saveNote.textContent = t('儲存中…', 'Saving…');
          TC.set(spec.id, { zh: zhArea.value, en: enArea.value }).then(function (r) {
            saveNote.textContent = r.ok
              ? (r.where === 'shared' ? t('已存檔並與小組共用。', 'Saved and shared with the team.') : t('已存在這台裝置。', 'Saved on this device.'))
              : (r.message || t('存檔失敗。', 'Saving failed.'));
            renderTeamText(spec);
          });
        }
      }),
      item.remote ? el('button', {
        class: 'btn btn--quiet btn--small', type: 'button', zh: '改用小組共用的版本', en: 'Use the team’s shared copy',
        onClick: function () { if (TC) { TC.useShared(spec.id); renderTeamText(spec); } }
      }) : null,
      el('button', {
        class: 'btn btn--quiet btn--small', type: 'button', zh: '收起', en: 'Close',
        onClick: function () { edit.classList.remove('is-on'); }
      })
    ));
    edit.appendChild(saveNote);

    if (env.canEdit) {
      host.appendChild(el('div', { class: 'btn-row no-print' },
        el('button', {
          class: 'btn btn--small', type: 'button', zh: body.trim() ? '編輯' : '開始填寫', en: body.trim() ? 'Edit' : 'Write this',
          onClick: function () { edit.classList.toggle('is-on'); }
        }),
        el('span', { class: 'teamtext-state', zh: env.zh, en: env.en })
      ));
      host.appendChild(edit);
    } else {
      host.appendChild(el('p', { class: 'teamtext-state no-print', zh: env.zh, en: env.en }));
    }
    S.apply(host);
  }

  function renderAllTeamText() { TEAM_TEXT.forEach(renderTeamText); }

  // ════════════════════════════════════════════════════════════════════════
  // sections
  // ════════════════════════════════════════════════════════════════════════

  function renderDesign() {
    var list = $('design-objectives');
    if (list && !list.childElementCount) {
      var name = CFG.project ? t(CFG.project.name.zh, CFG.project.name.en) : t('本專題', 'this project');
      [
        { zh: '比較「' + name + '」的舊版（現行 App 介面重現）與新版（重新設計）在相同任務上的完成時間。', en: 'Compare how long the same tasks take on the old version (the current app, recreated) and the new version (the redesign) of “' + name + '”.' },
        { zh: '以系統易用性量表（SUS）量測受測者對兩個版本的主觀易用性評分。', en: 'Measure how usable participants find each version with the System Usability Scale (SUS).' },
        { zh: '找出受測者在哪些步驟卡住、為什麼卡住，作為下一輪修改的依據。', en: 'Find the steps where participants get stuck and why, as the basis for the next round of changes.' },
        { zh: '對 SUS 偏低的受測者進行訪談，補足量化數字無法說明的原因。', en: 'Interview participants with lower SUS scores to recover the reasons the numbers cannot give.' }
      ].forEach(function (o) { list.appendChild(el('li', {}, el('p', { zh: o.zh, en: o.en }))); });
      S.apply(list);
    }

    var steps = $('design-protocol');
    if (steps && !steps.childElementCount) {
      var course = X ? X.COURSE : { minParticipants: 10, maxParticipants: 30, interviewInvite: 70, interviewMandatory: 50, sessionMinutes: 30 };
      [
        { zh: '招募 ' + course.minParticipants + '–' + course.maxParticipants + ' 位受測者，每人只參加一次，單場不超過 ' + course.sessionMinutes + ' 分鐘。', en: 'Recruit ' + course.minParticipants + '–' + course.maxParticipants + ' participants. Each takes part only once and a session lasts at most ' + course.sessionMinutes + ' minutes.' },
        { zh: '記錄基本資料：性別、年齡、系所、職業、App 使用頻率。資料只以編號保存。', en: 'Record the basics: gender, age, department, occupation and app usage frequency. Data is kept under a code only.' },
        { zh: '先在<strong>舊版</strong>依序做完四個任務，研究者以秒為單位記錄每個任務的完成時間與是否成功。', en: 'Do the four tasks in order on the <strong>old version</strong> first; the researcher records each task’s completion time in seconds and whether it succeeded.' },
        { zh: '填寫第一份 SUS（針對舊版）。', en: 'Fill in the first SUS questionnaire, about the old version.' },
        { zh: '再在<strong>新版</strong>做同樣的四個任務，同樣計時與記錄。', en: 'Do the same four tasks on the <strong>new version</strong>, timed and recorded the same way.' },
        { zh: '填寫第二份 SUS（針對新版）。', en: 'Fill in the second SUS questionnaire, about the new version.' },
        { zh: '兩次 SUS 中較低的一次低於 ' + course.interviewInvite + ' 分則邀請訪談，低於 ' + course.interviewMandatory + ' 分則必須訪談；訪談 3–5 題，涵蓋易用性、效率、視覺設計與使用體驗，錄音並轉成逐字稿。', en: 'If the lower of the two SUS scores is under ' + course.interviewInvite + ', invite the participant to an interview; under ' + course.interviewMandatory + ', the interview is required. Ask 3–5 questions covering usability, efficiency, visual design and user experience, recorded and transcribed.' },
        { zh: '把這一場存成一列資料（欄位同資料範本），匯出 CSV 或送到小組的試算表。', en: 'Save the session as one row with the columns of the data template, and export it as CSV or send it to the team’s Sheet.' }
      ].forEach(function (s, i) {
        var li = el('li', {});
        li.appendChild(el('h4', { zh: t('步驟 ', 'Step ') + (i + 1), en: 'Step ' + (i + 1) }));
        li.appendChild(el('p', { class: 'muted small l-zh', html: s.zh }));
        li.appendChild(el('p', { class: 'muted small l-en', html: s.en }));
        steps.appendChild(li);
      });
      S.apply(steps);
    }

    var tbody = $('design-tasks') && $('design-tasks').querySelector('tbody');
    if (tbody && !tbody.childElementCount) {
      (CFG.tasks || []).forEach(function (task) {
        tbody.appendChild(el('tr', {},
          el('th', {}, el('span', { class: 'mono small', text: task.key }), el('br'), el('span', { zh: task.title.zh, en: task.title.en })),
          el('td', { class: 'small', zh: task.scenario.zh, en: task.scenario.en }),
          el('td', { class: 'small' },
            el('span', { zh: task.success.zh, en: task.success.en }),
            task.answer ? el('p', { class: 'muted small mt-0', zh: '正確答案：' + task.answer.zh, en: 'Correct answer: ' + task.answer.en }) : null)
        ));
      });
      if (!(CFG.tasks || []).length) {
        tbody.appendChild(el('tr', {}, el('td', { colspan: 3, class: 'muted small', zh: '尚未載入 assets/config.js。', en: 'assets/config.js has not been loaded.' })));
      }
      S.apply(tbody);
    }
  }

  function renderParticipants() {
    var a = state.analysis;
    var statsBox = $('demo-stats');
    S.clear(statsBox);
    var d = a ? a.demographics : null;
    function named(dict) { return Object.keys(dict || {}).filter(function (k) { return k !== ''; }); }
    var genderText = d ? named(d.gender).map(function (k) { return k + ' ' + d.gender[k]; }).join(' · ') : '';
    statsBox.appendChild(statBlock({
      value: a && a.n ? a.n : null, unitZh: '位', unitEn: 'people',
      labelZh: '受測者人數 n', labelEn: 'Participants (n)',
      noteZh: '課程要求 ' + X.COURSE.minParticipants + '–' + X.COURSE.maxParticipants + ' 位',
      noteEn: 'The course asks for ' + X.COURSE.minParticipants + '–' + X.COURSE.maxParticipants
    }));
    statsBox.appendChild(statBlock({
      value: d && isNum(d.age.mean) ? fmt(d.age.mean, 1) : null, unitZh: '歲', unitEn: 'yrs',
      labelZh: '平均年齡', labelEn: 'Mean age',
      noteZh: d && isNum(d.age.sd) ? 'SD ' + fmt(d.age.sd, 1) + (isNum(d.age.min) ? '，範圍 ' + fmt(d.age.min, 0) + '–' + fmt(d.age.max, 0) : '') : null,
      noteEn: d && isNum(d.age.sd) ? 'SD ' + fmt(d.age.sd, 1) + (isNum(d.age.min) ? ', range ' + fmt(d.age.min, 0) + '–' + fmt(d.age.max, 0) : '') : null
    }));
    statsBox.appendChild(statBlock({
      value: d && named(d.gender).length ? named(d.gender).length : null, plain: true,
      labelZh: '性別類別數', labelEn: 'Gender categories',
      noteZh: genderText || null, noteEn: genderText || null
    }));
    statsBox.appendChild(statBlock({
      value: d && named(d.department).length ? named(d.department).length : null, plain: true,
      labelZh: '不同系所數', labelEn: 'Distinct departments',
      noteZh: '詳細分布見下表', noteEn: 'See the table below'
    }));
    S.apply(statsBox);

    var chartBox = $('demo-chart');
    S.clear(chartBox);
    chartBox.appendChild(chartFigure({
      titleZh: '受測者組成', titleEn: 'Who took part',
      subZh: a && a.n ? 'n = ' + a.n : t('尚無資料', 'No data yet'),
      subEn: a && a.n ? 'n = ' + a.n : 'No data yet',
      draw: function (w) { return hasData() ? drawDemographics(w, a) : emptyPlot(w, t('受測者組成', 'Who took part'), 'Who took part'); },
      noteZh: '只顯示小組實際記錄到的類別；「未填」表示該欄留空。系所與職業是自由填答，列在下方表格。',
      noteEn: 'Only the categories the team actually recorded are shown; “Not given” means the field was left blank. Department and occupation are free text and are listed in the table below.',
      table: function () {
        if (!hasData()) return null;
        var rows = [];
        demoGroups(a).forEach(function (grp) {
          grp.items.forEach(function (it) { rows.push([t(grp.zh, grp.en) + ' · ' + it.label, it.value]); });
        });
        return { head: [{ zh: '類別', en: 'Category' }, { zh: '人數', en: 'People' }], rows: rows };
      }
    }));

    var tables = $('demo-tables');
    S.clear(tables);
    function freqTable(titleZh, titleEn, dict, order) {
      var keys = Object.keys(dict || {});
      keys.sort(function (p, q) {
        var ip = order ? order.indexOf(p) : -1, iq = order ? order.indexOf(q) : -1;
        if (ip >= 0 || iq >= 0) return (ip < 0 ? 99 : ip) - (iq < 0 ? 99 : iq);
        if (dict[q] !== dict[p]) return dict[q] - dict[p];
        return p < q ? -1 : 1;
      });
      var total = keys.reduce(function (s, k) { return s + dict[k]; }, 0);
      var box = el('div', {},
        el('h3', { class: 'h4', zh: titleZh, en: titleEn }),
        el('div', { class: 'table-wrap' },
          el('table', { class: 'table table--compact' },
            el('thead', {}, el('tr', {},
              el('th', { zh: '項目', en: 'Value' }),
              el('th', { class: 'num', zh: '人數', en: 'People' }),
              el('th', { class: 'num', zh: '占比', en: 'Share' })
            )),
            el('tbody', {}, keys.length ? keys.map(function (k) {
              return el('tr', {},
                el('th', { text: k === '' ? t('未填', 'Not given') : k }),
                el('td', { class: 'num', text: String(dict[k]) }),
                el('td', { class: 'num', text: total ? pct(dict[k] / total, 0) : '—' })
              );
            }) : el('tr', {}, el('td', { colspan: 3, class: 'muted small', zh: '尚無資料', en: 'No data yet' })))
          )
        )
      );
      return box;
    }
    tables.appendChild(el('div', { class: 'cols-2' },
      freqTable('App 使用頻率', 'App usage frequency', a ? a.demographics.usage : {}, USAGE_ORDER),
      freqTable('性別', 'Gender', a ? a.demographics.gender : {}, null)
    ));
    tables.appendChild(el('div', { class: 'cols-2 mt-3' },
      freqTable('系所', 'Department', a ? a.demographics.department : {}, null),
      freqTable('職業', 'Occupation', a ? a.demographics.occupation : {}, null)
    ));
    tables.appendChild(el('p', {
      class: 'table-note',
      zh: '系所與職業只在這一頁上顯示為人數統計。發布到網站的快照只含各類別的人數，不含任何一位受測者的系所或職業。',
      en: 'Department and occupation appear on this page as counts only. The snapshot published to the site carries the counts per category and never any individual participant’s department or occupation.'
    }));
    S.apply(tables);
  }

  function renderTime() {
    var a = state.analysis;
    var statsBox = $('time-stats');
    S.clear(statsBox);
    var ot = a ? a.overallTime : null;
    statsBox.appendChild(statBlock({
      value: ot && isNum(ot.old.mean) ? fmt(ot.old.mean, 1) : null, unitZh: '秒', unitEn: 's',
      labelZh: '舊版四任務合計（平均）', labelEn: 'Old version, four tasks (mean)',
      noteZh: ot && isNum(ot.old.sd) ? 'SD ' + fmt(ot.old.sd, 1) + '，n = ' + ot.n : null,
      noteEn: ot && isNum(ot.old.sd) ? 'SD ' + fmt(ot.old.sd, 1) + ', n = ' + ot.n : null
    }));
    statsBox.appendChild(statBlock({
      value: ot && isNum(ot.new.mean) ? fmt(ot.new.mean, 1) : null, unitZh: '秒', unitEn: 's',
      labelZh: '新版四任務合計（平均）', labelEn: 'New version, four tasks (mean)',
      noteZh: ot && isNum(ot.new.sd) ? 'SD ' + fmt(ot.new.sd, 1) + '，n = ' + ot.n : null,
      noteEn: ot && isNum(ot.new.sd) ? 'SD ' + fmt(ot.new.sd, 1) + ', n = ' + ot.n : null
    }));
    statsBox.appendChild(statBlock({
      value: ot && isNum(ot.diff.mean) ? fmt(ot.diff.mean, 1) : null, unitZh: '秒', unitEn: 's',
      labelZh: '平均差（新版 − 舊版）', labelEn: 'Mean difference (new − old)',
      noteZh: '負值表示新版用的時間較短', noteEn: 'A negative value means the new version took less time'
    }));
    statsBox.appendChild(statBlock({
      value: ot && isNum(ot.pctChange) ? fmt(ot.pctChange * 100, 1) : null, unitZh: '%', unitEn: '%', plain: true,
      labelZh: '變化率', labelEn: 'Change', noteZh: '以舊版為基準', noteEn: 'Relative to the old version'
    }));
    S.apply(statsBox);

    var chartBox = $('time-chart');
    S.clear(chartBox);
    chartBox.appendChild(chartFigure({
      titleZh: '平均完成時間：舊版與新版', titleEn: 'Mean completion time: old and new',
      subZh: t('單位：秒', 'In seconds'), subEn: 'In seconds',
      legend: [
        { kind: 'old', zh: '舊版（空心點）', en: 'Old version (hollow dot)' },
        { kind: 'new', zh: '新版（實心點）', en: 'New version (filled dot)' }
      ],
      draw: function (w) { return hasData() ? drawTimeDumbbell(w, a) : emptyPlot(w, t('平均完成時間', 'Mean completion time'), 'Mean completion time'); },
      noteZh: '只計入在兩個版本都完成該任務、且兩邊都有時間紀錄的受測者，所以每一列的 n 可能不同。每位受測者都先做舊版、後做新版（課程規定的順序），因此差距中同時包含順序效應。',
      noteEn: 'Only participants who completed the task on both versions, with a time on each, are counted, so n can differ from row to row. Everyone did the old version first and the new one second, as the course requires, so the gap also contains an order effect.',
      table: function () {
        if (!hasData()) return null;
        return {
          head: [{ zh: '任務', en: 'Task' }, { zh: '舊版平均（秒）', en: 'Old mean (s)' }, { zh: '新版平均（秒）', en: 'New mean (s)' }, { zh: 'n', en: 'n' }],
          rows: timeRows(a).map(function (r) { return [r.label, fmt(r.old, 1), fmt(r.now, 1), r.n]; })
        };
      }
    }));

    // descriptive table + test table
    var box = $('time-table');
    S.clear(box);
    var rowsData = a ? a.tasks.map(function (task, i) { return { key: 't' + (i + 1), label: taskLabel(i), cmp: task, completion: task.completion }; }) : [];
    if (a) rowsData.push({ key: 'total', label: t('四個任務合計', 'All four tasks'), cmp: a.overallTime, completion: null });

    function headCell(zh, en, num) { return el('th', { class: num ? 'num' : null, zh: zh, en: en }); }
    var descTable = el('table', { class: 'table table--compact' },
      el('thead', {}, el('tr', {},
        headCell('任務', 'Task'), headCell('n', 'n', true),
        headCell('舊版 M', 'Old M', true), headCell('舊版 SD', 'Old SD', true), headCell('舊版 Mdn', 'Old Mdn', true),
        headCell('新版 M', 'New M', true), headCell('新版 SD', 'New SD', true), headCell('新版 Mdn', 'New Mdn', true),
        headCell('平均差', 'Mean diff', true), headCell('變化', 'Change', true),
        headCell('完成率 舊', 'Done, old', true), headCell('完成率 新', 'Done, new', true)
      )),
      el('tbody', {}, rowsData.length ? rowsData.map(function (r) {
        return el('tr', {},
          el('th', { text: (r.key === 'total' ? '' : r.key + ' ') + r.label }),
          el('td', { class: 'num', text: String(r.cmp.n) }),
          el('td', { class: 'num', text: fmt(r.cmp.old.mean, 1) }),
          el('td', { class: 'num', text: fmt(r.cmp.old.sd, 1) }),
          el('td', { class: 'num', text: fmt(r.cmp.old.median, 1) }),
          el('td', { class: 'num', text: fmt(r.cmp.new.mean, 1) }),
          el('td', { class: 'num', text: fmt(r.cmp.new.sd, 1) }),
          el('td', { class: 'num', text: fmt(r.cmp.new.median, 1) }),
          el('td', { class: 'num', text: fmt(r.cmp.diff.mean, 1) }),
          el('td', { class: 'num', text: isNum(r.cmp.pctChange) ? fmt(r.cmp.pctChange * 100, 1) + '%' : '—' }),
          el('td', { class: 'num', text: r.completion && isNum(r.completion.old.rate) ? pct(r.completion.old.rate, 0) + ' (' + r.completion.old.done + '/' + r.completion.old.total + ')' : '—' }),
          el('td', { class: 'num', text: r.completion && isNum(r.completion.new.rate) ? pct(r.completion.new.rate, 0) + ' (' + r.completion.new.done + '/' + r.completion.new.total + ')' : '—' })
        );
      }) : el('tr', {}, el('td', { colspan: 12, class: 'muted small', zh: '尚無資料：每一欄都會在讀入資料後自動填上。', en: 'No data yet: every column fills in automatically once data is loaded.' })))
    );
    var testTable = el('table', { class: 'table table--compact' },
      el('thead', {}, el('tr', {},
        headCell('任務', 'Task'), headCell('n', 'n', true),
        headCell('t', 't', true), headCell('df', 'df', true), headCell('p（t 檢定）', 'p (t-test)', true),
        headCell('W', 'W', true), headCell('p（Wilcoxon）', 'p (Wilcoxon)', true),
        headCell('Cohen’s d(z)', 'Cohen’s d(z)', true), headCell('95% CI（平均差）', '95% CI (mean diff)', true),
        headCell('建議採用', 'Report', true)
      )),
      el('tbody', {}, rowsData.length ? rowsData.map(function (r) {
        var cmp = r.cmp, ok = testability(cmp);
        if (!ok.ok) {
          return el('tr', {},
            el('th', { text: (r.key === 'total' ? '' : r.key + ' ') + r.label }),
            el('td', { class: 'num', text: String(cmp.n) }),
            el('td', { colspan: 8, class: 'muted small', zh: ok.zh, en: ok.en })
          );
        }
        return el('tr', {},
          el('th', { text: (r.key === 'total' ? '' : r.key + ' ') + r.label }),
          el('td', { class: 'num', text: String(cmp.n) }),
          el('td', { class: 'num', text: fmt(cmp.t.t, 2) }),
          el('td', { class: 'num', text: String(cmp.t.df) }),
          el('td', { class: 'num', text: fmtP(cmp.t.p).replace('p = ', '').replace('p ', '') }),
          el('td', { class: 'num', text: fmt(cmp.wilcoxon.W, cmp.wilcoxon.W % 1 ? 1 : 0) }),
          el('td', { class: 'num', text: fmtP(cmp.wilcoxon.p).replace('p = ', '').replace('p ', '') }),
          el('td', { class: 'num', text: fmt(cmp.t.dz, 2) }),
          el('td', { class: 'num', text: '[' + fmt(cmp.t.ci95[0], 1) + ', ' + fmt(cmp.t.ci95[1], 1) + ']' }),
          el('td', { class: 'num', zh: cmp.recommended === 'wilcoxon' ? 'Wilcoxon' : 't 檢定', en: cmp.recommended === 'wilcoxon' ? 'Wilcoxon' : 't-test' })
        );
      }) : el('tr', {}, el('td', { colspan: 10, class: 'muted small', zh: '尚無資料：讀入資料後，這裡會列出每個任務與合計的檢定結果。', en: 'No data yet: once data is loaded this lists the test for every task and for the total.' })))
    );
    box.appendChild(el('h3', { class: 'h4', zh: '敘述統計與完成率', en: 'Descriptives and completion rate' }));
    box.appendChild(el('div', { class: 'table-wrap' }, descTable));
    box.appendChild(el('p', { class: 'table-note', zh: 'M = 平均數，SD = 標準差（樣本，n−1），Mdn = 中位數。差值一律為「新版 − 舊版」，負值代表新版用時較短。完成率只計入明確記錄為完成或未完成的次數。', en: 'M = mean, SD = sample standard deviation (n−1), Mdn = median. Differences are always new − old, so a negative value means the new version took less time. Completion rates count only attempts explicitly recorded as done or not done.' }));
    box.appendChild(el('h3', { class: 'h4 mt-4', zh: '配對檢定', en: 'Paired tests' }));
    box.appendChild(el('div', { class: 'table-wrap' }, testTable));
    box.appendChild(el('p', { class: 'table-note', zh: '每位受測者在兩個版本各測一次，所以用配對檢定。p 值為雙尾。Wilcoxon 的 W 取 W+ 與 W− 的較小值；n ≤ 20 時使用精確分布。', en: 'Each participant is measured once on each version, so the tests are paired. p values are two-tailed. Wilcoxon’s W is the smaller of W+ and W−, with the exact distribution for n ≤ 20.' }));
    S.apply(box);

    var results = $('time-results');
    S.clear(results);
    results.appendChild(resultBlock('四個任務合計時間', 'Total time over the four tasks', ot,
      t('秒', 's'), 's',
      '每位受測者都先做舊版、後做新版，所以這個差距同時包含介面差異與順序效應，不能單獨當成介面改善的證據。',
      'Everyone did the old version first and the new one second, so this gap contains both the interface change and an order effect; on its own it is not evidence that the interface improved.'));
    S.apply(results);

    var norm = $('time-normality');
    S.clear(norm);
    norm.appendChild(normalityBlock(ot, '四個任務合計時間', 'total time over the four tasks'));
    S.apply(norm);
  }

  function renderSus() {
    var a = state.analysis;
    var su = a ? a.sus : null;
    var statsBox = $('sus-stats');
    S.clear(statsBox);
    var oi = su ? su.oldInterp : null, ni = su ? su.newInterp : null;
    statsBox.appendChild(statBlock({
      value: su && isNum(su.oldAll.mean) ? fmt(su.oldAll.mean, 1) : null,
      labelZh: '舊版 SUS 平均', labelEn: 'Mean SUS, old version',
      noteZh: su && oi ? 'SD ' + fmt(su.oldAll.sd, 1) + '，n = ' + su.oldAll.n + '，等第 ' + oi.grade + '，' + oi.adjective.zh + '（' + oi.acceptability.zh + '）' : null,
      noteEn: su && oi ? 'SD ' + fmt(su.oldAll.sd, 1) + ', n = ' + su.oldAll.n + ', grade ' + oi.grade + ', ' + oi.adjective.en + ' (' + oi.acceptability.en + ')' : null
    }));
    statsBox.appendChild(statBlock({
      value: su && isNum(su.newAll.mean) ? fmt(su.newAll.mean, 1) : null,
      labelZh: '新版 SUS 平均', labelEn: 'Mean SUS, new version',
      noteZh: su && ni ? 'SD ' + fmt(su.newAll.sd, 1) + '，n = ' + su.newAll.n + '，等第 ' + ni.grade + '，' + ni.adjective.zh + '（' + ni.acceptability.zh + '）' : null,
      noteEn: su && ni ? 'SD ' + fmt(su.newAll.sd, 1) + ', n = ' + su.newAll.n + ', grade ' + ni.grade + ', ' + ni.adjective.en + ' (' + ni.acceptability.en + ')' : null
    }));
    statsBox.appendChild(statBlock({
      value: su && isNum(su.diff.mean) ? fmt(su.diff.mean, 1) : null,
      labelZh: '平均差（新版 − 舊版）', labelEn: 'Mean difference (new − old)',
      noteZh: su && su.n ? 'n = ' + su.n + '（兩份問卷都填完的受測者）' : null,
      noteEn: su && su.n ? 'n = ' + su.n + ' (participants who completed both forms)' : null
    }));
    statsBox.appendChild(el('div', { class: 'stat stat--plain' },
      el('p', { class: 'stat-num', text: String(X ? X.SUS_AVERAGE : 68) }),
      el('p', { class: 'stat-label', zh: 'SUS 跨研究平均', en: 'Cross-study mean SUS' }),
      el('p', { class: 'stat-note', zh: '文獻基準（Sauro & Lewis, 2016），不是本專題的結果', en: 'Literature benchmark (Sauro & Lewis, 2016), not a result of this project' })
    ));
    S.apply(statsBox);

    var chartBox = $('sus-chart');
    S.clear(chartBox);
    chartBox.appendChild(chartFigure({
      titleZh: 'SUS 分數分布（每 10 分一組）', titleEn: 'Distribution of SUS scores (10-point bins)',
      subZh: su && su.oldAll.n ? t('舊版 n = ', 'old n = ') + su.oldAll.n + t('，新版 n = ', ', new n = ') + su.newAll.n : t('尚無資料', 'No data yet'),
      subEn: su && su.oldAll.n ? 'old n = ' + su.oldAll.n + ', new n = ' + su.newAll.n : 'No data yet',
      legend: [
        { kind: 'old', zh: '舊版', en: 'Old version' },
        { kind: 'new', zh: '新版', en: 'New version' }
      ],
      draw: function (w) { return hasData() ? drawSusDistribution(w, a) : emptyPlot(w, t('SUS 分數分布', 'Distribution of SUS scores'), 'Distribution of SUS scores'); },
      noteZh: '紅色虛線為 SUS 跨研究平均 68 分（Sauro & Lewis, 2016），是文獻基準而非本專題的結果，也不是及格線。',
      noteEn: 'The dashed red line is the cross-study mean SUS of 68 (Sauro & Lewis, 2016) — a literature benchmark, not a result of this project, and not a pass mark.',
      table: function () {
        if (!hasData()) return null;
        return {
          head: [{ zh: '分數區間', en: 'Score bin' }, { zh: '舊版人數', en: 'Old, people' }, { zh: '新版人數', en: 'New, people' }],
          rows: susBins(a).map(function (b) { return [b.from + '–' + (b.to === 100 ? 100 : b.to - 0.1), b.old, b.now]; })
        };
      }
    }));

    var box = $('sus-table');
    S.clear(box);
    function hc(zh, en, num) { return el('th', { class: num ? 'num' : null, zh: zh, en: en }); }
    var versions = su ? [
      { zh: '舊版', en: 'Old version', d: su.oldAll, interp: oi },
      { zh: '新版', en: 'New version', d: su.newAll, interp: ni }
    ] : [];
    box.appendChild(el('h3', { class: 'h4', zh: '各版本的 SUS 統計', en: 'SUS statistics per version' }));
    box.appendChild(el('div', { class: 'table-wrap' },
      el('table', { class: 'table table--compact' },
        el('thead', {}, el('tr', {},
          hc('版本', 'Version'), hc('n', 'n', true), hc('平均', 'Mean', true), hc('SD', 'SD', true),
          hc('中位數', 'Median', true), hc('最低', 'Min', true), hc('最高', 'Max', true),
          hc('等第', 'Grade', true), hc('形容詞', 'Adjective', true), hc('可接受度', 'Acceptability', true)
        )),
        el('tbody', {}, versions.length && versions[0].d.n ? versions.map(function (v) {
          return el('tr', {},
            el('th', { zh: v.zh, en: v.en }),
            el('td', { class: 'num', text: String(v.d.n) }),
            el('td', { class: 'num', text: fmt(v.d.mean, 1) }),
            el('td', { class: 'num', text: fmt(v.d.sd, 1) }),
            el('td', { class: 'num', text: fmt(v.d.median, 1) }),
            el('td', { class: 'num', text: fmt(v.d.min, 1) }),
            el('td', { class: 'num', text: fmt(v.d.max, 1) }),
            el('td', { class: 'num', text: v.interp ? v.interp.grade : '—' }),
            el('td', { class: 'num', zh: v.interp ? v.interp.adjective.zh : '—', en: v.interp ? v.interp.adjective.en : '—' }),
            el('td', { class: 'num', zh: v.interp ? v.interp.acceptability.zh : '—', en: v.interp ? v.interp.acceptability.en : '—' })
          );
        }) : el('tr', {}, el('td', { colspan: 10, class: 'muted small', zh: '尚無資料：每位受測者填完兩份 SUS 後，這裡會自動算出。', en: 'No data yet: this fills in once participants have completed both SUS forms.' })))
      )
    ));
    box.appendChild(el('p', {
      class: 'table-note',
      zh: '計分依 Brooke (1996)：奇數題分數減 1，偶數題以 5 減分數，相加後乘 2.5，範圍 0–100。等第出自 Sauro & Lewis (2016) 的常模表；形容詞取 Bangor 等人 (2009) 表 3 中平均值最接近的一項（原文並未提供分界點，引用時請說明）；可接受度為同作者的 50 / 70 分界。',
      en: 'Scored after Brooke (1996): subtract 1 from the odd-numbered items, subtract the even-numbered items from 5, add them up and multiply by 2.5, giving 0–100. Grades come from the curve in Sauro & Lewis (2016); the adjective is the nearest mean in Table 3 of Bangor et al. (2009), who publish no cut-offs — say so when quoting it; acceptability uses the same authors’ 50 / 70 boundaries.'
    }));
    S.apply(box);

    var results = $('sus-results');
    S.clear(results);
    results.appendChild(resultBlock('SUS：舊版與新版', 'SUS: old version vs new version', su, t('分', 'points'), 'points',
      '兩份問卷都在同一場次填寫，填寫順序與操作順序相同（先舊版、後新版）。',
      'Both forms were filled in during the same session, in the same order as the tasks: the old version first, then the new one.'));
    S.apply(results);

    var norm = $('sus-normality');
    S.clear(norm);
    norm.appendChild(normalityBlock(su, 'SUS 差值', 'the SUS differences'));
    S.apply(norm);
  }

  function renderInterviews() {
    var a = state.analysis;
    var box = $('interview-list');
    S.clear(box);
    var course = X ? X.COURSE : { interviewInvite: 70, interviewMandatory: 50 };
    var rows = a ? a.sus.perParticipant : [];
    var listed = rows.filter(function (p) { return p.interview === 'mandatory' || p.interview === 'invite' || p.interview === 'unknown'; });

    box.appendChild(el('div', { class: 'stats' },
      el('div', { class: 'stat' },
        el('p', { class: 'stat-num' + (a && a.n ? '' : ' is-empty'), text: a && a.n ? String(a.interviews.mandatory.length) : '—' }),
        el('p', { class: 'stat-label', zh: '必須訪談', en: 'Interview required' }),
        el('p', { class: 'stat-note', zh: '較低的 SUS < ' + course.interviewMandatory, en: 'Lower SUS < ' + course.interviewMandatory })),
      el('div', { class: 'stat' },
        el('p', { class: 'stat-num' + (a && a.n ? '' : ' is-empty'), text: a && a.n ? String(a.interviews.invite.length) : '—' }),
        el('p', { class: 'stat-label', zh: '邀請訪談', en: 'Invited to interview' }),
        el('p', { class: 'stat-note', zh: '較低的 SUS < ' + course.interviewInvite, en: 'Lower SUS < ' + course.interviewInvite })),
      el('div', { class: 'stat stat--plain' },
        el('p', { class: 'stat-num' + (state.interviews ? '' : ' is-empty'), text: state.interviews ? String(state.interviews.count) : '—' }),
        el('p', { class: 'stat-label', zh: '已載入的訪談紀錄', en: 'Interview records loaded' }),
        el('p', { class: 'stat-note', zh: '來自試算表的 interviews 工作表', en: 'From the “interviews” tab of the Sheet' }))
    ));

    function hc(zh, en, num) { return el('th', { class: num ? 'num' : null, zh: zh, en: en }); }
    var table = el('table', { class: 'table table--compact' },
      el('thead', {}, el('tr', {},
        hc('受測者', 'Participant'), hc('舊版 SUS', 'SUS old', true), hc('新版 SUS', 'SUS new', true),
        hc('較低的分數', 'Lower score', true), hc('判定', 'Rule'), hc('訪談紀錄', 'Interview record')
      )),
      el('tbody', {}, listed.length ? listed.map(function (p) {
        var lower = (isNum(p.old) && isNum(p.new)) ? Math.min(p.old, p.new) : (isNum(p.old) ? p.old : isNum(p.new) ? p.new : null);
        var label = X.INTERVIEW_LABELS[p.interview] || { zh: '—', en: '—' };
        var has = state.interviews ? !!state.interviews.ids[p.id] : null;
        return el('tr', { class: p.interview === 'mandatory' ? 'is-flag-mandatory' : p.interview === 'invite' ? 'is-flag-invite' : null },
          el('th', { class: 'mono', text: p.id }),
          el('td', { class: 'num', text: fmt(p.old, 1) }),
          el('td', { class: 'num', text: fmt(p.new, 1) }),
          el('td', { class: 'num', text: fmt(lower, 1) }),
          el('td', { class: 'small', zh: label.zh, en: label.en }),
          el('td', { class: 'small' }, has === null
            ? el('span', { class: 'muted', zh: '未載入訪談資料', en: 'No interview data loaded' })
            : el('span', { class: 'status ' + (has ? 'status--done' : 'status--todo'), zh: has ? '已有紀錄' : '尚無紀錄', en: has ? 'Recorded' : 'Not yet' }))
        );
      }) : el('tr', {}, el('td', {
        colspan: 6, class: 'muted small',
        zh: a && a.n ? '目前沒有任何受測者落在訪談門檻之下，也沒有未完成的 SUS。' : '尚無資料：名單會在讀入資料後，依兩次 SUS 中較低的一次自動產生。',
        en: a && a.n ? 'No participant currently falls below an interview threshold and no SUS form is incomplete.' : 'No data yet: the list is derived automatically from the lower of each participant’s two SUS scores once data is loaded.'
      })))
    );
    box.appendChild(el('h3', { class: 'h4 mt-4', zh: '應訪談名單（自動產生）', en: 'Who should be interviewed (derived automatically)' }));
    box.appendChild(el('div', { class: 'table-wrap' }, table));
    box.appendChild(el('p', {
      class: 'table-note',
      zh: '名單依「兩次 SUS 中較低的一次」判定：低於 ' + course.interviewMandatory + ' 分為必須訪談，低於 ' + course.interviewInvite + ' 分為邀請訪談。任一份 SUS 未填完的受測者列為「SUS 未完成」，需要補完才能判定。「訪談紀錄」一欄只有在載入試算表的 interviews 工作表後才會顯示。',
      en: 'The list applies the rule to the lower of each participant’s two SUS scores: under ' + course.interviewMandatory + ' the interview is required, under ' + course.interviewInvite + ' the participant is invited. Anyone with an unfinished SUS form is listed as “SUS incomplete” and cannot be decided until it is completed. The “Interview record” column appears only once the “interviews” tab of the Sheet has been loaded.'
    }));
    S.apply(box);

    // raw answers, grouped by question, collapsed, with nothing identifying
    var ans = $('interview-answers');
    S.clear(ans);
    ans.appendChild(el('h3', { class: 'h4 mt-4', zh: '訪談原始回答', en: 'Raw interview answers' }));
    if (!state.interviews || !state.interviews.questions.length) {
      ans.appendChild(el('p', {
        class: 'muted small',
        zh: '尚未載入訪談紀錄。把資料來源切到「團隊試算表」後，這裡會列出 interviews 工作表裡每一題的回答（預設收合，且不顯示任何可辨識身分的欄位）。錄音檔與逐字稿不會經過這個網站。',
        en: 'No interview records loaded yet. Switch the data source to “the team Sheet” and the answers to each question in the “interviews” tab are listed here — collapsed by default, with no identifying column shown. Recordings and transcripts never pass through this site.'
      }));
    } else {
      ans.appendChild(el('p', {
        class: 'muted small',
        zh: '以下是逐字輸入的原始回答，依題目分組、預設收合，不顯示受測者編號或任何可辨識身分的欄位。整理後的發現請寫在下面四個主題裡。',
        en: 'These are the answers exactly as typed, grouped by question and collapsed by default, with no participant code or identifying column shown. Write the synthesised findings under the four topics below.'
      }));
      state.interviews.questions.forEach(function (q) {
        ans.appendChild(el('details', { class: 'disclosure' },
          el('summary', { text: q.label + '（' + q.answers.length + '）' }),
          el('ul', { class: 'ruled ruled--tight' }, q.answers.map(function (text) {
            return el('li', {}, el('p', { class: 'small', text: text }));
          }))
        ));
      });
    }
    S.apply(ans);
  }

  function renderFacts() {
    var a = state.analysis;
    var d = $('discussion-facts');
    S.clear(d);
    d.appendChild(factBlock(a, '自動產生的事實摘要（供討論用，不含解讀）', 'Auto-generated fact summary (for the discussion; no interpretation)'));
    S.apply(d);
    var c = $('conclusion-facts');
    S.clear(c);
    c.appendChild(factBlock(a, '自動產生的事實摘要（供結論核對）', 'Auto-generated fact summary (to check the conclusion against)'));
    S.apply(c);
  }

  // ════════════════════════════════════════════════════════════════════════
  // the statistics summary CSV
  // ════════════════════════════════════════════════════════════════════════
  function statsCSV() {
    var a = state.analysis;
    var head = ['section', 'item', 'n', 'old_mean', 'old_sd', 'old_median', 'new_mean', 'new_sd', 'new_median',
      'mean_diff_new_minus_old', 'pct_change', 't', 'df', 'p_t', 'wilcoxon_W', 'p_wilcoxon', 'cohens_dz',
      'ci95_low', 'ci95_high', 'recommended_test', 'completion_rate_old', 'completion_rate_new', 'note'];
    var fixtureNote = isFixture() ? 'SYNTHETIC FIXTURE — not study results' : '';
    var lines = [csvLine(head)];
    if (!a) return '﻿' + lines.join('\r\n') + '\r\n';

    function cmpRow(section, item, cmp, completion) {
      var ok = testability(cmp);
      lines.push(csvLine([
        section, item, cmp.n,
        csvNum(cmp.old.mean), csvNum(cmp.old.sd), csvNum(cmp.old.median),
        csvNum(cmp.new.mean), csvNum(cmp.new.sd), csvNum(cmp.new.median),
        csvNum(cmp.diff.mean), csvNum(isNum(cmp.pctChange) ? cmp.pctChange * 100 : null),
        ok.ok ? csvNum(cmp.t.t) : '', ok.ok ? cmp.t.df : '', ok.ok ? csvNum(cmp.t.p, 6) : '',
        ok.ok ? csvNum(cmp.wilcoxon.W, 1) : '', ok.ok ? csvNum(cmp.wilcoxon.p, 6) : '',
        ok.ok ? csvNum(cmp.t.dz) : '',
        ok.ok ? csvNum(cmp.t.ci95[0]) : '', ok.ok ? csvNum(cmp.t.ci95[1]) : '',
        ok.ok ? cmp.recommended : 'none (' + cmp.n + ' pairs)',
        completion && isNum(completion.old.rate) ? csvNum(completion.old.rate, 4) : '',
        completion && isNum(completion.new.rate) ? csvNum(completion.new.rate, 4) : '',
        ok.ok ? fixtureNote : (fixtureNote ? fixtureNote + ' / ' : '') + ok.en
      ]));
    }
    a.tasks.forEach(function (task, i) { cmpRow('task_time_seconds', 't' + (i + 1) + ' ' + (task.en || ''), task, task.completion); });
    cmpRow('task_time_seconds', 'total_all_four_tasks', a.overallTime, null);
    cmpRow('sus_points', 'sus_old_vs_new', a.sus, null);

    lines.push(csvLine(['sample', 'participants', a.n, '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', fixtureNote]));
    lines.push(csvLine(['sus_points', 'sus_old_all_respondents', a.sus.oldAll.n, csvNum(a.sus.oldAll.mean), csvNum(a.sus.oldAll.sd), csvNum(a.sus.oldAll.median),
      '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', (a.sus.oldInterp ? 'grade ' + a.sus.oldInterp.grade + '; ' + a.sus.oldInterp.adjective.en + '; ' : '') + fixtureNote]));
    lines.push(csvLine(['sus_points', 'sus_new_all_respondents', a.sus.newAll.n, '', '', '', csvNum(a.sus.newAll.mean), csvNum(a.sus.newAll.sd), csvNum(a.sus.newAll.median),
      '', '', '', '', '', '', '', '', '', '', '', '', '', (a.sus.newInterp ? 'grade ' + a.sus.newInterp.grade + '; ' + a.sus.newInterp.adjective.en + '; ' : '') + fixtureNote]));
    lines.push(csvLine(['sus_points', 'sus_cross_study_mean_reference', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '',
      'SUS = ' + X.SUS_AVERAGE + ' (Sauro & Lewis, 2016) — literature benchmark, not a result of this project']));
    lines.push(csvLine(['interviews', 'mandatory_lower_sus_below_' + X.COURSE.interviewMandatory, a.interviews.mandatory.length, '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', fixtureNote]));
    lines.push(csvLine(['interviews', 'invited_lower_sus_below_' + X.COURSE.interviewInvite, a.interviews.invite.length, '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', fixtureNote]));
    lines.push(csvLine(['interviews', 'sus_incomplete', a.interviews.unknown.length, '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', fixtureNote]));
    lines.push(csvLine(['demographics', 'age', a.demographics.age.n, csvNum(a.demographics.age.mean), csvNum(a.demographics.age.sd), csvNum(a.demographics.age.median),
      '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', 'min ' + csvNum(a.demographics.age.min, 0) + ', max ' + csvNum(a.demographics.age.max, 0) + '; ' + fixtureNote]));
    ['gender', 'usage', 'department', 'occupation'].forEach(function (key) {
      var dict = a.demographics[key];
      Object.keys(dict).forEach(function (value) {
        lines.push(csvLine(['demographics', key + ': ' + (value || '(blank)'), dict[value], '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', fixtureNote]));
      });
    });
    lines.push(csvLine(['method', 'order', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '',
      'Every participant used the OLD version first and the NEW version second (course requirement); no counterbalancing, so practice favours the second version.']));
    lines.push(csvLine(['method', 'interview_rule_basis', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '',
      'The interview thresholds are applied to the LOWER of each participant’s two SUS scores.']));
    return '﻿' + lines.join('\r\n') + '\r\n';
  }

  // ════════════════════════════════════════════════════════════════════════
  // publishing
  // ════════════════════════════════════════════════════════════════════════
  function buildSnapshot() {
    var a = state.analysis;
    if (!a) return null;
    function cmpOut(cmp) {
      var ok = testability(cmp);
      return {
        n: cmp.n,
        old: { n: cmp.old.n, mean: cmp.old.mean, sd: cmp.old.sd, median: cmp.old.median, min: cmp.old.min, max: cmp.old.max },
        new: { n: cmp.new.n, mean: cmp.new.mean, sd: cmp.new.sd, median: cmp.new.median, min: cmp.new.min, max: cmp.new.max },
        meanDiff: cmp.diff.mean, sdDiff: cmp.diff.sd, pctChange: cmp.pctChange,
        t: ok.ok ? { t: cmp.t.t, df: cmp.t.df, p: cmp.t.p, dz: cmp.t.dz, ci95: cmp.t.ci95 } : null,
        wilcoxon: ok.ok ? { W: cmp.wilcoxon.W, z: cmp.wilcoxon.z, p: cmp.wilcoxon.p, method: cmp.wilcoxon.method, r: cmp.wilcoxon.r } : null,
        normality: ok.ok ? { W: cmp.normality.W, p: cmp.normality.p, recommended: cmp.recommended } : null,
        tested: ok.ok, reason: ok.ok ? '' : ok.en
      };
    }
    function counts(dict) {
      var out = {};
      Object.keys(dict).forEach(function (k) { out[k || '(blank)'] = dict[k]; });
      return out;
    }
    var text = {};
    if (TC) TEAM_TEXT.forEach(function (spec) { var it = TC.get(spec.id); if (it.zh || it.en) text[spec.id] = { zh: it.zh, en: it.en }; });

    return {
      v: 1,
      generatedAt: new Date().toISOString(),
      statsVersion: X.VERSION,
      source: state.source,
      n: a.n,
      // The CSV the page recomputes everything from: ONLY the participant code,
      // the task times with their completed flags, and the two SUS scores.
      participants: a.sus.perParticipant.map(function (p, i) {
        var row = state.participants[i];
        return {
          participant_id: p.id,
          tasks: row ? row.tasks.map(function (c) { return { old: c.old.sec, oldDone: c.old.done, new: c.new.sec, newDone: c.new.done }; }) : [],
          susOld: p.old, susNew: p.new, interview: p.interview
        };
      }),
      statistics: {
        tasks: a.tasks.map(function (task, i) {
          var o = cmpOut(task);
          o.key = 't' + (i + 1);
          o.completion = { old: task.completion.old, new: task.completion.new };
          return o;
        }),
        overallTime: cmpOut(a.overallTime),
        sus: (function () {
          var o = cmpOut(a.sus);
          o.oldAll = { n: a.sus.oldAll.n, mean: a.sus.oldAll.mean, sd: a.sus.oldAll.sd, median: a.sus.oldAll.median };
          o.newAll = { n: a.sus.newAll.n, mean: a.sus.newAll.mean, sd: a.sus.newAll.sd, median: a.sus.newAll.median };
          o.oldGrade = a.sus.oldInterp ? a.sus.oldInterp.grade : null;
          o.newGrade = a.sus.newInterp ? a.sus.newInterp.grade : null;
          return o;
        })(),
        interviews: { mandatory: a.interviews.mandatory.length, invite: a.interviews.invite.length, unknown: a.interviews.unknown.length, basis: 'lower of the two SUS scores' }
      },
      // AGGREGATED demographics only — counts per category, never a per-participant
      // department or occupation.
      demographics: {
        gender: counts(a.demographics.gender),
        usage: counts(a.demographics.usage),
        departmentCounts: counts(a.demographics.department),
        occupationCounts: counts(a.demographics.occupation),
        age: { n: a.demographics.age.n, mean: a.demographics.age.mean, sd: a.demographics.age.sd, min: a.demographics.age.min, max: a.demographics.age.max, median: a.demographics.age.median }
      },
      text: text,
      method: {
        order: 'Every participant used the OLD version first and the NEW version second (course requirement); no counterbalancing.',
        interviewRule: 'The thresholds (invite < 70, mandatory < 50) are applied to the LOWER of each participant’s two SUS scores.'
      }
    };
  }

  function renderPublish() {
    var host = $('publish-box');
    if (!host) return;
    S.clear(host);
    var note = el('p', { class: 'small', text: '' });

    if (!hasEndpoint()) {
      host.appendChild(el('p', { class: 'small', zh: '這台裝置沒有設定試算表，所以沒有東西可以發布。資料與文字都只留在這台裝置。設定方式見「資料收集設定」。', en: 'No Sheet is configured on this device, so there is nothing to publish. Data and text stay on this device. See “Data collection” to set one up.' }));
      host.appendChild(el('div', { class: 'btn-row' }, el('a', { class: 'btn btn--small', href: 'sheets.html', zh: '前往資料收集設定', en: 'Go to data collection setup' })));
      S.apply(host);
      return;
    }
    if (!hasKey()) {
      host.appendChild(el('p', { class: 'small', zh: '這台裝置沒有小組金鑰，只能讀取小組已發布的快照，不能發布。', en: 'This device has no team key: it can read the snapshot the team published, but cannot publish.' }));
      S.apply(host);
      return;
    }

    var fixture = isFixture();
    var listHost = el('div', { class: 'stack' });
    listHost.appendChild(el('h4', { zh: '按下「發布」後，下面這些會變成公開內容', en: 'Pressing “Publish” makes exactly this public' }));
    listHost.appendChild(el('ul', { class: 'ruled ruled--tight' }, [
      { zh: '這一頁算出的所有統計數字：每個任務與合計的 n、平均、標準差、中位數、平均差、變化率、t/df/p、Wilcoxon W/p、Cohen’s d 與 95% 信賴區間，以及完成率。', en: 'Every statistic computed on this page: n, mean, SD, median, mean difference, percent change, t/df/p, Wilcoxon W/p, Cohen’s d and the 95% confidence interval for each task and for the total, plus the completion rates.' },
      { zh: '以受測者編號為鍵的匿名資料：四個任務在兩個版本的秒數與完成與否，以及兩次 SUS 分數。', en: 'Anonymous per-participant data keyed by participant code: the four task times and completed flags on both versions, and the two SUS scores.' },
      { zh: '基本資料只以「各類別人數」發布：性別、使用頻率、系所與職業的人數統計，以及年齡的 n／平均／標準差／範圍。<strong>不含任何一位受測者的系所或職業</strong>。', en: 'Demographics are published as counts only: how many people per gender, usage frequency, department and occupation, plus age n / mean / SD / range. <strong>No individual participant’s department or occupation is included.</strong>' },
      { zh: '小組寫的文字：實驗設計補充、四個主題的訪談發現、討論與結論。', en: 'The team’s own text: the notes on the design, the findings under the four topics, the discussion and the conclusion.' },
      { zh: '發布時間（由試算表記錄）與方法註記（順序效應、訪談門檻取較低分）。', en: 'The publish time (recorded by the Sheet) and the method notes (the order effect, and that the interview threshold uses the lower score).' }
    ].map(function (line) {
      return el('li', {}, el('p', { class: 'small l-zh', html: line.zh }), el('p', { class: 'small l-en', html: line.en }));
    })));
    listHost.appendChild(el('p', { class: 'small', zh: '不會發布：備註欄、訪談原始回答、錄音檔、逐字稿，以及任何姓名或聯絡方式。', en: 'Not published: the notes column, the raw interview answers, recordings, transcripts, and any name or contact detail.' }));

    var confirmBox = el('div', { class: 'stack', style: { display: 'none' } },
      listHost,
      el('div', { class: 'btn-row' },
        el('button', {
          class: 'btn btn--primary btn--small', type: 'button', zh: '確認發布', en: 'Confirm and publish',
          onClick: function () {
            var snap = buildSnapshot();
            if (!snap) { note.textContent = t('沒有可以發布的資料。', 'There is nothing to publish.'); return; }
            note.textContent = t('發布中…', 'Publishing…');
            sheetCall('publish', snap).then(function (r) {
              note.textContent = r.ok ? t('已發布。發布時間：', 'Published at ') + fmtWhen(r.publishedAt) : (r.message || t('發布失敗。', 'Publishing failed.'));
              if (r.ok) confirmBox.style.display = 'none';
            });
          }
        }),
        el('button', { class: 'btn btn--quiet btn--small', type: 'button', zh: '取消', en: 'Cancel', onClick: function () { confirmBox.style.display = 'none'; } })
      )
    );

    host.appendChild(el('div', { class: 'btn-row' },
      el('button', {
        class: 'btn btn--small', type: 'button', disabled: fixture || !hasData(),
        zh: '發布到網站', en: 'Publish to the site',
        onClick: function () { confirmBox.style.display = ''; }
      }),
      el('button', {
        class: 'btn btn--danger btn--small', type: 'button',
        zh: '取消發布', en: 'Unpublish',
        onClick: function () {
          note.textContent = t('處理中…', 'Working…');
          sheetCall('unpublish').then(function (r) {
            note.textContent = r.ok ? t('已取消發布，網站上不再顯示快照。', 'Unpublished: the snapshot is no longer on the site.') : (r.message || t('取消發布失敗。', 'Unpublishing failed.'));
          });
        }
      })
    ));
    if (fixture) {
      host.appendChild(el('p', { class: 'small', zh: '目前載入的是合成測試資料，不能發布。請先切換到真實的資料來源。', en: 'The synthetic fixture is loaded, so publishing is refused. Switch to a real data source first.' }));
    } else if (!hasData()) {
      host.appendChild(el('p', { class: 'small', zh: '還沒有資料可以發布。', en: 'There is no data to publish yet.' }));
    }
    host.appendChild(confirmBox);
    host.appendChild(note);
    S.apply(host);
  }

  // ════════════════════════════════════════════════════════════════════════
  // the data-source control
  // ════════════════════════════════════════════════════════════════════════
  var SOURCES = [
    { id: 'device', zh: '這台裝置', en: 'This device' },
    { id: 'sheet', zh: '團隊試算表', en: 'The team Sheet' },
    { id: 'paste', zh: '貼上／上傳', en: 'Paste or upload' },
    { id: 'published', zh: '已發布的快照', en: 'Published snapshot' },
    { id: 'fixture', zh: '合成測試資料', en: 'Synthetic fixture' }
  ];

  function renderSource() {
    var seg = $('source-seg');
    S.clear(seg);
    SOURCES.forEach(function (s) {
      var disabled = (s.id === 'sheet' && !hasKey()) || (s.id === 'published' && !hasEndpoint());
      seg.appendChild(el('button', {
        type: 'button', 'aria-pressed': state.source === s.id ? 'true' : 'false',
        disabled: disabled, zh: s.zh, en: s.en,
        onClick: function () {
          if (s.id === 'fixture') {
            var okToLoad = window.confirm(t(
              '要載入合成測試資料嗎？\n\n這 ' + SYNTHETIC_FIXTURE_ROW_COUNT + ' 列資料是為了檢查統計與圖表而編造的，不是受測者、也不是實驗結果。載入後整頁會出現「合成測試資料」的警示橫幅，列印時每一頁都會標示。',
              'Load the synthetic fixture?\n\nThese ' + SYNTHETIC_FIXTURE_ROW_COUNT + ' rows were made up to check the statistics and the charts. They are not participants and not study results. While they are loaded the page carries a “synthetic fixture” banner, and every printed page is stamped.'
            ));
            if (!okToLoad) return;
          }
          selectSource(s.id);
        }
      }));
    });
    S.apply(seg);

    var actions = $('source-actions');
    S.clear(actions);
    if (state.source === 'sheet' || state.source === 'published') {
      actions.appendChild(el('button', {
        class: 'btn btn--small', type: 'button', zh: '重新整理', en: 'Reload',
        onClick: function () { selectSource(state.source); }
      }));
    }
    if (state.source === 'device') {
      actions.appendChild(el('button', {
        class: 'btn btn--small', type: 'button', zh: '重新整理', en: 'Reload',
        onClick: function () { selectSource('device'); }
      }));
      actions.appendChild(el('a', { class: 'btn btn--small', href: 'test.html', zh: '前往測試工具', en: 'Go to the testing kit' }));
    }
    if (isFixture()) {
      actions.appendChild(el('button', {
        class: 'btn btn--danger btn--small', type: 'button', zh: '移除合成測試資料', en: 'Remove the synthetic fixture',
        onClick: function () { selectSource('device'); }
      }));
    }
    S.apply(actions);

    var paste = $('source-paste');
    if (paste) paste.classList.toggle('is-on', state.source === 'paste');

    var status = $('source-status');
    S.clear(status);
    var pairs = [];
    var srcLabel = { device: { zh: '這台裝置（localStorage）', en: 'This device (localStorage)' }, sheet: { zh: '團隊 Google 試算表', en: 'The team’s Google Sheet' }, paste: { zh: '貼上或上傳的文字', en: 'Pasted or uploaded text' }, published: { zh: '小組發布的快照（唯讀）', en: 'The team’s published snapshot (read-only)' }, fixture: { zh: '合成測試資料（非研究結果）', en: 'Synthetic fixture (not study results)' }, none: { zh: '尚未選擇', en: 'Not chosen yet' } }[state.source] || { zh: '—', en: '—' };
    pairs.push([{ zh: '目前來源', en: 'Source in use' }, srcLabel]);
    pairs.push([{ zh: '受測者列數', en: 'Rows read' }, { zh: String(state.participants.length), en: String(state.participants.length) }]);
    pairs.push([{ zh: '讀取時間', en: 'Loaded at' }, { zh: state.loadedAt ? fmtWhen(state.loadedAt) : '—', en: state.loadedAt ? fmtWhen(state.loadedAt) : '—' }]);
    if (state.publishedAt) pairs.push([{ zh: '快照發布時間', en: 'Snapshot published at' }, { zh: fmtWhen(state.publishedAt), en: fmtWhen(state.publishedAt) }]);
    pairs.push([{ zh: '訪談紀錄', en: 'Interview records' }, { zh: state.interviews ? String(state.interviews.count) + ' 筆' : '未載入', en: state.interviews ? String(state.interviews.count) : 'not loaded' }]);
    pairs.push([{ zh: '統計程式', en: 'Statistics' }, { zh: 'UXStats ' + (X ? X.VERSION : '—'), en: 'UXStats ' + (X ? X.VERSION : '—') }]);
    var dl = el('dl', {});
    pairs.forEach(function (p) {
      dl.appendChild(el('dt', { zh: p[0].zh, en: p[0].en }));
      dl.appendChild(el('dd', { zh: p[1].zh, en: p[1].en }));
    });
    status.appendChild(dl);
    if (state.busy) status.appendChild(el('p', { class: 'mt-1', zh: '讀取中…', en: 'Loading…' }));
    if (state.message) status.appendChild(el('p', { class: 'mt-1', text: state.message }));
    if (!hasEndpoint()) {
      status.appendChild(el('p', { class: 'mt-1 l-zh' }, document.createTextNode('尚未設定小組試算表，因此「團隊試算表」與「已發布的快照」無法使用。'), el('a', { href: 'sheets.html', text: '前往設定' }), document.createTextNode('。')));
      status.appendChild(el('p', { class: 'mt-1 l-en' }, document.createTextNode('No team Sheet is configured, so “The team Sheet” and “Published snapshot” are unavailable. '), el('a', { href: 'sheets.html', text: 'Set one up' }), document.createTextNode('.')));
    }
    S.apply(status);

    var issues = $('source-issues');
    S.clear(issues);
    var parse = state.parse;
    if (parse && parse.issues && parse.issues.length) {
      var shown = parse.issues.slice(0, 40);
      issues.appendChild(el('h3', { class: 'eyebrow mt-3', zh: '資料檢查（' + parse.errors.length + ' 個錯誤、' + parse.warnings.length + ' 個提醒）', en: 'Data check (' + parse.errors.length + ' errors, ' + parse.warnings.length + ' warnings)' }));
      issues.appendChild(el('ul', { class: 'issue-list' }, shown.map(function (i) {
        return el('li', { class: i.severity === 'error' ? 'is-error' : 'is-warning', zh: i.zh, en: i.en });
      })));
      if (parse.issues.length > shown.length) {
        issues.appendChild(el('p', { class: 'small muted', zh: '另有 ' + (parse.issues.length - shown.length) + ' 筆未列出。', en: (parse.issues.length - shown.length) + ' more not listed.' }));
      }
      S.apply(issues);
    }
  }

  function renderEmptyNotice() {
    var host = $('empty-notice');
    if (!host) return;
    S.clear(host);
    if (hasData()) return;
    var box = el('div', { class: 'rep-empty' },
      el('h3', { class: 'h4', zh: '還沒有資料，所以每個數字都是「—」', en: 'No data yet, so every figure reads “—”' }),
      el('p', { class: 'small', zh: '這一頁不會放任何示範數字。報告的結構已經完整，數字會在資料進來之後自己長出來。', en: 'This page shows no sample numbers. The structure of the report is already complete; the figures appear by themselves once data arrives.' }),
      el('ol', { class: 'small' },
        el('li', {}, el('span', { zh: '用「測試工具」跑一場測試，資料會存在這台裝置。', en: 'Run a session in the testing kit; the row is saved on this device.' })),
        el('li', {}, el('span', { zh: '或把小組 Google 試算表裡的資料整段複製，貼到上面的「貼上／上傳」。', en: 'Or copy the rows out of the team’s Google Sheet and paste them into “Paste or upload” above.' })),
        el('li', {}, el('span', { zh: '或在「資料收集設定」填好試算表位址與金鑰，再切換到「團隊試算表」。', en: 'Or set the Sheet address and key in “Data collection” and switch to “The team Sheet”.' })),
        el('li', {}, el('span', { zh: '只想檢查算式與圖表有沒有畫對，才按「合成測試資料」——它會被清楚標示為非實驗結果。', en: 'Only to check that the maths and the charts are right, press “Synthetic fixture” — it is clearly marked as not being study results.' }))
      )
    );
    host.appendChild(box);
    S.apply(host);
  }

  // ════════════════════════════════════════════════════════════════════════
  // render
  // ════════════════════════════════════════════════════════════════════════
  function render() {
    var fixture = isFixture();
    document.documentElement.setAttribute('data-fixture', fixture ? '1' : '0');
    setHidden($('fixture-banner'), !fixture);

    stopCharts();
    renderSource();
    renderDesign();
    renderParticipants();
    renderTime();
    renderSus();
    renderInterviews();
    renderFacts();
    renderPublish();
    renderEmptyNotice();
  }

  // ════════════════════════════════════════════════════════════════════════
  // wiring
  // ════════════════════════════════════════════════════════════════════════
  S.ready(function () {
    if (!X) {
      var host = $('source-status');
      if (host) host.appendChild(el('p', { class: 'small', zh: '統計程式 assets/stats.js 沒有載入，這一頁無法計算任何數字。', en: 'assets/stats.js is not loaded, so this page cannot compute anything.' }));
      return;
    }

    var pasteText = $('paste-text'), pasteInput = $('paste-input');
    var saved = pasteStore.get({}) || {};
    if (pasteText && saved.text) pasteText.value = saved.text;

    if (pasteText) {
      $('paste-use').addEventListener('click', function () { selectSource('paste'); });
      $('paste-clear').addEventListener('click', function () {
        pasteText.value = '';
        pasteStore.remove();
        if (state.source === 'paste') { clearData('paste'); analyse(); render(); }
      });
      $('paste-file').addEventListener('click', function () { pasteInput.click(); });
      pasteInput.addEventListener('change', function () {
        var file = pasteInput.files && pasteInput.files[0];
        if (!file) return;
        S.readFile(file).then(function (text) {
          pasteText.value = text || '';
          selectSource('paste');
        });
      });
    }

    var csvBtn = $('export-csv');
    if (csvBtn) csvBtn.addEventListener('click', function () {
      var stamp = new Date().toISOString().slice(0, 10);
      S.download((isFixture() ? 'SYNTHETIC-FIXTURE-' : '') + 'watsons-usability-statistics-' + stamp + '.csv', statsCSV());
    });

    S.onLang(function () { render(); renderAllTeamText(); });
    if (TC) TC.onChange(renderAllTeamText);

    // first paint with no data, so the structure is on screen immediately
    analyse();
    render();
    renderAllTeamText();

    if (TC) TC.load().then(renderAllTeamText);

    var remembered = (sourceStore.get({}) || {}).source;
    if (remembered && LOADERS[remembered] && remembered !== 'fixture') {
      selectSource(remembered, false);
    } else {
      selectSource('device', false).then(function (ok) {
        if (!ok && hasEndpoint() && !hasKey()) selectSource('published', false);
      });
    }
  });
})();
