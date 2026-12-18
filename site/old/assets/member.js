/* member.js — 會員中心 (member.html) of the OLD baseline, after docs/reference/05-member-center.png:
 * green header, 成為寵i會員 card, 美肌檔案, 我的電子錢包, 工具, 更多 — plus a demo sign-in
 * (member.html?login=1 opens it; an optional &return=<page>.html goes back there afterwards).
 * 非官方學術專題：舊版介面重現，僅供易用性測試 · Unofficial academic recreation. */
(function () {
  'use strict';
  var Old = window.Old, Buy = window.Buy, D = Old.data, esc = Old.esc, fmt = Old.fmt, $ = Buy.$;

  // Pages the sign-in may return to (exact names only, never an arbitrary URL).
  var RETURN_TO = ['checkout.html', 'bag.html', 'coupons.html', 'index.html'];
  var ORDERS_SHOWN = 3;
  var showAllOrders = false;

  // ——— icons (drawn here; not Watsons artwork) ——————————————————————————————
  var LINE = ' fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  function star(cx, cy, R) {
    var pts = [];
    for (var i = 0; i < 10; i++) {
      var r = i % 2 ? R * 0.45 : R, a = -Math.PI / 2 + i * Math.PI / 5;
      pts.push((cx + r * Math.cos(a)).toFixed(2) + ' ' + (cy + r * Math.sin(a)).toFixed(2));
    }
    return 'M' + pts.join('L') + 'Z';
  }
  function cog(cx, cy, n, rIn, rOut) {
    var pts = [], step = Math.PI * 2 / n;
    for (var i = 0; i < n; i++) {
      [[-0.31, rIn], [-0.16, rOut], [0.16, rOut], [0.31, rIn]].forEach(function (p) {
        var a = (i + p[0]) * step;
        pts.push((cx + p[1] * Math.cos(a)).toFixed(2) + ' ' + (cy + p[1] * Math.sin(a)).toFixed(2));
      });
    }
    return 'M' + pts.join('L') + 'Z';
  }
  var ICON = {
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" aria-hidden="true"><path d="' + cog(12, 12, 8, 7.6, 10.4) + '"/><circle cx="12" cy="12" r="3.1"/></svg>',
    coupon: '<svg viewBox="0 0 32 20"' + LINE + '<path d="M1.500 1.500h20.500l8.500 8.500-8.500 8.500H1.500z"/><path d="M6.500 1.500v17"/>' +
      '<text x="15.300" y="14.200" text-anchor="middle" font-family="Arial, sans-serif" font-size="11.500" font-weight="700" fill="currentColor" stroke="none">$</text></svg>',
    ticket: '<svg viewBox="0 0 32 20"' + LINE + '<path d="M1.500 1.500h29v5.200a3.300 3.300 0 0 0 0 6.600v5.200h-29v-5.200a3.300 3.300 0 0 0 0-6.600z"/>' +
      '<path d="M10.500 5h4v4h-4zM17.500 5h4v4h-4zM10.500 11h4v4h-4z"/><path d="M18 11.700h.01M21 11.700h.01M19.500 13.400h.01M18 15h.01M21 15h.01" stroke-width="1.900"/></svg>',
    pin: '<svg viewBox="0 0 24 24"' + LINE + '<path d="M12 21.500s7-6.300 7-11.800A7 7 0 0 0 5 9.700c0 5.500 7 11.800 7 11.800Z"/><circle cx="12" cy="9.700" r="2.700"/></svg>',
    chat: '<svg viewBox="0 0 24 24"' + LINE + '<path d="M12 3.500c5 0 9 3.300 9 7.400s-4 7.400-9 7.400c-.9 0-1.800-.1-2.600-.3l-3.900 2.500.8-3.900C4.300 15.200 3 13.200 3 10.900c0-4.100 4-7.400 9-7.400Z"/>' +
      '<path d="M8.300 11h.01M12 11h.01M15.700 11h.01" stroke-width="2.200"/></svg>',
    cast: '<svg viewBox="0 0 24 24"' + LINE + '<path d="M3.500 9.500v-4H21V17h-7"/><path d="M3.500 12.500A7.500 7.500 0 0 1 11 20M3.500 16a4 4 0 0 1 4 4"/><path d="M3.700 19.800h.01" stroke-width="2.200"/>' +
      '<path d="M13.300 8.800v4.600l4-2.300z" fill="currentColor" stroke-width="1"/></svg>',
    news: '<svg viewBox="0 0 24 24"' + LINE + '<path d="M2.500 5H17v14H5a2.500 2.500 0 0 1-2.500-2.500z"/><path d="M17 8.500h4.500v8A2.500 2.500 0 0 1 19 19h-2"/>' +
      '<path d="M5.500 8h4.500v4H5.500zM12.300 8.300H14.500M12.300 11.700H14.500M5.500 14.500h9M5.500 16.800h9" stroke-width="1.300"/></svg>',
    chats: '<svg viewBox="0 0 24 24"' + LINE + '<path d="M2.500 4.500H15V13H9l-3 2.800V13H2.500z"/><path d="M17.500 8.500h4V17h-2.800v2.800l-3-2.800H12"/>' +
      '<path d="M6.300 8.800h.01M8.800 8.800h.01M11.300 8.800h.01" stroke-width="1.900"/></svg>',
    question: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.500" fill="currentColor"/>' +
      '<path d="M8.900 9.400a3.200 3.200 0 1 1 4.800 2.800c-1 .6-1.700 1.200-1.700 2.400" fill="none" stroke="#fff" stroke-width="2.100" stroke-linecap="round"/><circle cx="12" cy="17.800" r="1.300" fill="#fff"/></svg>',
    balloons: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><ellipse cx="6.500" cy="9.200" rx="3.900" ry="4.500"/><ellipse cx="17.500" cy="9.200" rx="3.900" ry="4.500"/></g>' +
      '<ellipse cx="12" cy="6.800" rx="4.300" ry="5" fill="currentColor" stroke="#fff" stroke-width=".9"/>' +
      '<path d="M6.500 13.700V21M12 11.800V22M17.500 13.700V21" fill="none" stroke="currentColor" stroke-width="1.300" stroke-linecap="round"/></svg>',
    bubble: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.500c5.500 0 10 3.800 10 8.500s-4.500 8.500-10 8.500c-1 0-2-.1-2.900-.4l-4.600 2.400 1-4.300C3.300 15.700 2 13.500 2 11c0-4.700 4.500-8.500 10-8.500Z" fill="currentColor"/>' +
      '<path d="M8.500 9.500h7M8.500 12.700h7" fill="none" stroke="#fff" stroke-width="1.700" stroke-linecap="round"/></svg>',
    stars: '<svg viewBox="0 0 26 24" aria-hidden="true"><path d="' + star(9.5, 14.5, 8.5) + '" fill="currentColor"/><path d="' + star(20, 5.5, 4.2) + '" fill="currentColor"/>' +
      '<path d="' + star(21, 18, 3.2) + '" fill="none" stroke="currentColor" stroke-width="1.200" stroke-linejoin="round"/></svg>',
  };

  // href = real page · act = handled here · neither = not part of this recreation (toast)
  var WALLET = [
    { label: '折價神券專區', icon: 'coupon', tone: 'pink', href: 'coupons.html' },
    { label: '電子票券', icon: 'ticket', tone: 'pink' },
  ];
  var TOOLS = [
    { label: '查詢門市', icon: 'pin', tone: 'teal', href: 'stores.html' },
    { label: '好文推薦', icon: 'chat', tone: 'teal', href: 'discover.html' },
    { label: '影音使用分享', breakAt: 4, icon: 'cast', tone: 'teal', href: 'discover.html' },
    { label: '最新型錄', icon: 'news', tone: 'teal' },
    { label: '線上客服', icon: 'chats', tone: 'teal' },
  ];
  var MORE = [
    { label: '常見問題', icon: 'question', tone: 'black', act: 'faq' },
    { label: '會員權益', icon: 'balloons', tone: 'black', act: 'benefits' },
    { label: '聯繫我們', icon: 'bubble', tone: 'black' },
    { label: '幫屈臣氏APP評分', icon: 'stars', tone: 'black' },
  ];
  function item(i) {
    var inner = '<span class="m-item__ico m-ico--' + i.tone + '">' + ICON[i.icon] + '</span><span class="m-item__label">' +
      (i.breakAt ? esc(i.label.slice(0, i.breakAt)) + '<br>' + esc(i.label.slice(i.breakAt)) : esc(i.label)) + '</span>';
    if (i.href) return '<a class="m-item" href="' + i.href + '">' + inner + '</a>';
    return '<button type="button" class="m-item"' + (i.act ? ' data-act="' + i.act + '"' : ' data-soon') + '>' + inner + '</button>';
  }

  // ——— sheets —————————————————————————————————————————————————————
  function campaign(id) { return D.campaigns.filter(function (c) { return c.id === id; })[0]; }
  function list(items) { return '<ul>' + items.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>'; }
  function faqHtml() {
    var bogo = campaign('bogo'), half = campaign('moisture-week');
    return '<h3>運費怎麼計算？</h3>' + list(D.deliveryOptions.map(function (d) {
        return d.title + '：' + (d.fee ? '運費 ' + fmt(d.fee) + (d.freeOver ? '，滿 ' + fmt(d.freeOver) + ' 免運' : '') : '免運費') + '。' + d.detail;
      })) +
      '<h3>優惠代碼怎麼使用？</h3><p>在結帳頁的「優惠代碼」欄位輸入代碼後按「套用」，每筆訂單限用一組。代碼可在<a href="coupons.html">折價神券專區</a>查看。</p>' +
      (bogo ? '<h3>買1送1 怎麼計算？</h3>' + list(bogo.rules) : '') +
      (half ? '<h3>第2件5折 怎麼計算？</h3>' + list(half.rules) : '') +
      '<h3>這裡的訂單是真的嗎？</h3><p>不是。本網站是學術專題的介面重現，所有價格、活動與訂單皆為模擬，不會扣款或出貨。</p>';
  }
  function benefitsHtml() {
    var day = campaign('chongi-day');
    var own = D.coupons.filter(function (c) { return c.memberOnly; });
    return '<h3>會員專屬折價券</h3>' + (own.length ? list(own.map(function (c) {
        return '結帳輸入 ' + c.code + '：' + c.title + '（至 ' + c.expires + '）';
      })) : '<p>目前沒有會員專屬折價券。</p>') +
      (day ? '<h3>' + esc(day.title) + '｜' + esc(day.headline) + '</h3><p>' + esc(day.period) + '</p>' + list(day.rules) : '') +
      '<p class="o-muted" style="margin-top:14px">點數累積與折抵未包含在本重現版本；會員權益皆為示意。</p>';
  }
  function settingsHtml() {
    var m = Old.state.member;
    return (m
        ? '<div class="m-setrow"><span>帳號</span><span>' + esc(m.name) + '・' + esc(Buy.maskPhone(m.phone)) + '</span></div>' +
          '<button type="button" class="m-setrow m-setrow--danger" data-act="logout"><span>登出</span><span></span></button>'
        : '<button type="button" class="m-setrow" data-act="login"><span>帳號</span><span>登入 / 註冊</span></button>') +
      '<div class="m-setrow"><span>版本</span><span>舊版介面重現</span></div>' +
      '<p class="o-muted" style="margin-top:14px">' + esc(Old.DISCLAIMER) + '</p>';
  }
  function openSheet(title, html) {
    $('m-sheet-title').textContent = title;
    $('m-sheet-body').innerHTML = html;
    Buy.openModal($('m-sheet'));
  }

  // ——— sign-in ————————————————————————————————————————————————————
  function loginError(id, msg) {
    var out = $('le-' + id), input = $('l-' + id);
    out.textContent = msg || ''; out.hidden = !msg;
    input.classList.toggle('is-error', !!msg);
    if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
  }
  function openLogin() {
    var m = Old.state.member;
    $('l-name').value = m ? m.name : '';
    $('l-phone').value = m ? m.phone : '';
    loginError('name', ''); loginError('phone', '');
    Buy.openModal($('m-login'), $('l-name'));
  }
  function returnTarget() {
    var r = Old.qs('return');
    return RETURN_TO.indexOf(r) >= 0 ? r : null;
  }
  function submitLogin(ev) {
    ev.preventDefault();
    var name = $('l-name').value.trim(), phone = $('l-phone').value;
    var badName = !name, badPhone = !/^09\d{8}$/.test(phone);
    loginError('name', badName ? '請輸入姓名或暱稱' : '');
    loginError('phone', badPhone ? '請輸入 09 開頭的 10 碼手機號碼' : '');
    if (badName || badPhone) { (badName ? $('l-name') : $('l-phone')).focus(); return; }
    Old.signIn({ name: name, phone: phone });
    var back = returnTarget();
    if (back) { location.replace(back); return; }
    Buy.closeModal();
    render();
    Old.toast('登入成功，歡迎 ' + name);
  }
  function logout() {
    Old.signOut();
    Buy.closeModal();
    render();
    Old.toast('已登出');
  }

  // ——— page ——————————————————————————————————————————————————————
  function renderOrders() {
    var m = Old.state.member, orders = Old.state.orders;
    $('m-orders').hidden = !(m || orders.length);
    if (!orders.length) { $('m-orders-list').innerHTML = '<p class="m-orders__empty">目前沒有訂單。</p>'; $('m-orders-more').hidden = true; return; }
    var shown = showAllOrders ? orders : orders.slice(0, ORDERS_SHOWN);
    $('m-orders-list').innerHTML = shown.map(function (o) {
      var n = o.lines.reduce(function (s, l) { return s + l.qty; }, 0);
      return '<a class="m-order" href="order.html?id=' + encodeURIComponent(o.id) + '"><span class="m-order__body"><span class="m-order__id">' + esc(o.id) + '</span>' +
        '<span class="m-order__meta">' + esc(Buy.dateTime(o.createdAt)) + '・' + n + ' 件・' + esc((Old.deliveryOption(o.delivery) || {}).title || '') + '</span></span>' +
        '<span class="m-order__side">' + fmt(o.total) + '<small>訂單成立</small></span>' + Old.icon('chevron') + '</a>';
    }).join('');
    var more = $('m-orders-more');
    more.hidden = orders.length <= ORDERS_SHOWN;
    more.innerHTML = (showAllOrders ? '收合' : '查看全部（' + orders.length + '）') + Old.icon('chevron');
  }
  function render() {
    var m = Old.state.member;
    $('m-name').textContent = m ? m.name : '點此註冊';
    $('m-title').textContent = m ? 'Hi, ' + m.name : '成為寵i會員';
    $('m-sub').textContent = m ? '寵i會員・' + Buy.maskPhone(m.phone) : '加入會員可享專屬優惠';
    $('m-btn').textContent = m ? '登出' : '登入/註冊';
    renderOrders();
  }

  $('m-gear').innerHTML = ICON.gear;
  $('m-login-back').innerHTML = Old.icon('back');
  $('m-sheet-close').innerHTML = Old.icon('close');
  $('m-wallet').innerHTML = WALLET.map(item).join('');
  $('m-tools').innerHTML = TOOLS.map(item).join('');
  $('m-more').innerHTML = MORE.map(item).join('');

  $('m-name').addEventListener('click', function () { if (Old.isMember()) openSheet('設定', settingsHtml()); else openLogin(); });
  $('m-btn').addEventListener('click', function () { if (Old.isMember()) logout(); else openLogin(); });
  $('m-gear').addEventListener('click', function () { openSheet('設定', settingsHtml()); });
  $('m-orders-more').addEventListener('click', function () { showAllOrders = !showAllOrders; renderOrders(); });
  $('m-login-form').addEventListener('submit', submitLogin);
  $('m-login-form').addEventListener('input', function (ev) {
    if (ev.target.id === 'l-phone') { ev.target.value = ev.target.value.replace(/\D/g, '').slice(0, 10); loginError('phone', ''); }
    if (ev.target.id === 'l-name') loginError('name', '');
  });
  document.addEventListener('click', function (ev) {
    var t = ev.target.closest ? ev.target.closest('[data-soon], [data-act]') : null;
    if (!t) return;
    if (t.hasAttribute('data-soon')) { Buy.soon(); return; }
    var act = t.getAttribute('data-act');
    if (act === 'faq') openSheet('常見問題', faqHtml());
    else if (act === 'benefits') openSheet('會員權益', benefitsHtml());
    else if (act === 'login') openLogin();
    else if (act === 'logout') logout();
  });

  Buy.onRestore(render);
  render();
  if (Old.qs('login') === '1') {
    if (!Old.isMember()) openLogin();
    else if (returnTarget()) location.replace(returnTarget());
  }
})();
