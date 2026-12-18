/* coupons.js — 折價神券專區 (coupons.html) of the OLD baseline: the coupon wallet.
 * Every card shows the code that has to be typed at checkout; 領取 only marks the coupon as
 * claimed (Old.claimCoupon) — nothing is ever applied automatically.
 * 非官方學術專題：舊版介面重現，僅供易用性測試 · Unofficial academic recreation. */
(function () {
  'use strict';
  var Old = window.Old, Buy = window.Buy, esc = Old.esc, $ = Buy.$;
  var ORDER = ['FLASH120', 'JCDD', 'W12', 'CHONGI80'];   // same order as the home page's coupon zone

  function headline(c) {   // same wording as the cards on the home page
    return (c.expressOnly ? '閃電送' : c.memberOnly ? '寵i會員' : '全站') + '滿$' + c.minSpend + '現折$' + c.discount;
  }
  function coupons() {
    var known = ORDER.map(Old.coupon).filter(Boolean);
    return known.concat(Old.data.coupons.filter(function (c) { return known.indexOf(c) < 0; }));
  }
  function render() {
    $('c-list').innerHTML = coupons().map(function (c) {
      var done = Old.isClaimed(c.code);
      return '<div class="o-coupon"><span class="o-coupon__new">最新</span>' +
        '<span class="o-coupon__amt"><small>$</small>' + c.discount + '</span>' +
        '<span class="o-coupon__txt">' + esc(headline(c)) + '</span>' +
        '<button type="button" class="c-code" data-copy="' + esc(c.code) + '" aria-label="結帳輸入代碼 ' + esc(c.code) + '，點此複製">結帳輸入代碼<b>' + esc(c.code) + '</b><small>點此複製</small></button>' +
        '<span class="c-meta">' + esc(c.note) + '<br>使用期限至 ' + esc(c.expires) + '</span>' +
        '<button type="button" class="o-coupon__btn' + (done ? ' is-done' : '') + '" data-claim="' + esc(c.code) + '">' + (done ? '已領取' : '領取') + '</button></div>';
    }).join('');
  }

  function copyFallback(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:0;top:0;opacity:0';
      document.body.appendChild(ta); ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }
  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return copyFallback(text); });
    }
    return Promise.resolve(copyFallback(text));
  }

  $('c-list').addEventListener('click', function (e) {
    var claim = e.target.closest('[data-claim]'), code = e.target.closest('[data-copy]');
    if (claim) {
      var id = claim.getAttribute('data-claim');
      if (Old.isClaimed(id)) { Old.toast('已領取，請於結帳時輸入代碼 ' + id); return; }
      Old.claimCoupon(id);
      render();
      Old.toast('領取成功，結帳時請輸入 ' + id);
      var again = $('c-list').querySelector('[data-claim="' + id + '"]');
      if (again) again.focus();
    } else if (code) {
      var text = code.getAttribute('data-copy');
      // The current app answers a copy with a plain "Copied" toast (see docs/reference/03-categories.png).
      copy(text).then(function (ok) { Old.toast(ok ? 'Copied' : '無法複製，請手動輸入代碼 ' + text); });
    }
  });

  Buy.onRestore(render);
  render();
})();
