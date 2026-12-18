/* =============================================================================
 * old.js — shared runtime of the OLD-version baseline (current Watsons TW app
 * recreated for usability testing). Vanilla JS, no dependencies.
 * 非官方學術專題：舊版介面重現，僅供易用性測試 · Unofficial academic recreation.
 *
 * Load order on every page (relative paths, works from file:// and /old/):
 *   <link rel="stylesheet" href="assets/old.css">
 *   <script src="data.js"></script>          -> window.OLD_DATA (generated)
 *   <script src="assets/old.js"></script>    -> window.Old
 *
 * AUTO-MOUNTED CHROME (rendered on DOMContentLoaded, no JS needed in the page)
 *   <header data-old-header="home"></header>                 black home header + top tabs
 *   <header data-old-header="page" data-title="購物袋"         black inner header: back, title,
 *           data-back="index.html" data-actions="search bag"> search + bag icons (both optional;
 *   </header>                                                data-back omitted = history.back())
 *   <nav data-old-tabbar="home|cat|discover|bag|member|none"></nav>   bottom tab bar
 *   <footer data-old-footer></footer>                        the mandatory disclaimer line
 *   Any element with [data-bag-count] gets the bag item count (hidden when 0).
 *   Any element with [data-add="<productId>"] adds the default size/shade on click
 *   (click is swallowed, toast shown) — used by product tiles.
 *
 * URL SCHEME (all relative, inside /old/)
 *   index.html                       首頁 (splash once per browser session)
 *   search.html?q=<text>             搜尋 (no q = search entry with history/trending)
 *   list.html?cat=<categoryId>[&sub=<subcategory>] | ?promo=<promo> | ?brand=<brandId>
 *                                    商品列表 (params may be combined; none = all products)
 *       categoryId: skincare | makeup | body | hair | oral | men
 *       promo:      bogo | second50 | online | new | express | points | gift
 *   product.html?id=<productId>      商品頁
 *   categories.html[?tab=brand]      分類 / 品牌
 *   discover.html                    發現
 *   bag.html                         購物袋
 *   checkout.html                    結帳
 *   order.html?id=<orderId>          訂單完成
 *   member.html                      會員中心 (login lives here; ?login=1 opens the login form)
 *   stores.html[?id=<storeId>]       查詢門市 (id = store detail)
 *   coupons.html                     折價神券專區 (coupon wallet; shows the codes to type)
 *   Test-only query params, accepted on ANY page, never change what is shown:
 *     ?task=1..4[&pid=<productId>]   remembered in sessionStorage for the tab/iframe
 *     ?reset=1                       wipes localStorage state before the page renders
 *
 * STATE — localStorage key "watsons.old.v1" (Old.KEY), JSON:
 *   { v: 1,
 *     bag: [{ key:"<productId>|<sizeId>|<shadeId or ->", productId, sizeId, shadeId|null, qty(1..10) }],
 *     recent: [productId, …]            most-recent first, max 12
 *     wishlist: [productId, …],
 *     searchHistory: [string, …]        most-recent first, max 10
 *     member: null | { name, phone, since:"YYYY-MM-DD" },
 *     couponCode: null | "W12"          code typed and accepted at checkout
 *     claimedCoupons: ["FLASH120", …]   領取 pressed in 折價神券專區
 *     delivery: "home" | "pickup" | "express"     (default "home")
 *     pickupStoreId: "<storeId>"                  (default "xinyi")
 *     checkout: { recipient, phone, address, payment:"card"|"linepay"|"cod" }  last form values
 *     orders: [{ id, createdAt(ISO), lines:[{key,productId,sizeId,shadeId,qty,name,brand,
 *                unitPrice,payable,sizeLabel,shadeName,image}], subtotal, discount, shipping,
 *                total, savings, delivery, storeId, address, recipient, phone, payment,
 *                couponCode, status:"placed" }]   newest first
 *   }
 *
 * JS API — window.Old
 *   Data
 *     Old.data                          window.OLD_DATA
 *     Old.product(id) / Old.brand(id) / Old.category(id) / Old.store(id) / Old.coupon(code)
 *     Old.deliveryOption(id)            { id, title, detail, fee, freeOver }
 *     Old.products({ cat, sub, promo, brand, q })   filtered array (all filters optional)
 *     Old.search(q)                     products whose name/brand/category/subcategory match
 *     Old.lowestPrice(p)                number
 *     Old.promoLabels(p)                ["買1送1","閃電送", …] in display order
 *     Old.offer(p, price)               null | { title, detail, qty } — promotion arithmetic
 *                                       (e.g. 買1送1 → "2 件 $329，平均每件 $165")
 *   Formatting / helpers
 *     Old.fmt(n) -> "$1,234"   Old.num(n) -> "1,234"   Old.esc(str)   Old.qs(name)
 *     Old.icon(name)                    inline SVG string; names: search bag back chevron close
 *                                       plus minus pin clock phone trash heart check cart up
 *                                       gear camera megaphone home grid discover user
 *     Old.toast(text)                   dark "Copied"-style toast
 *   State
 *     Old.state                         live object (read); mutate through the functions below
 *     Old.save()                        persist Old.state (after a direct mutation)
 *     Old.reset()                       back to the initial state
 *   Bag & pricing (rules identical to src/store/store.tsx)
 *     Old.addToBag(productId, sizeId?, shadeId?, qty=1) -> line     (max 10 per line)
 *     Old.setQty(key, qty)  (qty<=0 removes)   Old.removeLine(key)   Old.clearBag()
 *     Old.bagCount()                    total units
 *     Old.priceLine(line) -> { …line, product, size, shadeName, isBogo, isSecondHalf,
 *                              payableUnits, lineTotal, lineCompareAt }
 *         買1送1 charges ceil(qty/2) units; 第2件5折 halves every second unit.
 *     Old.totals(opts?) -> { lines, subtotal, savings, itemCount, coupon, couponError,
 *                            discount, shipping, freeShippingGap, total, delivery }
 *         opts = { couponCode, delivery } override state. The coupon is NEVER automatic:
 *         discount is 0 unless a code was typed and accepted.
 *   Coupons (typed by hand, as in the current app)
 *     Old.applyCoupon(code) -> { ok:true, coupon, discount } | { ok:false, error }
 *         validates code, min spend, 閃電送-only, member-only; stores state.couponCode on ok
 *     Old.removeCoupon()    Old.claimCoupon(code) -> bool    Old.isClaimed(code)
 *   Delivery / member / history
 *     Old.setDelivery("home"|"pickup"|"express")   Old.setPickupStore(storeId)
 *     Old.signIn({ name, phone })   Old.signOut()   Old.isMember()
 *     Old.pushRecent(productId)     Old.rememberSearch(q)   Old.clearSearchHistory()
 *     Old.toggleWish(productId) -> bool            Old.isWished(productId)
 *   Orders
 *     Old.placeOrder({ recipient, phone, address, payment, storeId }) -> order | null
 *         snapshots totals, empties the bag, clears the coupon. Then go to order.html?id=…
 *     Old.order(id)
 *   Rendering
 *     Old.renderHeader(el, { type:"home"|"page", title, back, actions:["search","bag"] })
 *     Old.renderTabBar(el, active)      Old.refreshBadges()
 *     Old.tile(p, { rank, wide }) -> HTML string of a product tile (.o-tile)
 *     Old.grid(products) -> HTML string of a 2-column .o-grid of tiles
 *   Test hook (no UI). The page that reaches a task's end state calls ONE of:
 *     Old.reach("product", { pid })     product.html, once the product is rendered (tasks 1, 2)
 *     Old.reach("order",   { orderId }) order.html, once the confirmation is rendered (task 3)
 *     Old.reach("store",   { storeId }) stores.html, when a store's detail/hours are shown (task 4)
 *     -> window.parent.postMessage({ type:"ux-task-done", version:"old", task:n, t:Date.now(),
 *        kind, pid?, orderId?, storeId? }, "*"), once per page load per task.
 *        With ?task=n active only that task fires (and for 1/2 only if pid matches when
 *        ?pid= was given). With no ?task, product→1, order→3, store→4.
 *     Old.task -> null | { n, pid }     Old.taskDone(n, extra)  low-level post
 *   Generic events for the project's testing kit (same shape as the new version), posted to the
 *   embedding page alongside the hook above: { type:"ux-event", version:"old", event, …, t } with
 *   event = ready | screen{path,query} (path like "/stores", "/" for home) | search{query}
 *         | product-view{productId} | cart-add{productId,qty}
 *         | order-placed{orderId,total,coupon,delivery,productIds,itemCount} | store-view{storeId}.
 * ============================================================================= */
