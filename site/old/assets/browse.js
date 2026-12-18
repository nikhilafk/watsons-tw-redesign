/* =============================================================================
 * browse.js — helpers shared by the browsing screens of the OLD baseline
 * (categories / search / list / product / discover / stores). Load after data.js and old.js.
 * 非官方學術專題：舊版介面重現，僅供易用性測試 · Unofficial academic recreation.
 *
 * window.Browse
 *   icon(name)                 extra inline SVG icons (same .o-ico markup as Old.icon):
 *                              refresh arrow bell store storepin tube lipstick bottle comb tooth razor
 *   art.camLine / art.camFill / art.heart / art.lips    small CSS-free drawings for 發現
 *   campaignFor(promo)         the campaign whose terms explain a promo flag (bogo → 買1送1 狂歡 …)
 *   promoOfCampaign(id)        the reverse lookup
 *   listUrl({ cat, sub, promo, brand, sort })   "list.html?…" (values URL-encoded, empty ones dropped)
 *   SORTS                      [{ id:"default"|"new"|"price-asc"|"price-desc", label }]
 *   sortProducts(list, mode)   new sorted array (catalogue order is the default)
 *   sortSelect(mode)           HTML of the 排序 <select id="sort">
 *   soon()                     toast for services that are not part of this recreation
 *   replaceUrl(url)            history.replaceState that never throws (file:// safe)
 * Markup hooks handled here:
 *   [data-soon]                click shows the "not part of this recreation" toast
 *   [data-br-back]             click goes back in history (falls back to the element's href)
 * ============================================================================= */
