/* order.js — 訂單完成 (order.html?id=<orderId>) of the OLD baseline.
 * Shows the stored order exactly as it was placed and reports the end of task 3
 * (加入購物車並結帳) to an embedding test harness through Old.reach('order', …). No testing UI.
 * 非官方學術專題：舊版介面重現，僅供易用性測試 · Unofficial academic recreation. */
(function () {
  'use strict';
  var Old = window.Old, Buy = window.Buy, esc = Old.esc, fmt = Old.fmt, $ = Buy.$;

  function kv(pairs) {
    return pairs.filter(Boolean).map(function (p) { return '<dt>' + esc(p[0]) + '</dt><dd>' + esc(p[1]) + '</dd>'; }).join('');
  }
  function row(label, value, cls) {
    return '<div class="o-summary__row' + (cls ? ' ' + cls : '') + '"><span>' + label + '</span><span>' + value + '</span></div>';
  }
  function eta(o) {
    var created = new Date(o.createdAt), store = Old.store(o.storeId);
    if (o.delivery === 'pickup') {
      if (store && store.expressReady === false) return '約 1 個工作天後可取貨（需調貨）';
      return Buy.clock(new Date(created.getTime() + 60 * 60000)) + ' 起可取貨';
    }
    if (o.delivery === 'express') return '預計 ' + Buy.clock(new Date(created.getTime() + 60 * 60000)) + ' 前送達';
    return '預計 2–3 個工作天送達';
  }

  var o = Old.order(Old.qs('id'));
  $('od-missing-ico').innerHTML = Old.icon('search');
  if (!o) { $('od-missing').hidden = false; return; }

  var opt = Old.deliveryOption(o.delivery), store = Old.store(o.storeId);
  var count = o.lines.reduce(function (n, l) { return n + l.qty; }, 0);
  $('od-check').innerHTML = Old.icon('check');
  $('od-id').textContent = o.id;
  $('od-lead').textContent = '感謝您的訂購，' + Buy.dateTime(o.createdAt) + ' 已收到您的訂單。';

  $('od-ship').innerHTML = kv([
    ['配送方式', opt ? opt.title : o.delivery],
    ['預計時間', eta(o)],
    o.delivery === 'pickup'
      ? ['取貨門市', store ? store.name + '（' + store.district + '）・營業時間 ' + store.hours : '']
      : [o.delivery === 'express' ? '外送地址' : '收件地址', o.address],
    [o.delivery === 'pickup' ? '取貨人' : '收件人', o.recipient],
    ['手機號碼', Buy.phone(o.phone)],
    o.delivery === 'pickup' ? ['取貨方式', '取貨時請出示訂單編號與手機末 3 碼'] : null,
  ]);
  $('od-pay').innerHTML = kv([
    ['付款方式', Buy.paymentLabel(o.payment, o.delivery)],
    o.invoice ? ['電子發票', Buy.invoiceLabel(o.invoice)] : null,
    ['訂單狀態', '訂單成立'],
  ]);

  $('od-lines').innerHTML = o.lines.map(function (l) {
    var gross = l.qty * l.unitPrice;
    var meta = l.sizeLabel + (l.shadeName ? '・色號 ' + l.shadeName : '') + '・數量 ' + l.qty;
    return '<div class="b-sumline"><span class="b-sumline__img"><img src="' + esc(l.image) + '" alt=""></span>' +
      '<span class="b-sumline__body">' + esc(l.name) + '<span class="b-sumline__meta">' + esc(meta) + '</span></span>' +
      '<span class="b-sumline__side">' + fmt(l.payable) + (l.payable < gross ? '<s>' + fmt(gross) + '</s>' : '') + '</span></div>';
  }).join('');
  $('od-summary').innerHTML =
    row('商品小計（' + count + ' 件）', fmt(o.subtotal)) +
    row('運費（' + esc(opt ? opt.title : '') + '）', o.shipping ? fmt(o.shipping) : '免運費') +
    (o.discount ? row('優惠代碼 ' + esc(o.couponCode || ''), '-' + fmt(o.discount), 'is-discount') : '') +
    row(o.payment === 'cod' ? '應付金額' : '付款金額', fmt(o.total), 'is-total');

  $('od-body').hidden = false;
  document.title = '訂單 ' + o.id + '｜屈臣氏 — 舊版介面重現（非官方學術專題）';

  // Task 3 ends here: the confirmation of an existing order is on screen.
  Old.reach('order', { orderId: o.id });
})();
