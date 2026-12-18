/* checkout.js — 結帳 (checkout.html) of the OLD baseline.
 * Conventional one-page form: 配送方式 → 收件人資料 → 付款方式 → 電子發票 → 優惠代碼 → 訂單明細 → 確認付款.
 * The coupon is never applied automatically: the shopper types the code and presses 套用.
 * 非官方學術專題：舊版介面重現，僅供易用性測試 · Unofficial academic recreation.
 *
 * Totals come from Old.totals() (same rules as src/store/store.tsx). The validation rules and
 * the simulated authorisation delay are the same as the NEW version's checkout
 * (src/app/checkout.tsx) so the timed task asks for the same typing in both versions. */
(function () {
  'use strict';
  var Old = window.Old, Buy = window.Buy, D = Old.data, esc = Old.esc, fmt = Old.fmt, $ = Buy.$;

  /* Parity switches. The NEW checkout asks for card details when 信用卡 is chosen and for an
     e-invoice carrier; the baseline asks for the same. Set to false to drop either block. */
  var REQUIRE_CARD_DETAILS = true;
  var REQUIRE_INVOICE = true;
  var PROCESSING_MS = 900;                       // same simulated authorisation delay as the new version
  var DRAFT_KEY = 'watsons.old.checkoutDraft';   // sessionStorage: invoice choice only — never card data
  var DELIVERY_ORDER = ['home', 'pickup', 'express'];
  var INVOICES = [
    { id: 'member', title: '會員載具', detail: '存入寵i會員載具' },
    { id: 'mobile', title: '手機條碼載具', detail: '「/」開頭共 8 碼' },
    { id: 'company', title: '公司戶（統一編號）', detail: '開立三聯式電子發票' },
  ];
  var LOGIN_URL = 'member.html?login=1&return=checkout.html';
  var FIELD = { name: 'f-name', phone: 'f-phone', address: 'f-address', card: 'f-card', exp: 'f-exp', cvc: 'f-cvc', carrier: 'f-carrier', taxId: 'f-taxid' };
  var ERROR_ORDER = ['name', 'phone', 'address', 'card', 'exp', 'cvc', 'carrier', 'taxId', 'member'];

  var payment = 'card', invoice = 'mobile', submitting = false, placed = false, ready = false;

  function q(sel) { return document.querySelector(sel); }
  function qa(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
  function digits(s) { return String(s).replace(/\D/g, ''); }
  function maskCard(s) { return digits(s).slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 '); }
  function maskExp(s) { var d = digits(s).slice(0, 4); return d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d; }
  function maskCarrier(s) {
    var v = String(s).toUpperCase().replace(/[^0-9A-Z.+\-/]/g, '');
    return v && v.charAt(0) !== '/' ? ('/' + v).slice(0, 8) : v.slice(0, 8);
  }
  function val(id) { return $(id).value; }

  // ——— building blocks ————————————————————————————————————————————————
  function radio(name, o) {
    return '<label class="o-radio"><input type="radio" name="' + name + '" value="' + esc(o.id) + '">' +
      '<span class="o-radio__body"><span class="o-radio__title" data-title>' + esc(o.title) + '</span>' +
      '<span class="o-radio__detail" data-detail>' + esc(o.detail) + '</span></span>' +
      '<span class="o-radio__side" data-side="' + esc(o.id) + '"></span></label>';
  }
  function setChecked(name, value) {
    qa('input[name="' + name + '"]').forEach(function (i) {
      i.checked = i.value === value;
      i.closest('.o-radio').classList.toggle('is-on', i.checked);
    });
  }
  function setError(key, msg) {
    var input = FIELD[key] ? $(FIELD[key]) : null, out = $('e-' + key);
    if (out) { out.textContent = msg || ''; out.hidden = !msg; }
    if (input) {
      input.classList.toggle('is-error', !!msg);
      if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    }
  }
  function row(label, value, cls) {
    return '<div class="o-summary__row' + (cls ? ' ' + cls : '') + '"><span>' + label + '</span><span>' + value + '</span></div>';
  }

  // ——— draft (survives a detour to the login or coupon page) ——————————————————
  function readDraft() {
    try { return JSON.parse(sessionStorage.getItem(DRAFT_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function persist() {
    if (!ready || placed) return;
    var c = Old.state.checkout;
    c.recipient = val('f-name').trim(); c.phone = val('f-phone'); c.address = val('f-address').trim(); c.payment = payment;
    Old.save();
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ invoice: invoice, carrier: val('f-carrier'), taxId: val('f-taxid'), taxTitle: val('f-taxtitle') }));
    } catch (e) { /* ignore */ }
  }
  var persistTimer = null;
  function persistSoon() { clearTimeout(persistTimer); persistTimer = setTimeout(persist, 400); }

  // ——— dynamic parts ——————————————————————————————————————————————————
  function syncDelivery() {
    var t = Old.totals(), d = t.delivery, pickup = d === 'pickup';
    setChecked('delivery', d);
    DELIVERY_ORDER.forEach(function (id) {
      var o = Old.deliveryOption(id), side = q('#co-delivery [data-side="' + id + '"]');
      if (!o || !side) return;
      var fee = Buy.feeFor(o, t.subtotal);
      side.innerHTML = fee ? fmt(fee) : (o.fee ? '<s class="b-fee-was">' + fmt(o.fee) + '</s>' : '') + '免運費';
    });
    $('row-store').hidden = !pickup;
    $('row-address').hidden = pickup;
    $('pickup-note').hidden = !pickup;
    $('lbl-address').textContent = d === 'express' ? '外送地址' : '收件地址';
    $('address-hint').hidden = d !== 'express';
    if (pickup) setError('address', '');
    var s = Old.store(Old.state.pickupStoreId);
    $('f-store').value = Old.state.pickupStoreId;
    $('store-hint').textContent = s ? '營業時間 ' + s.hours + '・' + (s.expressReady === false ? '約 1 個工作天後可取貨' : '約 1 小時後可取貨') : '';
    var cod = q('#co-payment input[value="cod"]');
    if (cod) {
      var lab = cod.closest('.o-radio');
      lab.querySelector('[data-title]').textContent = Buy.paymentLabel('cod', d);
      lab.querySelector('[data-detail]').textContent = pickup ? '到門市櫃檯付現或刷卡' : '送達時付現給配送人員';
    }
  }
  function syncPayment() {
    setChecked('payment', payment);
    var card = payment === 'card' && REQUIRE_CARD_DETAILS;
    $('row-card').hidden = !card;
    $('pay-note').hidden = payment !== 'linepay';
    $('pay-note').textContent = payment === 'linepay' ? '這個重現版本不會真的跳轉到 LINE Pay。' : '';
    if (!card) ['card', 'exp', 'cvc'].forEach(function (k) { setError(k, ''); });
    syncPayLabel();
  }
  function syncPayLabel() {
    var b = $('btn-pay');
    b.disabled = submitting;
    b.textContent = submitting ? '付款處理中…' : payment === 'cod' ? '送出訂單' : '確認付款';
  }
  function syncInvoice() {
    if (!REQUIRE_INVOICE) return;
    setChecked('invoice', invoice);
    $('row-carrier').hidden = invoice !== 'mobile';
    $('row-company').hidden = invoice !== 'company';
    $('row-memberinv').hidden = invoice !== 'member';
    var m = Old.state.member, text = $('memberinv-text');
    if (m) text.textContent = '發票將存入寵i會員載具（' + Buy.maskPhone(m.phone) + '），中獎時另行通知。';
    else text.innerHTML = '會員載具需要先登入寵i會員。<a class="b-inline-link" href="' + LOGIN_URL + '">前往登入</a>';
  }
  function renderCoupon() {
    var t = Old.totals(), code = Old.state.couponCode, box = $('coupon-applied');
    $('coupon-entry').hidden = !!code;
    box.hidden = !code;
    if (!code) { box.innerHTML = ''; return; }
    var ok = t.coupon && !t.couponError;
    box.innerHTML = '<div class="b-applied' + (ok ? '' : ' is-bad') + '"><div class="b-applied__body">' +
      '<span class="b-applied__code">' + esc(t.coupon ? t.coupon.code : code) + '</span>' +
      '<span class="b-applied__detail">' + (ok
        ? '已套用：' + esc(t.coupon.title) + '，折抵 ' + fmt(t.discount)
        : '無法使用：' + esc(t.couponError || '優惠代碼無效') + '。本筆訂單未折抵。') + '</span></div>' +
      '<button type="button" class="o-btn o-btn--sm o-btn--outline" data-remove-coupon>移除</button></div>';
  }
  function renderSummary() {
    var t = Old.totals(), opt = Old.deliveryOption(t.delivery);
    $('co-lines').innerHTML = t.lines.map(function (l) {
      var gross = l.qty * l.size.price;
      var meta = l.size.label + (l.shadeName ? '・色號 ' + l.shadeName : '') + '・數量 ' + l.qty + (l.lineTotal < gross ? (l.isBogo ? '・買1送1' : '・第2件5折') : '');
      return '<div class="b-sumline"><span class="b-sumline__img"><img src="' + esc(l.product.image) + '" alt=""></span>' +
        '<span class="b-sumline__body">' + esc(l.product.name) + '<span class="b-sumline__meta">' + esc(meta) + '</span></span>' +
        '<span class="b-sumline__side">' + fmt(l.lineTotal) + (l.lineTotal < gross ? '<s>' + fmt(gross) + '</s>' : '') + '</span></div>';
    }).join('');
    $('co-summary').innerHTML =
      row('商品小計（' + t.itemCount + ' 件）', fmt(t.subtotal)) +
      row('運費（' + esc(opt.title) + '）', t.shipping ? fmt(t.shipping) : '免運費') +
      (t.discount ? row('優惠代碼 ' + esc(t.coupon.code), '-' + fmt(t.discount), 'is-discount') : '') +
      row('應付金額', fmt(t.total), 'is-total');
    $('co-total').textContent = fmt(t.total);
  }
  function syncAll() { syncDelivery(); syncPayment(); syncInvoice(); renderCoupon(); renderSummary(); }

  // ——— coupon: typed by hand ————————————————————————————————————————————
  function couponError(msg, withLogin) {
    var out = $('e-coupon');
    out.textContent = msg || '';
    if (msg && withLogin) {
      var a = document.createElement('a');
      a.className = 'b-inline-link'; a.href = LOGIN_URL; a.textContent = '前往登入';
      out.appendChild(document.createTextNode(' ')); out.appendChild(a);
    }
    out.hidden = !msg;
    $('f-coupon').classList.toggle('is-error', !!msg);
  }
  function applyCoupon() {
    if (submitting) return;
    var input = $('f-coupon'), r = Old.applyCoupon(input.value);
    if (!r.ok) { couponError(r.error, !!(r.coupon && r.coupon.memberOnly && !Old.isMember())); input.focus(); return; }
    input.value = '';
    couponError('');
    renderCoupon(); renderSummary();
    Old.toast('已套用優惠代碼 ' + r.coupon.code);
  }

  // ——— validation (same rules and messages as the new version) ——————————————————
  function validate() {
    var e = {}, d = Old.state.delivery;
    if (val('f-name').trim().length < 2) e.name = '請輸入收件人姓名';
    if (!/^09\d{8}$/.test(val('f-phone'))) e.phone = '請輸入 09 開頭的 10 碼手機號碼';
    if (d !== 'pickup' && val('f-address').trim().length < 6) e.address = '請輸入完整地址（含縣市、路名與門牌）';
    if (payment === 'card' && REQUIRE_CARD_DETAILS) {
      if (digits(val('f-card')).length !== 16) e.card = '請輸入 16 碼信用卡號';
      var parts = val('f-exp').split('/').map(Number), mm = parts[0], yy = parts[1];
      var now = new Date(), nowYY = now.getFullYear() % 100;
      if (!mm || !yy || mm > 12 || yy < nowYY || (yy === nowYY && mm < now.getMonth() + 1)) e.exp = '請輸入有效期限（MM/YY）';
      if (!/^\d{3}$/.test(val('f-cvc'))) e.cvc = '請輸入卡片背面 3 碼';
    }
    if (REQUIRE_INVOICE) {
      if (invoice === 'mobile' && !/^\/[0-9A-Z.+-]{7}$/.test(val('f-carrier'))) e.carrier = '手機條碼為「/」開頭共 8 碼，例如 /AB12C3D';
      if (invoice === 'company' && !/^\d{8}$/.test(val('f-taxid'))) e.taxId = '統一編號為 8 位數字';
      if (invoice === 'member' && !Old.state.member) e.member = '登入寵i會員後才能使用會員載具，或改選其他方式';
    }
    return e;
  }
  function focusError(key) {
    var el = key === 'member' ? q('input[name="invoice"]:checked') : $(FIELD[key]);
    if (!el) return;
    el.scrollIntoView({ block: 'center' });
    el.focus({ preventScroll: true });
  }

  function place() {
    var inv = !REQUIRE_INVOICE ? null
      : invoice === 'mobile' ? { kind: 'mobile', carrier: val('f-carrier') }
      : invoice === 'company' ? { kind: 'company', taxId: val('f-taxid'), title: val('f-taxtitle').trim() || undefined }
      : { kind: 'member' };
    var o = Old.placeOrder({
      recipient: val('f-name').trim(), phone: val('f-phone'), address: val('f-address').trim(),
      payment: payment, storeId: Old.state.pickupStoreId,
    });
    if (!o) { submitting = false; $('co-form').inert = false; showEmpty(); return; }
    if (inv) { o.invoice = inv; Old.save(); }   // extra field on the stored order; card details are never stored
    placed = true;
    try { sessionStorage.removeItem(DRAFT_KEY); } catch (e) { /* ignore */ }
    location.replace('order.html?id=' + encodeURIComponent(o.id));
  }
  function onSubmit(ev) {
    ev.preventDefault();
    if (submitting) return;
    var e = validate();
    ERROR_ORDER.forEach(function (k) { setError(k, e[k] || ''); });
    var bad = ERROR_ORDER.filter(function (k) { return e[k]; });
    if (bad.length) { Old.toast('請確認標示的欄位'); focusError(bad[0]); return; }
    persist();
    submitting = true;
    $('co-form').inert = true;
    syncPayLabel();
    setTimeout(place, PROCESSING_MS);   // simulated payment authorisation
  }

  // ——— start ——————————————————————————————————————————————————————
  function showEmpty() {
    ready = false;
    $('co-empty').hidden = false;
    $('co-form').hidden = true;
    $('co-bar').hidden = true;
    $('checkout').classList.remove('b-pad-sticky');
  }
  function start() {
    $('co-empty-ico').innerHTML = Old.icon('bag');
    if (!Old.totals().lines.length) { showEmpty(); return; }

    $('co-delivery').innerHTML = DELIVERY_ORDER.map(Old.deliveryOption).filter(Boolean).map(function (d) {
      return radio('delivery', { id: d.id, title: d.title, detail: d.detail + (d.freeOver ? '・滿 ' + fmt(d.freeOver) + ' 免運' : '') });
    }).join('');
    $('f-store').innerHTML = D.stores.map(function (s) {
      return '<option value="' + esc(s.id) + '">' + esc(s.name + '（' + s.district + '）') + '</option>';
    }).join('');
    $('co-payment').innerHTML = Buy.PAYMENTS.map(function (p) { return radio('payment', p); }).join('');
    $('co-invoice').innerHTML = INVOICES.map(function (i) { return radio('invoice', i); }).join('');
    if (!REQUIRE_INVOICE) qa('[data-invoice]').forEach(function (el) { el.hidden = true; });

    var c = Old.state.checkout, m = Old.state.member, draft = readDraft();
    $('f-name').value = c.recipient || (m ? m.name : '');
    $('f-phone').value = c.phone || (m ? m.phone : '');
    $('f-address').value = c.address || '';
    payment = Buy.PAYMENTS.some(function (p) { return p.id === c.payment; }) ? c.payment : 'card';
    invoice = INVOICES.some(function (i) { return i.id === draft.invoice; }) ? draft.invoice : (m ? 'member' : 'mobile');
    $('f-carrier').value = maskCarrier(draft.carrier || '');
    $('f-taxid').value = digits(draft.taxId || '').slice(0, 8);
    $('f-taxtitle').value = draft.taxTitle || '';

    $('co-form').hidden = false;
    $('co-bar').hidden = false;
    $('checkout').classList.add('b-pad-sticky');
    ready = true;
    syncAll();

    var form = $('co-form');
    form.addEventListener('submit', onSubmit);
    form.addEventListener('change', function (ev) {
      var t = ev.target;
      if (t.name === 'delivery') {
        var before = Old.totals();
        Old.setDelivery(t.value);
        var after = Old.totals();
        syncDelivery(); renderCoupon(); renderSummary();
        // a code that was accepted but no longer fits the new delivery method: say so, do not just change the total
        if (before.discount && after.couponError) Old.toast('優惠代碼 ' + after.coupon.code + ' 無法使用：' + after.couponError);
      }
      else if (t.name === 'payment') { payment = t.value; syncPayment(); }
      else if (t.name === 'invoice') {
        invoice = t.value;
        ['carrier', 'taxId', 'member'].forEach(function (k) { setError(k, ''); });
        syncInvoice();
      } else if (t.id === 'f-store') { Old.setPickupStore(t.value); syncDelivery(); }
      persistSoon();
    });
    form.addEventListener('input', function (ev) {
      var t = ev.target;
      if (t.id === 'f-phone') t.value = digits(t.value).slice(0, 10);
      else if (t.id === 'f-card') t.value = maskCard(t.value);
      else if (t.id === 'f-exp') t.value = maskExp(t.value);
      else if (t.id === 'f-cvc') t.value = digits(t.value).slice(0, 3);
      else if (t.id === 'f-carrier') t.value = maskCarrier(t.value);
      else if (t.id === 'f-taxid') t.value = digits(t.value).slice(0, 8);
      else if (t.id === 'f-coupon') { couponError(''); return; }
      Object.keys(FIELD).forEach(function (k) { if (FIELD[k] === t.id) setError(k, ''); });
      persistSoon();
    });
    // Enter in a field must never place the order; in the coupon field it presses 套用.
    form.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter') return;
      var t = ev.target;
      if (t.id === 'f-coupon') { ev.preventDefault(); applyCoupon(); }
      else if (t.tagName === 'INPUT' || t.tagName === 'SELECT') ev.preventDefault();
    });
    $('btn-coupon').addEventListener('click', applyCoupon);
    $('coupon-applied').addEventListener('click', function (ev) {
      if (!ev.target.closest('[data-remove-coupon]') || submitting) return;
      Old.removeCoupon();
      renderCoupon(); renderSummary();
      $('f-coupon').focus();
    });
    window.addEventListener('pagehide', persist);
  }

  Buy.onRestore(function () {
    if (placed) { location.replace('bag.html'); return; }
    if (!ready) { location.reload(); return; }
    if (!Old.totals().lines.length) { showEmpty(); return; }
    syncAll();
  });
  start();
})();