(function () {
  'use strict';
  var Old = window.Old;
  if (!Old) { console.error('browse.js: old.js must be loaded first'); return; }
  var D = Old.data;

  // A page restored from the back/forward cache still holds the state it had when it was left
  // (old.js reads localStorage once, at load). Saving from such a page — adding to the bag, for
  // example — would overwrite newer data such as an order placed afterwards, so reload instead.
  window.addEventListener('pageshow', function (e) { if (e.persisted) location.reload(); });

  var S = '<svg class="o-ico" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  var R = '<g transform="rotate(-45 12 12)">';
  var ICONS = {
    refresh: S + '<path d="M19.5 10.5A7.6 7.6 0 0 0 5.6 7.2L4 9"/><path d="M4 4.5V9h4.5"/><path d="M4.5 13.5a7.6 7.6 0 0 0 13.9 3.3L20 15"/><path d="M20 19.5V15h-4.5"/></svg>',
    arrow: S + '<path d="M4 12h16M14 6l6 6-6 6"/></svg>',
    bell: S + '<path d="M12 3.5a5.5 5.5 0 0 0-5.5 5.5v3.5l-2 4h15l-2-4V9A5.5 5.5 0 0 0 12 3.5Z"/><path d="M10 19.5a2 2 0 0 0 4 0"/></svg>',
    store: S + '<path d="M4.5 11v8.5h15V11"/><path d="M3 7.5 4.5 4h15L21 7.5v.8a2.25 2.25 0 0 1-4.5 0 2.25 2.25 0 0 1-4.5 0 2.25 2.25 0 0 1-4.5 0 2.25 2.25 0 0 1-4.5 0Z"/><path d="M9.5 19.5v-5h5v5"/></svg>',
    storepin: S + '<path d="M3.5 10.5v8.5H13"/><path d="M2.5 7 4 3.5h13L18.5 7v.6a2 2 0 0 1-4 0 2 2 0 0 1-4 0 2 2 0 0 1-4 0 2 2 0 0 1-4 0Z"/><path d="M18 22s3.5-3.1 3.5-5.8a3.5 3.5 0 0 0-7 0C14.5 18.9 18 22 18 22Z"/><circle cx="18" cy="16.2" r="1.1"/></svg>',
    tube: S + R + '<rect x="2.5" y="9.5" width="4" height="5" rx="1"/><path d="M6.5 8h12a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-12Z"/><circle cx="14" cy="12" r="1.7"/></g></svg>',
    lipstick: S + R + '<rect x="2.5" y="8" width="8.5" height="8" rx="1.5"/><path d="M11 9.5h4.5v5H11"/><path d="M15.5 10.2h3.3l2.2 1.3v2.3h-5.5"/><path d="M5 12h3"/></g></svg>',
    bottle: S + R + '<rect x="3" y="8" width="12" height="8" rx="1.8"/><rect x="6" y="10" width="5.5" height="4" rx=".5"/><path d="M15 10.5h2.5v3H15"/><path d="M17.5 11h2.3a1 1 0 0 1 0 2h-2.3"/></g></svg>',
    comb: S + R + '<rect x="2.5" y="6.5" width="19" height="5" rx="1.5"/><path d="M5.5 11.5v5M8.7 11.5v5M11.9 11.5v5M15.1 11.5v5M18.3 11.5v5"/></g></svg>',
    tooth: S + '<path d="M8 4.5c-2.1 0-3.7 1.6-3.7 3.9 0 1.8.7 3 1.1 4.8.5 2.1.6 6.3 2.1 6.3 1.4 0 1.3-4.3 3-4.3h3c1.7 0 1.6 4.3 3 4.3 1.5 0 1.6-4.2 2.1-6.3.4-1.8 1.1-3 1.1-4.8 0-2.3-1.6-3.9-3.7-3.9-1.7 0-2.5.9-4 .9s-2.3-.9-4-.9Z"/></svg>',
    razor: S + R + '<rect x="4" y="3.5" width="16" height="5.5" rx="1.5"/><path d="M7 6.25h10"/><path d="M10.5 9v10.5a1.5 1.5 0 0 0 3 0V9"/></g></svg>',
  };
  function icon(name) { return ICONS[name] || ''; }

  var art = {
    // camera outline with a "W" — WATSLive header mark (CSS/SVG recreation, not Watsons artwork)
    camLine: '<svg viewBox="0 0 46 26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="1.5" y="1.5" width="30" height="23" rx="3"/><path d="M31.5 10.5 44.5 4v18l-13-6.5"/><path d="M7.5 8l3.5 10.5L16.5 10l5.5 8.5L25.5 8"/></svg>',
    camFill: '<svg viewBox="0 0 76 46" aria-hidden="true"><defs><linearGradient id="brCam" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7fe6e0"/><stop offset="1" stop-color="#18b7c4"/></linearGradient></defs><path d="M50 16 66 7v30L50 28Z" fill="#35c6c0"/><rect x="14" y="6" width="38" height="32" rx="5" fill="url(#brCam)"/><path d="M22 15l4.5 14L33 18l6.5 11L44 15" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M68 0l1.4 3.6L73 5l-3.6 1.4L68 10l-1.4-3.6L63 5l3.6-1.4Z" fill="#35c6c0"/><path d="M5 34l1 2.5 2.5 1-2.5 1L5 41l-1-2.5-2.5-1 2.5-1Z" fill="#35c6c0"/></svg>',
    heart: '<svg viewBox="0 0 40 40" aria-hidden="true"><defs><linearGradient id="brHeart" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f04fc0"/><stop offset=".5" stop-color="#8d7cf0"/><stop offset="1" stop-color="#19e2d6"/></linearGradient></defs><path d="M20 36C10 28.5 3 22 3 13.5 3 8 7 4.5 11.5 4.5c3.5 0 6.5 2 8.5 5 2-3 5-5 8.5-5C33 4.5 37 8 37 13.5 37 22 30 28.5 20 36Z" fill="url(#brHeart)"/><text x="20" y="23" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="14" fill="#fff">w</text></svg>',
    lips: '<svg viewBox="0 0 26 26" aria-hidden="true"><path d="M2.5 12.5c3-4 5.8-5.7 7.8-5.7 1.2 0 1.9.8 2.7.8s1.5-.8 2.7-.8c2 0 4.8 1.7 7.8 5.7-3 4.7-6.7 7-10.5 7s-7.5-2.3-10.5-7Z" fill="#e3222b"/><path d="M4.5 12.5c3 1 5.8 1.4 8.5 1.4s5.5-.4 8.5-1.4" fill="none" stroke="#a40f18" stroke-width="1" stroke-linecap="round"/></svg>',
  };

  var CAMPAIGN_BY_PROMO = { second50: 'moisture-week', bogo: 'bogo', express: 'express', points: 'chongi-day', 'new': 'new-in', online: 'online-only', gift: 'gift' };
  function campaignFor(promo) {
    var id = CAMPAIGN_BY_PROMO[promo];
    return D.campaigns.filter(function (c) { return c.id === id; })[0] || null;
  }
  function promoOfCampaign(id) {
    return Object.keys(CAMPAIGN_BY_PROMO).filter(function (k) { return CAMPAIGN_BY_PROMO[k] === id; })[0] || null;
  }

  function listUrl(f) {
    f = f || {};
    var parts = [];
    ['cat', 'sub', 'promo', 'brand', 'sort'].forEach(function (k) {
      if (f[k] && !(k === 'sort' && f[k] === 'default')) parts.push(k + '=' + encodeURIComponent(f[k]));
    });
    return 'list.html' + (parts.length ? '?' + parts.join('&') : '');
  }

  var SORTS = [
    { id: 'default', label: '綜合排序' },
    { id: 'new', label: '新品優先' },
    { id: 'price-asc', label: '價格由低到高' },
    { id: 'price-desc', label: '價格由高到低' },
  ];
  function sortMode(mode) { return SORTS.some(function (s) { return s.id === mode; }) ? mode : 'default'; }
  function sortProducts(list, mode) {
    var rows = list.map(function (p, i) { return { p: p, i: i, price: Old.lowestPrice(p), isNew: p.promos.indexOf('new') >= 0 ? 0 : 1 }; });
    var by = {
      'price-asc': function (a, b) { return a.price - b.price || a.i - b.i; },
      'price-desc': function (a, b) { return b.price - a.price || a.i - b.i; },
      'new': function (a, b) { return a.isNew - b.isNew || a.i - b.i; },
    }[mode];
    if (by) rows.sort(by);
    return rows.map(function (r) { return r.p; });
  }
  function sortSelect(mode) {
    mode = sortMode(mode);
    return '<label class="br-sort"><span>排序</span><select id="sort" aria-label="排序方式" autocomplete="off">' + SORTS.map(function (s) {
      return '<option value="' + s.id + '"' + (s.id === mode ? ' selected' : '') + '>' + s.label + '</option>';
    }).join('') + '</select></label>';
  }

  function soon() { Old.toast('此服務未包含在本重現版本'); }
  function replaceUrl(url) { try { history.replaceState(history.state, '', url); return true; } catch (e) { return false; } }

  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    var s = e.target.closest('[data-soon]');
    if (s) { e.preventDefault(); soon(); return; }
    var b = e.target.closest('[data-br-back]');
    if (b && history.length > 1) { e.preventDefault(); history.back(); }
  });

  window.Browse = {
    icon: icon, art: art, campaignFor: campaignFor, promoOfCampaign: promoOfCampaign, listUrl: listUrl,
    SORTS: SORTS, sortMode: sortMode, sortProducts: sortProducts, sortSelect: sortSelect, soon: soon, replaceUrl: replaceUrl,
  };
})();
