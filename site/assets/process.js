/*!
 * PROCESS PAGE (index.html) — three small jobs, nothing else.
 *
 *  1. [data-cfg="path.in.UX_CONFIG"]  → the bilingual string from assets/config.js, so the project
 *     name and the course title are written once, in config.js, and never copied into the markup.
 *  2. #task-list  → the four usability-test tasks from UX_CONFIG.tasks: title, scenario and success
 *     criterion. The expected ANSWERS are deliberately never rendered: participants may read this
 *     page, and an answer on screen would invalidate the task.
 *  3. The 00–05 rail markers → derived from the page itself, never hard-coded optimism. A stage is
 *     "done" when it holds real content and nothing is waiting; "partly done" when it holds both;
 *     "to be filled in" when all it has is empty slots and unrendered research mounts. Recomputed
 *     when assets/research.js fills a mount, so the rail stays truthful either way.
 *
 * Loads after assets/config.js, research-data.js and research.js. Every one of them may be absent:
 * nothing here throws if UX_CONFIG or UX_RESEARCH is missing.
 */
(function () {
  'use strict';
  var S = window.Site;
  if (!S) return;

  /* ── 1. strings that live in config.js ──────────────────────────────── */
  function pick(path) {
    var node = window.UX_CONFIG, parts = String(path).split('.'), i;
    for (i = 0; i < parts.length; i++) {
      if (!node || typeof node !== 'object') return null;
      node = node[parts[i]];
    }
    return node && typeof node === 'object' && (node.zh || node.en) ? node : null;
  }
  function fillConfig() {
    S.$$('[data-cfg]').forEach(function (el) {
      var v = pick(el.getAttribute('data-cfg'));
      if (!v) return; // no config: the markup keeps the text it was written with
      el.setAttribute('data-zh', v.zh || v.en || '');
      el.setAttribute('data-en', v.en || v.zh || '');
      S.apply(el);
    });
  }

  /* ── 2. the four tasks (never the answers) ──────────────────────────── */
  function renderTasks() {
    var list = document.getElementById('task-list');
    var tasks = window.UX_CONFIG && window.UX_CONFIG.tasks;
    if (!list || !tasks || !tasks.length) return;
    S.clear(list);
    tasks.forEach(function (t, i) {
      var n = String(t.id != null ? t.id : i + 1);
      list.appendChild(S.el('li', null,
        S.el('span', { class: 'p-task-n num', 'aria-hidden': 'true' }, n.length < 2 ? '0' + n : n),
        S.el('p', { class: 'p-task-title', zh: (t.title && t.title.zh) || '', en: (t.title && t.title.en) || (t.title && t.title.zh) || '' }),
        S.el('p', { class: 'p-task-scenario', zh: (t.scenario && t.scenario.zh) || '', en: (t.scenario && t.scenario.en) || (t.scenario && t.scenario.zh) || '' }),
        S.el('p', {
          class: 'p-task-success',
          zh: '成功條件：' + ((t.success && t.success.zh) || ''),
          en: 'Success: ' + ((t.success && t.success.en) || (t.success && t.success.zh) || '')
        })
      ));
    });
  }

  /* ── 3. honest stage markers, read off the page ─────────────────────── */
  var FALLBACK = /^桌面研究/; // the line this page ships with inside every .research-mount

  function mountIsFilled(mount) {
    var only = mount.children.length === 1 ? mount.firstElementChild : null;
    if (!only) return mount.children.length > 0; // the renderer put something else there
    var zh = only.getAttribute('data-zh') || only.textContent || '';
    return !(only.tagName === 'P' && FALLBACK.test(zh.trim()));
  }

  var LABEL = {
    done: { zh: '本站已有內容', en: 'Has content' },
    partial: { zh: '部分完成', en: 'Partly done' },
    todo: { zh: '待填入', en: 'To be filled in' }
  };

  function updateRail() {
    S.$$('#stage-rail li[data-stage]').forEach(function (li) {
      var section = document.getElementById('stage-' + li.getAttribute('data-stage'));
      var marker = li.querySelector('.status');
      if (!section || !marker) return;

      var real = section.querySelectorAll('[data-real]').length;
      var pending = section.querySelectorAll('.slot').length;
      S.$$('.research-mount', section).forEach(function (m) {
        if (mountIsFilled(m)) real += 1; else pending += 1;
      });

      var state = real === 0 ? 'todo' : pending === 0 ? 'done' : 'partial';
      var zh = LABEL[state].zh, en = LABEL[state].en;
      if (pending > 0) {
        zh += state === 'todo' ? ' · 共 ' + pending + ' 項' : ' · 還有 ' + pending + ' 項待填入';
        en += state === 'todo' ? ' · ' + pending + ' items' : ' · ' + pending + ' still to fill in';
      }

      marker.className = 'status status--' + state;
      marker.setAttribute('data-zh', zh);
      marker.setAttribute('data-en', en);
      S.apply(marker);
    });
  }

  /* ── run ────────────────────────────────────────────────────────────── */
  S.ready(function () {
    fillConfig();
    renderTasks();
    S.apply(document.getElementById('task-list') || document);
    updateRail();

    // assets/research.js may fill the mounts a moment later, or not at all.
    var mounts = S.$$('.research-mount');
    if (mounts.length && typeof window.MutationObserver === 'function') {
      var pendingUpdate = null;
      var obs = new MutationObserver(function () {
        if (pendingUpdate) clearTimeout(pendingUpdate);
        pendingUpdate = setTimeout(updateRail, 120);
      });
      mounts.forEach(function (m) { obs.observe(m, { childList: true }); });
    }
    window.addEventListener('load', function () { setTimeout(updateRail, 400); });

    S.onLang(function () { fillConfig(); updateRail(); });
  });
})();
