/* =============================================================================
 * buy.js — helpers shared by the buying and member pages of the OLD baseline
 * (bag / checkout / order / coupons / member). Load after data.js and old.js.
 * 非官方學術專題：舊版介面重現，僅供易用性測試 · Unofficial academic recreation.
 *
 * window.Buy
 *   $(id)                         document.getElementById
 *   soon()                        toast for services that are not part of this recreation
 *   dateTime(iso) / clock(date)   "2026/12/10 14:35" / "14:35" (local time)
 *   phone(p) / maskPhone(p)       0912-345-678 / 0912-***-678
 *   PAYMENTS                      [{ id:"card"|"linepay"|"cod", title, detail }]
 *   paymentLabel(id, delivery)    貨到付款 becomes 取貨付款 for store pickup
 *   invoiceLabel(invoice)         { kind:"mobile"|"member"|"company", carrier?, taxId?, title? } -> text
 *   feeFor(option, subtotal)      delivery fee after the free-shipping threshold
 *   onRestore(fn)                 fn runs when the page comes back from the back/forward cache,
 *                                 after Old.state has been re-read from localStorage (see below)
 *   openModal(el, focusEl?, onClose?) / closeModal()
 *                                 one modal layer at a time: the page behind is made inert,
 *                                 Escape closes, focus returns to the opener. A click on
 *                                 [data-close] inside the layer, or on a .o-sheet backdrop, closes.
 * ============================================================================= */
(function () {
  'use strict';
  var Old = window.Old;
  if (!Old) { console.error('buy.js: old.js must be loaded first'); return; }

  // ——— back/forward cache ————————————————————————————————————————————
  // old.js reads localStorage once, at load. A page restored from the back/forward cache
  // therefore still holds the state it had when it was left; saving from it would overwrite
  // newer data (an order placed afterwards, a sign-in made on another page). On restore the
  // state is re-read in place and the page re-renders; a page without a handler reloads.
  var restoreFns = [];
  function syncState() {
    try {
      var raw = localStorage.getItem(Old.KEY);
      if (!raw) { Old.reset(); return; }
      var saved = JSON.parse(raw), s = Old.state;
      if (!saved || saved.v !== 1) return;
      Object.keys(s).forEach(function (k) {
        var nullable = k === 'member' || k === 'couponCode';
        if (saved[k] !== undefined && (saved[k] !== null || nullable)) s[k] = saved[k];
      });
      Old.refreshBadges();
    } catch (e) { /* storage unavailable: keep the in-memory state */ }
  }
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    if (!restoreFns.length) { location.reload(); return; }
    syncState();
    restoreFns.forEach(function (fn) { fn(); });
  });
  function onRestore(fn) { restoreFns.push(fn); }

  // ——— formatting ——————————————————————————————————————————————————
  function $(id) { return document.getElementById(id); }
  function soon() { Old.toast('此服務未包含在本重現版本'); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function clock(d) { return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function dateTime(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + ' ' + clock(d);
  }
  function phone(p) { return /^09\d{8}$/.test(p) ? p.slice(0, 4) + '-' + p.slice(4, 7) + '-' + p.slice(7) : String(p || ''); }
  function maskPhone(p) { return /^09\d{8}$/.test(p) ? p.slice(0, 4) + '-***-' + p.slice(7) : String(p || ''); }

  var PAYMENTS = [
    { id: 'card', title: '信用卡', detail: 'VISA・Mastercard・JCB，一次付清' },
    { id: 'linepay', title: 'LINE Pay', detail: '確認後跳轉 LINE Pay' },
    { id: 'cod', title: '貨到付款', detail: '收貨時付現' },
  ];
  function paymentLabel(id, delivery) {
    if (id === 'cod') return delivery === 'pickup' ? '取貨付款' : '貨到付款';
    var p = PAYMENTS.filter(function (x) { return x.id === id; })[0];
    return p ? p.title : '';
  }
  function invoiceLabel(inv) {
    if (!inv) return '電子發票';
    if (inv.kind === 'mobile') return '手機條碼載具 ' + (inv.carrier || '');
    if (inv.kind === 'company') return '統一編號 ' + (inv.taxId || '') + (inv.title ? '（' + inv.title + '）' : '');
    return '寵i會員載具';
  }
  function feeFor(opt, subtotal) { return opt.freeOver > 0 && subtotal >= opt.freeOver ? 0 : opt.fee; }

  // ——— modal layer —————————————————————————————————————————————————
  var layer = null;
  function app() { return document.querySelector('.o-app'); }
  function closeModal() {
    if (!layer) return;
    var l = layer; layer = null;
    l.el.classList.remove('is-on');
    if (app()) app().inert = false;
    if (l.onClose) l.onClose();
    if (l.opener && l.opener.focus && document.contains(l.opener)) l.opener.focus();
  }
  function openModal(el, focusEl, onClose) {
    if (!el) return;
    if (layer) closeModal();
    layer = { el: el, opener: document.activeElement, onClose: onClose || null };
    el.classList.add('is-on');
    if (app()) app().inert = true;
    var target = focusEl || el.querySelector('[data-autofocus]') || el.querySelector('[data-close]');
    if (target) target.focus();
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && layer) closeModal(); });
  document.addEventListener('click', function (e) {
    if (!layer) return;
    var t = e.target;
    if (t === layer.el && layer.el.classList.contains('o-sheet')) { closeModal(); return; }
    if (t.closest && t.closest('[data-close]') && layer.el.contains(t)) closeModal();
  });

  window.Buy = {
    $: $, soon: soon, dateTime: dateTime, clock: clock, phone: phone, maskPhone: maskPhone,
    PAYMENTS: PAYMENTS, paymentLabel: paymentLabel, invoiceLabel: invoiceLabel, feeFor: feeFor,
    onRestore: onRestore, openModal: openModal, closeModal: closeModal,
  };
})();