(function () {
  'use strict';
  var D = window.OLD_DATA;
  if (!D) { console.error('old.js: data.js must be loaded first'); return; }

  var KEY = 'watsons.old.v1';
  var TASK_KEY = 'watsons.old.task';
  var DISCLAIMER = '非官方學術專題：舊版介面重現，僅供易用性測試 · Unofficial academic recreation for usability testing';

  // ——— helpers ————————————————————————————————————————————————————
  var params = new URLSearchParams(location.search);
  function qs(name) { return params.get(name); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function fmt(n) { return '$' + num(n); }
  function index(list, key) { var m = {}; list.forEach(function (x) { m[x[key]] = x; }); return m; }

  var productsById = index(D.products, 'id');
  var brandsById = index(D.brands, 'id');
  var categoriesById = index(D.categories, 'id');
  var storesById = index(D.stores, 'id');
  var deliveryById = index(D.deliveryOptions, 'id');

  function product(id) { return productsById[id] || null; }
  function brand(id) { return brandsById[id] || null; }
  function category(id) { return categoriesById[id] || null; }
  function store(id) { return storesById[id] || null; }
  function deliveryOption(id) { return deliveryById[id] || null; }
  function coupon(code) {
    var c = String(code || '').trim().toUpperCase();
    return D.coupons.filter(function (x) { return x.code.toUpperCase() === c; })[0] || null;
  }
  function lowestPrice(p) { return Math.min.apply(null, p.sizes.map(function (s) { return s.price; })); }

  var PROMO_ORDER = ['bogo', 'second50', 'gift', 'points', 'new', 'online', 'express'];
  function promoLabels(p) {
    return PROMO_ORDER.filter(function (k) { return p.promos.indexOf(k) >= 0; }).map(function (k) { return D.promoLabel[k]; });
  }
  function offer(p, price) {
    if (p.promos.indexOf('bogo') >= 0) return { title: '買1送1', detail: '2 件 ' + fmt(price) + '，平均每件 ' + fmt(price / 2), qty: 2 };
    if (p.promos.indexOf('second50') >= 0) return { title: '第2件5折', detail: '2 件 ' + fmt(price * 1.5) + '，平均每件 ' + fmt(price * 0.75), qty: 2 };
    if (p.promos.indexOf('points') >= 0) return { title: '寵i點數加碼', detail: '寵i會員購買指定品享點數加碼（示意）', qty: 1 };
    if (p.promos.indexOf('gift') >= 0) return { title: '滿額贈', detail: '指定商品滿 $1,500 送品牌好禮（示意）', qty: 1 };
    return null;
  }

  function norm(s) { return String(s || '').toLowerCase().replace(/\s+/g, ''); }
  function search(q) {
    var words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return D.products.filter(function (p) {
      var b = brand(p.brandId), c = category(p.category);
      var hay = norm([p.name, b && b.name, b && b.nameEn, c && c.name, p.subcategory, promoLabels(p).join(' ')].join(' '));
      return words.every(function (w) { return hay.indexOf(norm(w)) >= 0; });
    });
  }
  function products(f) {
    f = f || {};
    var list = f.q ? search(f.q) : D.products.slice();
    return list.filter(function (p) {
      if (f.cat && p.category !== f.cat) return false;
      if (f.sub && p.subcategory !== f.sub) return false;
      if (f.promo && p.promos.indexOf(f.promo) < 0) return false;
      if (f.brand && p.brandId !== f.brand) return false;
      return true;
    });
  }

  // ——— state ——————————————————————————————————————————————————————
  function initial() {
    return {
      v: 1, bag: [], recent: [], wishlist: [], searchHistory: [], member: null, couponCode: null,
      claimedCoupons: [], delivery: 'home', pickupStoreId: 'xinyi',
      checkout: { recipient: '', phone: '', address: '', payment: 'card' }, orders: [],
    };
  }
  function load() {
    var s = initial();
    try {
      if (qs('reset') === '1') localStorage.removeItem(KEY);
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var saved = JSON.parse(raw);
        if (saved && saved.v === 1) Object.keys(s).forEach(function (k) {
          var nullable = k === 'member' || k === 'couponCode';
          if (saved[k] !== undefined && (saved[k] !== null || nullable)) s[k] = saved[k];
        });
      }
    } catch (e) { /* storage unavailable: run in memory */ }
    return s;
  }
  var state = load();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
    refreshBadges();
  }
  function reset() { var s = initial(); Object.keys(s).forEach(function (k) { state[k] = s[k]; }); save(); }

  // ——— bag & pricing (mirrors src/store/store.tsx) ————————————————————————
  function lineKey(productId, sizeId, shadeId) { return [productId, sizeId, shadeId || '-'].join('|'); }
  function addToBag(productId, sizeId, shadeId, qty) {
    var p = product(productId);
    if (!p) return null;
    sizeId = sizeId || p.sizes[0].id;
    if (!shadeId && p.shades.length) shadeId = p.shades[0].id;
    qty = qty || 1;
    var key = lineKey(productId, sizeId, shadeId);
    emit('cart-add', { productId: productId, qty: qty });
    var line = state.bag.filter(function (l) { return l.key === key; })[0];
    if (line) line.qty = Math.min(line.qty + qty, 10);
    else { line = { key: key, productId: productId, sizeId: sizeId, shadeId: shadeId || null, qty: Math.min(qty, 10) }; state.bag.push(line); }
    save();
    return line;
  }
  function setQty(key, qty) {
    if (qty <= 0) return removeLine(key);
    state.bag.forEach(function (l) { if (l.key === key) l.qty = Math.min(qty, 10); });
    save();
  }
  function removeLine(key) { state.bag = state.bag.filter(function (l) { return l.key !== key; }); save(); }
  function clearBag() { state.bag = []; state.couponCode = null; save(); }
  function bagCount() { return state.bag.reduce(function (n, l) { return n + l.qty; }, 0); }

  function priceLine(line) {
    var p = product(line.productId);
    if (!p) return null;
    var size = p.sizes.filter(function (s) { return s.id === line.sizeId; })[0] || p.sizes[0];
    var isBogo = p.promos.indexOf('bogo') >= 0;
    var isSecondHalf = !isBogo && p.promos.indexOf('second50') >= 0;
    var payableUnits = isBogo ? Math.ceil(line.qty / 2) : line.qty;
    var halfUnits = isSecondHalf ? Math.floor(line.qty / 2) : 0;
    var lineTotal = Math.round(payableUnits * size.price - halfUnits * size.price * 0.5);
    var shade = p.shades.filter(function (s) { return s.id === line.shadeId; })[0];
    return {
      key: line.key, productId: line.productId, sizeId: size.id, shadeId: line.shadeId || null, qty: line.qty,
      product: p, size: size, shadeName: shade ? shade.name : null, isBogo: isBogo, isSecondHalf: isSecondHalf,
      payableUnits: payableUnits, lineTotal: lineTotal, lineCompareAt: line.qty * (size.compareAt || size.price),
    };
  }
  function couponProblem(c, subtotal, delivery) {
    if (c.expressOnly && delivery !== 'express') return '此券限閃電送 1 小時訂單';
    if (c.memberOnly && !state.member) return '此券限寵i會員使用，請先登入';
    if (subtotal < c.minSpend) return '未達使用門檻，再買 ' + fmt(c.minSpend - subtotal) + ' 即可使用';
    return null;
  }
  function totals(opts) {
    opts = opts || {};
    var delivery = opts.delivery || state.delivery;
    var code = opts.couponCode !== undefined ? opts.couponCode : state.couponCode;
    var lines = state.bag.map(priceLine).filter(Boolean);
    var subtotal = lines.reduce(function (s, l) { return s + l.lineTotal; }, 0);
    var savings = lines.reduce(function (s, l) { return s + (l.lineCompareAt - l.lineTotal); }, 0);
    var itemCount = lines.reduce(function (s, l) { return s + l.qty; }, 0);
    var c = code ? coupon(code) : null, couponError = null, discount = 0;
    if (code && !c) couponError = '優惠代碼無效，請重新輸入';
    if (c) { couponError = couponProblem(c, subtotal, delivery); if (!couponError) discount = c.discount; }
    var opt = deliveryOption(delivery);
    var shipping = lines.length === 0 ? 0 : (opt.freeOver > 0 && subtotal >= opt.freeOver ? 0 : opt.fee);
    var freeShippingGap = opt.freeOver > 0 && subtotal < opt.freeOver ? opt.freeOver - subtotal : 0;
    return {
      lines: lines, subtotal: subtotal, savings: savings, itemCount: itemCount, coupon: c, couponError: couponError,
      discount: discount, shipping: shipping, freeShippingGap: freeShippingGap, delivery: delivery,
      total: Math.max(0, subtotal - discount + shipping),
    };
  }

  // ——— coupons ————————————————————————————————————————————————————
  function applyCoupon(code) {
    var typed = String(code || '').trim();
    if (!typed) return { ok: false, error: '請輸入優惠代碼' };
    var c = coupon(typed);
    if (!c) return { ok: false, error: '優惠代碼無效，請重新輸入' };
    var t = totals({ couponCode: null });
    var problem = couponProblem(c, t.subtotal, t.delivery);
    if (problem) return { ok: false, error: problem, coupon: c };
    state.couponCode = c.code; save();
    return { ok: true, coupon: c, discount: c.discount };
  }
  function removeCoupon() { state.couponCode = null; save(); }
  function isClaimed(code) { return state.claimedCoupons.indexOf(code) >= 0; }
  function claimCoupon(code) {
    var c = coupon(code);
    if (!c) return false;
    if (!isClaimed(c.code)) { state.claimedCoupons.push(c.code); save(); }
    return true;
  }

  // ——— delivery / member / history ————————————————————————————————————
  function setDelivery(id) { if (deliveryOption(id)) { state.delivery = id; save(); } }
  function setPickupStore(id) { if (store(id)) { state.pickupStoreId = id; save(); } }
  function signIn(m) {
    state.member = { name: (m && m.name) || '會員', phone: (m && m.phone) || '', since: new Date().toISOString().slice(0, 10) };
    save(); return state.member;
  }
  function signOut() { state.member = null; save(); }
  function isMember() { return !!state.member; }
  function pushRecent(id) {
    if (!product(id)) return;
    state.recent = [id].concat(state.recent.filter(function (x) { return x !== id; })).slice(0, 12); save();
  }
  function rememberSearch(q) {
    q = String(q || '').trim(); if (!q) return;
    emit('search', { query: q });
    state.searchHistory = [q].concat(state.searchHistory.filter(function (x) { return x !== q; })).slice(0, 10); save();
  }
  function clearSearchHistory() { state.searchHistory = []; save(); }
  function isWished(id) { return state.wishlist.indexOf(id) >= 0; }
  function toggleWish(id) {
    if (isWished(id)) state.wishlist = state.wishlist.filter(function (x) { return x !== id; });
    else state.wishlist.unshift(id);
    save(); return isWished(id);
  }

  // ——— orders ————————————————————————————————————————————————————
  function placeOrder(info) {
    info = info || {};
    var t = totals();
    if (!t.lines.length) return null;
    var now = new Date();
    var id = 'W' + now.toISOString().slice(2, 10).replace(/-/g, '') + String(Math.floor(1000 + Math.random() * 9000));
    var o = {
      id: id, createdAt: now.toISOString(),
      lines: t.lines.map(function (l) {
        var b = brand(l.product.brandId);
        return {
          key: l.key, productId: l.productId, sizeId: l.sizeId, shadeId: l.shadeId, qty: l.qty, name: l.product.name,
          brand: b ? b.name : '', unitPrice: l.size.price, payable: l.lineTotal, sizeLabel: l.size.label,
          shadeName: l.shadeName, image: l.product.image,
        };
      }),
      subtotal: t.subtotal, discount: t.discount, shipping: t.shipping, total: t.total, savings: t.savings,
      delivery: t.delivery, storeId: t.delivery === 'pickup' ? (info.storeId || state.pickupStoreId) : null,
      address: t.delivery === 'pickup' ? '' : (info.address || ''), recipient: info.recipient || '', phone: info.phone || '',
      payment: info.payment || 'card', couponCode: t.discount ? t.coupon.code : null, status: 'placed',
    };
    state.orders.unshift(o);
    state.checkout = { recipient: o.recipient, phone: o.phone, address: info.address || '', payment: o.payment };
    state.bag = []; state.couponCode = null;
    save();
    return o;
  }
  function order(id) { return state.orders.filter(function (o) { return o.id === id; })[0] || null; }

  // ——— generic usability-test events (no UI) ——————————————————————————————
  // Same message shape as the new-version prototype, so one testing kit can follow both:
  //   { type:'ux-event', version:'old', event, ...detail, t }   posted to the embedding page only.
  // Events: ready, screen{path}, search{query}, product-view{productId}, cart-add{productId,qty},
  //         order-placed{orderId,total,coupon,delivery,productIds,itemCount}, store-view{storeId}.
  function emit(event, detail) {
    try {
      if (!window.parent || window.parent === window) return;
      var msg = { type: 'ux-event', version: 'old', event: event, t: Date.now() };
      if (detail) Object.keys(detail).forEach(function (k) { if (msg[k] === undefined) msg[k] = detail[k]; });
      window.parent.postMessage(msg, '*');
    } catch (e) { /* not embedded */ }
  }

  // ——— test hook (no UI) ——————————————————————————————————————————————
  var task = null;
  (function () {
    var n = parseInt(qs('task'), 10);
    var fromUrl = n >= 1 && n <= 4 ? { n: n, pid: qs('pid') || null } : null;
    try {
      if (fromUrl) sessionStorage.setItem(TASK_KEY, JSON.stringify(fromUrl));
      task = JSON.parse(sessionStorage.getItem(TASK_KEY) || 'null');
    } catch (e) { task = fromUrl; }
  })();
  var posted = {};
  function taskDone(n, extra) {
    if (posted[n]) return false;
    posted[n] = true;
    var msg = { type: 'ux-task-done', version: 'old', task: n, t: Date.now() };
    if (extra) Object.keys(extra).forEach(function (k) { if (msg[k] === undefined) msg[k] = extra[k]; });
    try { window.parent.postMessage(msg, '*'); } catch (e) { /* not embedded */ }
    return true;
  }
  var KIND_TASKS = { product: [1, 2], order: [3], store: [4] };
  function reach(kind, detail) {
    var candidates = KIND_TASKS[kind];
    if (!candidates) return false;
    detail = detail || {};
    var extra = { kind: kind };
    Object.keys(detail).forEach(function (k) { extra[k] = detail[k]; });
    if (kind === 'product' && detail.pid) emit('product-view', { productId: detail.pid });
    if (kind === 'store' && detail.storeId) emit('store-view', { storeId: detail.storeId });
    if (kind === 'order' && detail.orderId) {
      var placed = order(detail.orderId);
      if (placed) emit('order-placed', {
        orderId: placed.id, total: placed.total, coupon: placed.couponCode || null, delivery: placed.delivery,
        productIds: placed.lines.map(function (l) { return l.productId; }),
        itemCount: placed.lines.reduce(function (n, l) { return n + l.qty; }, 0),
      });
    }
    if (task) {
      if (candidates.indexOf(task.n) < 0) return false;
      if (kind === 'product' && task.pid && detail.pid && task.pid !== detail.pid) return false;
      return taskDone(task.n, extra);
    }
    return taskDone(candidates[0], extra);
  }

  // ——— icons ————————————————————————————————————————————————————
  var S = '<svg class="o-ico" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  var ICONS = {
    search: S + '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>',
    bag: S + '<path d="M5 8h14l-1 13H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
    back: S + '<path d="M15 4 7 12l8 8"/></svg>',
    chevron: S + '<path d="m9 5 7 7-7 7"/></svg>',
    close: S + '<path d="M5 5l14 14M19 5 5 19"/></svg>',
    plus: S + '<path d="M12 5v14M5 12h14"/></svg>',
    minus: S + '<path d="M5 12h14"/></svg>',
    pin: S + '<path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    clock: S + '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    phone: S + '<path d="M6 3h3l2 5-2 1.5a12 12 0 0 0 5.5 5.5L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3Z"/></svg>',
    trash: S + '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/></svg>',
    heart: S + '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z"/></svg>',
    check: S + '<path d="m4 12.5 5 5L20 6.5"/></svg>',
    cart: S + '<path d="M3 4h2.5l2.2 11h10.600L20.500 7H7"/><circle cx="9.5" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/></svg>',
    up: '<svg class="o-ico" viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M12 3 4 12h5v8h6v-8h5L12 3Z"/></svg>',
    gear: S + '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100"/></svg>',
    camera: S + '<path d="M4 8h3l1.500-2h7L17 8h3v11H4V8Z"/><circle cx="12" cy="13" r="3.2"/></svg>',
    megaphone: S + '<path d="M4 10v4h3l7 4V6l-7 4H4Z"/><path d="M17.500 9.500a3.500 3.500 0 0 1 0 5"/></svg>',
    home: '<span class="o-wmark" aria-hidden="true">w</span>',
    grid: S + '<circle cx="7.5" cy="7.5" r="3.2"/><circle cx="16.5" cy="7.5" r="3.2"/><circle cx="7.5" cy="16.5" r="3.2"/><circle cx="16.5" cy="16.5" r="3.2"/></svg>',
    discover: S + '<path d="M5 4h14v12H11l-4 4v-4H5V4Z"/><path d="m9 8 1.300 4.500L12 9l1.700 3.500L15 8"/></svg>',
    user: S + '<circle cx="12" cy="12" r="9"/><path d="M7 11.5a5 5 0 0 1 10 0c0 3-2.200 5-5 5s-5-2-5-5Z"/><path d="M9.500 13.500c1.500 1.200 3.500 1.200 5 0"/></svg>',
  };
  function icon(name) { return ICONS[name] || ''; }

  // ——— rendering ——————————————————————————————————————————————————
  var TOP_TABS = [
    { label: '買1送1', href: 'list.html?promo=bogo', hot: true },
    { label: '日用品/食品', href: 'list.html?cat=body' },
    { label: '保健', href: 'list.html?cat=oral' },
    { label: '護膚/醫美', href: 'list.html?cat=skincare' },
    { label: '網路限定', href: 'list.html?promo=online' },
    { label: '彩妝', href: 'list.html?cat=makeup' },
    { label: '美髮', href: 'list.html?cat=hair' },
    { label: '男士', href: 'list.html?cat=men' },
  ];
  var TABS = [
    { id: 'home', label: '首頁', href: 'index.html', icon: 'home' },
    { id: 'cat', label: '分類', href: 'categories.html', icon: 'grid' },
    { id: 'discover', label: '發現', href: 'discover.html', icon: 'discover' },
    { id: 'bag', label: '購物袋', href: 'bag.html', icon: 'bag' },
    { id: 'member', label: '會員中心', href: 'member.html', icon: 'user' },
  ];

  function renderHeader(el, opts) {
    if (!el) return;
    opts = opts || {};
    if (opts.type === 'home') {
      el.className = 'o-header';
      el.innerHTML =
        '<div class="o-header__row">' +
          '<a class="o-header__me" href="member.html"><span class="o-logo-tile" aria-hidden="true">w</span>' +
          '<span class="o-greet">' + (state.member ? 'Hi,' + esc(state.member.name) : 'Hi,您好') + '</span></a>' +
          '<a class="o-iconbtn o-iconbtn--teal" href="search.html" aria-label="搜尋">' + icon('search') + '</a>' +
          '<a class="o-flash-pill" href="list.html?promo=express" aria-label="閃電送 1小時"><span class="o-flash-pill__t">閃電送</span><span class="o-flash-pill__s">1小時</span><span class="o-flash-pill__a" aria-hidden="true">»</span></a>' +
        '</div>' +
        '<nav class="o-toptabs" aria-label="主題分類">' +
          TOP_TABS.map(function (t) { return '<a class="o-toptab' + (t.hot ? ' is-active' : '') + '" href="' + t.href + '">' + t.label + '</a>'; }).join('') +
        '</nav>';
      return;
    }
    var actions = opts.actions || ['search', 'bag'];
    el.className = 'o-pagehead';
    el.innerHTML =
      '<a class="o-iconbtn o-pagehead__back" href="' + esc(opts.back || 'index.html') + '" aria-label="返回"' + (opts.back ? '' : ' data-history-back') + '>' + icon('back') + '</a>' +
      '<h1 class="o-pagehead__title">' + esc(opts.title || '') + '</h1>' +
      '<div class="o-pagehead__actions">' +
        (actions.indexOf('search') >= 0 ? '<a class="o-iconbtn" href="search.html" aria-label="搜尋">' + icon('search') + '</a>' : '') +
        (actions.indexOf('bag') >= 0 ? '<a class="o-iconbtn o-iconbtn--badge" href="bag.html" aria-label="購物袋">' + icon('bag') + '<span class="o-badge-count" data-bag-count hidden></span></a>' : '') +
      '</div>';
    var back = el.querySelector('[data-history-back]');
    if (back) back.addEventListener('click', function (e) {
      if (history.length > 1) { e.preventDefault(); history.back(); }
    });
    refreshBadges();
  }

  function renderTabBar(el, active) {
    if (!el) return;
    el.className = 'o-tabbar';
    el.setAttribute('aria-label', '主要導覽');
    el.innerHTML = TABS.map(function (t) {
      return '<a class="o-tabbar__item' + (t.id === active ? ' is-active' : '') + '" href="' + t.href + '"' + (t.id === active ? ' aria-current="page"' : '') + '>' +
        '<span class="o-tabbar__ico">' + icon(t.icon) + (t.id === 'bag' ? '<span class="o-badge-count" data-bag-count hidden></span>' : '') + '</span>' +
        '<span class="o-tabbar__label">' + t.label + '</span></a>';
    }).join('');
    document.body.classList.add('has-tabbar');
    refreshBadges();
  }

  function refreshBadges() {
    var n = bagCount();
    Array.prototype.forEach.call(document.querySelectorAll('[data-bag-count]'), function (b) {
      b.textContent = n > 99 ? '99+' : String(n);
      b.hidden = n === 0;
    });
  }

  function tile(p, opts) {
    opts = opts || {};
    var price = lowestPrice(p);
    var was = p.sizes.filter(function (s) { return s.price === price; })[0].compareAt;
    var labels = promoLabels(p);
    var rank = opts.rank ? '<span class="o-crown o-crown--' + Math.min(opts.rank, 4) + '">' + opts.rank + '</span>' : '';
    return '<a class="o-tile' + (opts.wide ? ' o-tile--wide' : '') + '" href="product.html?id=' + encodeURIComponent(p.id) + '">' +
      '<span class="o-tile__img">' + rank + '<img src="' + esc(p.image) + '" alt="" loading="lazy"></span>' +
      '<span class="o-tag">' + esc(labels.length ? labels.join('・') : '門市取貨免運') + '</span>' +
      '<span class="o-tile__name">' + esc(p.name) + ' ' + esc(p.sizes[0].label) + '</span>' +
      '<span class="o-tile__foot"><span class="o-tile__prices"><span class="o-price">' + fmt(price) + (p.sizes.length > 1 ? '<small>起</small>' : '') + '</span>' +
      (was ? '<span class="o-price-was">' + fmt(was) + '</span>' : '') + '</span>' +
      '<button type="button" class="o-tile__add" data-add="' + esc(p.id) + '" aria-label="加入購物袋">' + icon('cart') + '</button></span>' +
      '</a>';
  }
  function grid(list) {
    return '<div class="o-grid">' + list.map(function (p) { return tile(p, { wide: true }); }).join('') + '</div>';
  }

  var toastTimer = null;
  function toast(text) {
    var t = document.querySelector('.o-toast');
    if (!t) { t = document.createElement('div'); t.className = 'o-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = text;
    t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('is-on'); }, 1800);
  }

  // ——— auto-mount ——————————————————————————————————————————————————
  function mount() {
    var h = document.querySelector('[data-old-header]');
    if (h) renderHeader(h, {
      type: h.getAttribute('data-old-header'), title: h.getAttribute('data-title'), back: h.getAttribute('data-back'),
      actions: h.hasAttribute('data-actions') ? h.getAttribute('data-actions').split(/\s+/).filter(Boolean) : null,
    });
    var t = document.querySelector('[data-old-tabbar]');
    if (t && t.getAttribute('data-old-tabbar') !== 'none') renderTabBar(t, t.getAttribute('data-old-tabbar'));
    Array.prototype.forEach.call(document.querySelectorAll('[data-old-footer]'), function (f) {
      f.className = 'o-footer'; f.textContent = DISCLAIMER;
    });
    refreshBadges();
    document.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-add]') : null;
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      if (addToBag(b.getAttribute('data-add'))) toast('已加入購物袋');
    }, true);
  }
  function announce() {
    // Path is reported the way the new version reports its routes ("/stores", "/product", "/" for home).
    var file = location.pathname.split('/').pop().replace(/\.html$/, '');
    emit('screen', { path: '/' + (file === 'index' ? '' : file), query: location.search });
    emit('ready');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { mount(); announce(); }); else { mount(); announce(); }

  window.Old = {
    KEY: KEY, DISCLAIMER: DISCLAIMER, data: D,
    product: product, brand: brand, category: category, store: store, coupon: coupon, deliveryOption: deliveryOption,
    products: products, search: search, lowestPrice: lowestPrice, promoLabels: promoLabels, offer: offer,
    fmt: fmt, num: num, esc: esc, qs: qs, icon: icon, toast: toast,
    get state() { return state; }, save: save, reset: reset,
    addToBag: addToBag, setQty: setQty, removeLine: removeLine, clearBag: clearBag, bagCount: bagCount,
    priceLine: priceLine, totals: totals,
    applyCoupon: applyCoupon, removeCoupon: removeCoupon, claimCoupon: claimCoupon, isClaimed: isClaimed,
    setDelivery: setDelivery, setPickupStore: setPickupStore,
    signIn: signIn, signOut: signOut, isMember: isMember,
    pushRecent: pushRecent, rememberSearch: rememberSearch, clearSearchHistory: clearSearchHistory,
    toggleWish: toggleWish, isWished: isWished,
    placeOrder: placeOrder, order: order,
    renderHeader: renderHeader, renderTabBar: renderTabBar, refreshBadges: refreshBadges, tile: tile, grid: grid,
    get task() { return task; }, taskDone: taskDone, reach: reach,
  };
})();
