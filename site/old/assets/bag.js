/* bag.js — 購物袋 (bag.html) of the OLD baseline: lines, quantity, remove, subtotal.
 * The coupon is NOT applied here: as in the current app the code is typed at checkout.
 * 非官方學術專題：舊版介面重現，僅供易用性測試 · Unofficial academic recreation. */
(function () {
  'use strict';
  var Old = window.Old, Buy = window.Buy, esc = Old.esc, fmt = Old.fmt, $ = Buy.$;

  function lineHtml(l) {
    var p = l.product;
    var href = 'product.html?id=' + encodeURIComponent(p.id);
    var meta = l.size.label + (l.shadeName ? '・色號 ' + l.shadeName : '');
    var labels = Old.promoLabels(p);
    var gross = l.qty * l.size.price;
    return '<div class="o-row b-line" data-key="' + esc(l.key) + '">' +
      '<a class="o-row__img" href="' + href + '" tabindex="-1" aria-hidden="true"><img src="' + esc(p.image) + '" alt=""></a>' +
      '<div class="o-row__body">' +
        '<a class="o-row__title" href="' + href + '">' + esc(p.name) + '</a>' +
        '<span class="o-row__meta">' + esc(meta) + '</span>' +
        (labels.length ? '<span class="o-tag">' + esc(labels.join('・')) + '</span>' : '') +
        '<div class="b-line__row">' +
          '<span class="b-line__unit"><span class="o-price">' + fmt(l.size.price) + '</span>' +
            (l.size.compareAt ? '<span class="o-price-was">' + fmt(l.size.compareAt) + '</span>' : '') + '</span>' +
          '<span class="o-qty" role="group" aria-label="數量">' +
            '<button type="button" class="o-qty__btn b-qty__btn" data-step="-1" aria-label="減少數量"' + (l.qty <= 1 ? ' disabled' : '') + '>' + Old.icon('minus') + '</button>' +
            '<span class="o-qty__n">' + l.qty + '</span>' +
            '<button type="button" class="o-qty__btn b-qty__btn" data-step="1" aria-label="增加數量"' + (l.qty >= 10 ? ' disabled' : '') + '>' + Old.icon('plus') + '</button>' +
          '</span>' +
        '</div>' +
        '<div class="b-line__sum">' + (l.lineTotal < gross ? '<s class="o-price-was">' + fmt(gross) + '</s>' : '') + '小計 <b>' + fmt(l.lineTotal) + '</b></div>' +
      '</div>' +
      '<button type="button" class="b-line__remove" data-remove aria-label="移除 ' + esc(p.name) + '">' + Old.icon('trash') + '</button>' +
    '</div>';
  }

  function row(label, value, cls) {
    return '<div class="o-summary__row' + (cls ? ' ' + cls : '') + '"><span>' + label + '</span><span>' + value + '</span></div>';
  }

  function render() {
    // Subtotal only: Old.totals() never applies a coupon by itself, and a code typed earlier
    // at checkout is deliberately ignored on this page.
    var t = Old.totals({ couponCode: null });
    var has = t.lines.length > 0;
    $('bag-empty').hidden = has;
    $('bag-full').hidden = !has;
    $('bag-bar').hidden = !has;
    $('bag').classList.toggle('b-pad-sticky', has);
    if (!has) return;
    var gross = t.lines.reduce(function (s, l) { return s + l.qty * l.size.price; }, 0);
    $('bag-count').textContent = '共 ' + t.itemCount + ' 件商品';
    $('bag-lines').innerHTML = t.lines.map(lineHtml).join('');
    $('bag-summary').innerHTML =
      row('商品數量', t.itemCount + ' 件') +
      row('商品金額', fmt(gross)) +
      (gross > t.subtotal ? row('活動折扣（買1送1／第2件5折）', '-' + fmt(gross - t.subtotal), 'is-discount') : '') +
      row('小計', fmt(t.subtotal), 'is-total');
    $('bag-total').textContent = fmt(t.subtotal);
  }

  function lineOf(el) { var r = el.closest('[data-key]'); return r ? r.getAttribute('data-key') : null; }
  function refocus(key, step) {
    var rows = $('bag-lines').querySelectorAll('[data-key]');
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].getAttribute('data-key') !== key) continue;
      var b = rows[i].querySelector('[data-step="' + step + '"]');
      if (b && b.disabled) b = rows[i].querySelector('[data-step="' + (-step) + '"]');
      if (b) b.focus();
      return;
    }
  }

  $('bag-empty-ico').innerHTML = Old.icon('bag');
  $('bag-lines').addEventListener('click', function (e) {
    var stepBtn = e.target.closest('[data-step]'), rm = e.target.closest('[data-remove]');
    if (stepBtn) {
      var key = lineOf(stepBtn), step = +stepBtn.getAttribute('data-step');
      var line = Old.state.bag.filter(function (l) { return l.key === key; })[0];
      if (!line) return;
      var next = line.qty + step;
      if (next < 1 || next > 10) return;
      Old.setQty(key, next);
      render();
      refocus(key, step);
    } else if (rm) {
      Old.removeLine(lineOf(rm));
      render();
      Old.toast('已移除商品');
    }
  });

  Buy.onRestore(render);
  render();
})();
