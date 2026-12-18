// End-to-end check of TASK 3 (加入購物車並結帳) on the OLD baseline, from disk (file://).
// Real pointer clicks and real key presses through puppeteer; the prototype runs inside an
// <iframe> of a throw-away harness page so the task-done postMessage is observed the way the
// testing kit will observe it.
//
//   node tools/old-buy-e2e.mjs            run all scenarios, screenshots to tools/shots/old-e2e-*.png
//
// Scenarios
//   A  ?task=3 in an iframe: home → add 3 products → 購物袋 (qty +/−, remove) → 結帳 (empty submit
//      shows 7 errors; type recipient, card, invoice carrier; wrong / right / delivery-bound coupon
//      codes) → 確認付款 → 訂單完成; expects exactly one { type:'ux-task-done', version:'old', task:3 }
//   B  ?task=1 in an iframe: pickup + 取貨付款 + 統一編號 order; expects NO task-done message
//   C  top level: member-only code CHONGI80 → 前往登入 → demo sign-in → back at checkout with the
//      typed fields kept → code accepted → 會員載具 invoice → order
//   D  top level: coupon wallet 領取, member centre sign-in/out, empty checkout, unknown order id
//   E  top level: pages restored from the back/forward cache re-read the stored state; without
//      ?task the confirmation still reports task 3
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const oldUrl = pathToFileURL(resolve(root, 'site/old')).href + '/';
const shots = resolve(root, 'tools/shots');
mkdirSync(shots, { recursive: true });
const harnessFile = resolve(shots, 'old-e2e-harness.html');
writeFileSync(harnessFile, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>harness</title>
<style>html,body{margin:0;height:100%}iframe{position:fixed;inset:0;width:100%;height:100%;border:0}</style>
<iframe id="app"></iframe>
<script>
  window.__msgs = [];
  window.addEventListener('message', function (e) { window.__msgs.push(e.data); });
  document.getElementById('app').src = decodeURIComponent(location.hash.slice(1));
</script>`);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
let scenario = '';
function check(name, cond, got) {
  results.push({ ok: !!cond, line: `${cond ? 'PASS' : 'FAIL'} [${scenario}] ${name}${cond ? '' : ' -> ' + JSON.stringify(got)}` });
  console.log(results[results.length - 1].line);
}

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--hide-scrollbars', '--allow-file-access-from-files'],
});
const errors = [];
async function newPage() {
  const ctx = await browser.createBrowserContext();   // fresh storage per scenario
  const page = await ctx.newPage();
  await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  page.on('pageerror', (e) => errors.push(`[${scenario}] pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`[${scenario}] console: ${m.text().slice(0, 300)}`); });
  page.on('requestfailed', (r) => errors.push(`[${scenario}] requestfailed: ${r.url()}`));
  return page;
}
/** A driver bound to either the page or the prototype's iframe. */
function driver(page, getFrame) {
  const f = () => getFrame();
  const d = {
    page,
    url: () => f().url().replace(oldUrl, ''),
    async waitUrl(part, ms = 8000) {
      const t0 = Date.now();
      while (Date.now() - t0 < ms) { if (d.url().includes(part)) { await sleep(350); return true; } await sleep(60); }
      return false;
    },
    eval: (fn, ...a) => f().evaluate(fn, ...a),
    text: (sel) => f().evaluate((s) => { const el = document.querySelector(s); return el ? el.innerText.trim() : null; }, sel),
    visible: (sel) => f().evaluate((s) => { const el = document.querySelector(s); return !!el && !!el.getClientRects().length; }, sel),
    value: (sel) => f().evaluate((s) => document.querySelector(s).value, sel),
    async click(sel) {
      await f().waitForSelector(sel, { timeout: 5000 });
      await f().$eval(sel, (el) => el.scrollIntoView({ block: 'center', inline: 'center' }));
      await sleep(120);
      await f().click(sel);
      await sleep(250);
    },
    async type(sel, text) {
      await f().waitForSelector(sel, { timeout: 5000 });
      await f().$eval(sel, (el) => el.scrollIntoView({ block: 'center' }));
      await sleep(80);
      await f().click(sel);
      await f().$eval(sel, (el) => { el.select && el.select(); });
      await page.keyboard.press('Backspace');
      await page.keyboard.type(text, { delay: 8 });
      await sleep(120);
    },
    state: () => f().evaluate(() => JSON.parse(localStorage.getItem('watsons.old.v1') || 'null')),
    shot: (name) => page.screenshot({ path: resolve(shots, `old-e2e-${name}.png`) }),
  };
  return d;
}
async function openInHarness(path) {
  const page = await newPage();
  await page.goto(pathToFileURL(harnessFile).href + '#' + encodeURIComponent(oldUrl + path), { waitUntil: 'load' });
  await sleep(400);
  const d = driver(page, () => page.frames().find((fr) => fr !== page.mainFrame()));
  d.messages = () => page.evaluate(() => window.__msgs.filter((m) => m && m.type === 'ux-task-done'));
  return d;
}
async function openTop(path, seed) {
  const page = await newPage();
  await page.evaluateOnNewDocument(() => { window.__msgs = []; window.addEventListener('message', (e) => window.__msgs.push(e.data)); });
  if (seed) {
    await page.evaluateOnNewDocument((json) => {
      try { if (!sessionStorage.getItem('__seeded')) { localStorage.setItem('watsons.old.v1', json); sessionStorage.setItem('__seeded', '1'); } } catch (e) { /* ignore */ }
    }, JSON.stringify(seed));
  }
  await page.goto(oldUrl + path, { waitUntil: 'load' });
  await sleep(400);
  return driver(page, () => page.mainFrame());
}
const baseState = (over) => Object.assign({
  v: 1, bag: [], recent: [], wishlist: [], searchHistory: [], member: null, couponCode: null, claimedCoupons: [], delivery: 'home',
  pickupStoreId: 'xinyi', checkout: { recipient: '', phone: '', address: '', payment: 'card' }, orders: [],
}, over);
const line = (productId, sizeId, qty, shadeId = null) => ({ key: [productId, sizeId, shadeId || '-'].join('|'), productId, sizeId, shadeId, qty });
const errorKeys = () => [...document.querySelectorAll('#co-form .o-field__error')].filter((e) => !e.hidden && e.textContent && e.id !== 'e-coupon').map((e) => e.id.replace('e-', ''));

// ═══ A — the timed task, embedded, ?task=3 ═════════════════════════════════════════════
scenario = 'A';
{
  const d = await openInHarness('index.html?reset=1&task=3');
  await sleep(1800);                                             // splash fades out by itself
  check('home loaded, splash gone', await d.eval(() => !document.getElementById('splash') && !!window.Old), d.url());
  await d.click('[data-add="hs-classic-2in1"]');
  await d.click('[data-add="hs-classic-2in1"]');
  await d.click('[data-add="cerave-moisturizing-cream"]');
  await d.click('[data-add="bioderma-sensibio-h2o"]');
  check('4 units in the bag badge', (await d.text('.o-tabbar [data-bag-count]')) === '4', await d.text('.o-tabbar [data-bag-count]'));
  check('still on the home page (add does not navigate)', d.url().startsWith('index.html'), d.url());
  await d.shot('a1-home-added');

  await d.click('.o-tabbar__item[href="bag.html"]');
  check('bag page opened', await d.waitUrl('bag.html'), d.url());
  check('3 lines', await d.eval(() => document.querySelectorAll('#bag-lines [data-key]').length) === 3);
  check('bag subtotal 199 + 999 + 599 = $1,797', (await d.text('#bag-total')) === '$1,797', await d.text('#bag-total'));
  await d.click('[data-key^="cerave-moisturizing-cream"] [data-step="1"]');
  check('第2件5折: 2 x 999 -> $1,499 on the line', (await d.text('[data-key^="cerave-moisturizing-cream"] .b-line__sum b')) === '$1,499');
  check('subtotal $2,297', (await d.text('#bag-total')) === '$2,297', await d.text('#bag-total'));
  await d.click('[data-key^="cerave-moisturizing-cream"] [data-step="-1"]');
  check('minus brings it back to $1,797', (await d.text('#bag-total')) === '$1,797', await d.text('#bag-total'));
  check('minus is disabled at 1', await d.eval(() => document.querySelector('[data-key^="cerave-moisturizing-cream"] [data-step="-1"]').disabled));
  await d.click('[data-key^="cerave-moisturizing-cream"] [data-step="1"]');
  await d.click('[data-key^="bioderma-sensibio-h2o"] [data-remove]');
  check('line removed', await d.eval(() => document.querySelectorAll('#bag-lines [data-key]').length) === 2);
  check('subtotal 199 + 1499 = $1,698', (await d.text('#bag-total')) === '$1,698', await d.text('#bag-total'));
  check('bag shows no coupon discount', !(await d.text('#bag-summary')).includes('優惠代碼'), await d.text('#bag-summary'));
  await d.shot('a2-bag');

  await d.click('#bag-bar a[href="checkout.html"]');
  check('checkout opened', await d.waitUrl('checkout.html'), d.url());
  check('default delivery is 宅配到府', await d.eval(() => document.querySelector('input[name="delivery"]:checked').value) === 'home');
  check('total before anything $1,698 (home free over $990)', (await d.text('#co-total')) === '$1,698', await d.text('#co-total'));

  await d.click('#btn-pay');
  await sleep(300);
  const errs = await d.eval(errorKeys);
  check('empty submit shows 7 field errors', JSON.stringify(errs) === JSON.stringify(['name', 'phone', 'address', 'card', 'exp', 'cvc', 'carrier']), errs);
  check('empty submit does not place an order', d.url().startsWith('checkout.html') && (await d.state()).orders.length === 0);
  await d.shot('a3-checkout-errors');

  await d.type('#f-name', '王小明');
  await d.type('#f-phone', '0912-345-678');
  check('phone keeps digits only', (await d.value('#f-phone')) === '0912345678', await d.value('#f-phone'));
  await d.type('#f-address', '台北市信義區松高路 11 號 5 樓');
  await d.type('#f-card', '4242424242424242');
  check('card number grouped', (await d.value('#f-card')) === '4242 4242 4242 4242', await d.value('#f-card'));
  await d.type('#f-exp', '1230');
  check('expiry masked', (await d.value('#f-exp')) === '12/30', await d.value('#f-exp'));
  await d.type('#f-cvc', '123');
  await d.type('#f-carrier', 'ab12c3d');
  check('carrier masked', (await d.value('#f-carrier')) === '/AB12C3D', await d.value('#f-carrier'));
  check('errors cleared while typing', (await d.eval(errorKeys)).length === 0, await d.eval(errorKeys));

  // coupon: nothing is applied until a valid code is typed and 套用 pressed
  await d.click('#btn-coupon');
  check('empty code -> 請輸入優惠代碼', (await d.text('#e-coupon')) === '請輸入優惠代碼', await d.text('#e-coupon'));
  await d.type('#f-coupon', 'NOPE');
  await d.click('#btn-coupon');
  check('unknown code rejected', (await d.text('#e-coupon')) === '優惠代碼無效，請重新輸入', await d.text('#e-coupon'));
  check('total unchanged after a rejected code', (await d.text('#co-total')) === '$1,698');
  await d.type('#f-coupon', 'jcdd');
  await d.page.keyboard.press('Enter');
  await sleep(300);
  check('Enter in the code field applies it and does not submit', d.url().startsWith('checkout.html') && (await d.state()).orders.length === 0);
  check('JCDD typed in lower case -> -$100', (await d.text('#co-total')) === '$1,598', await d.text('#co-total'));
  check('applied box names the code', (await d.text('#coupon-applied')).includes('JCDD'), await d.text('#coupon-applied'));
  await d.click('[data-remove-coupon]');
  check('移除 restores the total', (await d.text('#co-total')) === '$1,698');
  await d.type('#f-coupon', 'FLASH120');
  await d.click('#btn-coupon');
  check('FLASH120 refused on 宅配', (await d.text('#e-coupon')) === '此券限閃電送 1 小時訂單', await d.text('#e-coupon'));
  await d.click('input[name="delivery"][value="express"]');
  check('express is free over $1,500', (await d.text('#co-delivery [data-side="express"]')).includes('免運費'));
  check('address label becomes 外送地址', (await d.text('#lbl-address')) === '外送地址');
  await d.click('#btn-coupon');
  check('FLASH120 accepted on 閃電送 -> $1,578', (await d.text('#co-total')) === '$1,578', await d.text('#co-total'));
  await d.click('input[name="delivery"][value="pickup"]');
  check('pickup hides the address and shows the store', !(await d.visible('#f-address')) && (await d.visible('#f-store')));
  check('code no longer valid is shown as unusable, no discount', (await d.text('#coupon-applied')).includes('無法使用') && (await d.text('#co-total')) === '$1,698', [await d.text('#coupon-applied'), await d.text('#co-total')]);
  await d.shot('a4-coupon-unusable');
  await d.click('[data-remove-coupon]');
  await d.click('input[name="delivery"][value="home"]');
  check('address typed earlier is still there', (await d.value('#f-address')) === '台北市信義區松高路 11 號 5 樓');
  await d.type('#f-coupon', ' w12 ');
  await d.click('#btn-coupon');
  check('W12 -> -$50 -> $1,648', (await d.text('#co-total')) === '$1,648', await d.text('#co-total'));
  check('summary lists the code line', (await d.text('#co-summary')).replace(/\s+/g, ' ').includes('優惠代碼 W12 -$50'), await d.text('#co-summary'));
  await d.shot('a5-checkout-filled');
  await d.eval(() => window.scrollTo(0, document.body.scrollHeight));
  await sleep(200);
  await d.shot('a6-checkout-summary');

  check('pay button says 確認付款', (await d.text('#btn-pay')) === '確認付款');
  const t0 = Date.now();
  await d.click('#btn-pay');
  check('button shows 付款處理中… and is disabled', await d.eval(() => { const b = document.getElementById('btn-pay'); return !b || (b.disabled && b.textContent === '付款處理中…'); }));
  check('order page reached', await d.waitUrl('order.html?id=W'), d.url());
  const took = Date.now() - t0;
  const st = await d.state();
  const o = st.orders[0];
  check('one order stored', st.orders.length === 1 && !!o, st.orders.length);
  check('order totals 1698 - 50 + 0 = 1648', o && o.subtotal === 1698 && o.discount === 50 && o.shipping === 0 && o.total === 1648 && o.couponCode === 'W12', o);
  check('order keeps delivery, recipient, payment, invoice', o && o.delivery === 'home' && o.recipient === '王小明' && o.phone === '0912345678' && o.address === '台北市信義區松高路 11 號 5 樓' && o.payment === 'card' && o.invoice && o.invoice.carrier === '/AB12C3D', o);
  check('bag emptied and coupon cleared', st.bag.length === 0 && st.couponCode === null);
  const dump = await d.eval(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage));
  check('card number / expiry / CVC never stored', !dump.includes('4242') && !dump.includes('12/30') && !/cvc|cardnumber/i.test(dump), dump.slice(0, 300));
  const body = (await d.text('#order')).replace(/\s+/g, ' ');
  check('confirmation shows id, total, code, recipient', body.includes(o.id) && body.includes('$1,648') && body.includes('優惠代碼 W12') && body.includes('王小明') && body.includes('0912-345-678') && body.includes('手機條碼載具 /AB12C3D') && body.includes('信用卡'), body.slice(0, 400));
  check('disclaimer on the confirmation', body.includes('非官方學術專題'));
  await sleep(200);
  const msgs = await d.messages();
  check('exactly one ux-task-done for task 3', msgs.length === 1 && msgs[0].version === 'old' && msgs[0].task === 3 && msgs[0].kind === 'order' && msgs[0].orderId === o.id && typeof msgs[0].t === 'number', msgs);
  check('no testing UI in the prototype', !/task|timer|計時器|碼錶|任務|受測/i.test(body), body.slice(0, 200));
  console.log(`     (確認付款 → confirmation took ${took} ms, of which 900 ms is the simulated authorisation)`);
  await d.shot('a7-order');

  await d.click('.b-actions a[href="member.html"]');
  check('查看訂單 opens the member centre', await d.waitUrl('member.html'));
  check('order listed under 我的訂單', (await d.text('#m-orders-list')).includes(o.id), await d.text('#m-orders-list'));
  await d.shot('a8-member-orders');
  await d.click('#m-orders-list a');
  check('order opens again from the list', await d.waitUrl('order.html?id=' + o.id));
  await d.page.close();
}

// ═══ B — a different task is active: the order page must stay silent ═══════════════════════
scenario = 'B';
{
  const d = await openInHarness('index.html?reset=1&task=1&pid=nivea-creme');
  await sleep(1800);
  await d.click('[data-add="hs-classic-2in1"]');
  await d.click('.o-tabbar__item[href="bag.html"]');
  await d.waitUrl('bag.html');
  await d.click('#bag-bar a[href="checkout.html"]');
  check('checkout opened', await d.waitUrl('checkout.html'));
  await d.click('input[name="delivery"][value="pickup"]');
  await d.eval(() => { const s = document.getElementById('f-store'); s.value = 'banqiao'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  check('store hint for a store without express stock', (await d.text('#store-hint')).includes('08:00 – 22:00') && (await d.text('#store-hint')).includes('1 個工作天'), await d.text('#store-hint'));
  await d.click('input[name="payment"][value="cod"]');
  check('貨到付款 is called 取貨付款 for pickup', (await d.text('#co-payment label:last-child [data-title]')) === '取貨付款');
  check('card fields hidden for 取貨付款', !(await d.visible('#f-card')));
  check('button says 送出訂單', (await d.text('#btn-pay')) === '送出訂單');
  await d.click('input[name="invoice"][value="member"]');
  await d.type('#f-name', '陳小美');
  await d.type('#f-phone', '0987654321');
  await d.click('#btn-pay');
  check('會員載具 needs a sign-in', JSON.stringify(await d.eval(errorKeys)) === '["member"]', await d.eval(errorKeys));
  await d.click('input[name="invoice"][value="company"]');
  await d.type('#f-taxid', '1234567');
  await d.click('#btn-pay');
  check('7-digit 統一編號 rejected', JSON.stringify(await d.eval(errorKeys)) === '["taxId"]', await d.eval(errorKeys));
  await d.type('#f-taxid', '12345678');
  await d.type('#f-taxtitle', '測試股份有限公司');
  check('total: 1 unit 買1送1 $199, pickup free', (await d.text('#co-total')) === '$199', await d.text('#co-total'));
  await d.shot('b1-pickup-cod');
  await d.click('#btn-pay');
  check('order page reached', await d.waitUrl('order.html?id=W'), d.url());
  const o = (await d.state()).orders[0];
  check('pickup order stored', o && o.delivery === 'pickup' && o.storeId === 'banqiao' && o.address === '' && o.payment === 'cod' && o.total === 199 && o.invoice.taxId === '12345678', o);
  const body = (await d.text('#order')).replace(/\s+/g, ' ');
  check('confirmation shows store, hours, 取貨付款, 統一編號', body.includes('板橋車站店') && body.includes('08:00 – 22:00') && body.includes('取貨付款') && body.includes('統一編號 12345678'), body.slice(0, 400));
  await sleep(300);
  check('no task-done message while task 1 is active', (await d.messages()).length === 0, await d.messages());
  await d.shot('b2-order-pickup');
  await d.page.close();
}

// ═══ C — member-only code: sign in from checkout and come back ══════════════════════════════
scenario = 'C';
{
  const d = await openTop('checkout.html', baseState({ bag: [line('lrp-effaclar-gel', '200ml', 1), line('maybelline-fitme-matte', '30ml', 1, '105')] }));
  check('total 690 + 399 = $1,089 (home free)', (await d.text('#co-total')) === '$1,089', await d.text('#co-total'));
  await d.type('#f-name', '林怡君');
  await d.type('#f-address', '新北市板橋區縣民大道二段 7 號');
  await d.type('#f-coupon', 'CHONGI80');
  await d.click('#btn-coupon');
  check('member-only code refused with a login link', (await d.text('#e-coupon')).startsWith('此券限寵i會員使用，請先登入') && (await d.visible('#e-coupon a')), await d.text('#e-coupon'));
  await d.shot('c1-member-code');
  await d.click('#e-coupon a');
  check('login view opened', (await d.waitUrl('member.html?login=1')) && (await d.visible('#m-login.is-on')));
  await d.click('#l-submit');
  check('empty sign-in shows both errors', (await d.text('#le-name')) === '請輸入姓名或暱稱' && (await d.text('#le-phone')) === '請輸入 09 開頭的 10 碼手機號碼');
  await d.type('#l-name', '林怡君');
  await d.type('#l-phone', '0922333444');
  await d.shot('c2-login');
  await d.click('#l-submit');
  check('back at checkout after sign-in', await d.waitUrl('checkout.html'), d.url());
  check('typed name and address kept', (await d.value('#f-name')) === '林怡君' && (await d.value('#f-address')) === '新北市板橋區縣民大道二段 7 號', [await d.value('#f-name'), await d.value('#f-address')]);
  check('phone filled from the member', (await d.value('#f-phone')) === '0922333444', await d.value('#f-phone'));
  await d.type('#f-coupon', 'chongi80');
  await d.click('#btn-coupon');
  check('CHONGI80 accepted for a member -> $1,009', (await d.text('#co-total')) === '$1,009', await d.text('#co-total'));
  await d.click('input[name="invoice"][value="member"]');
  await d.click('input[name="payment"][value="linepay"]');
  check('LINE Pay note is honest', (await d.text('#pay-note')).includes('不會真的跳轉'));
  await d.click('#btn-pay');
  check('order page reached', await d.waitUrl('order.html?id=W'), d.url());
  const o = (await d.state()).orders[0];
  check('member order stored', o && o.total === 1009 && o.couponCode === 'CHONGI80' && o.payment === 'linepay' && o.invoice.kind === 'member', o);
  check('shade kept on the order line', o && o.lines.some((l) => l.shadeName && l.shadeId === '105'), o && o.lines);
  await d.shot('c3-order-member');
  await d.page.close();
}

// ═══ D — coupon wallet, member centre, empty states ═══════════════════════════════════════
scenario = 'D';
{
  let d = await openTop('coupons.html');
  check('four coupons with their codes', JSON.stringify(await d.eval(() => [...document.querySelectorAll('#c-list .c-code b')].map((b) => b.textContent))) === '["FLASH120","JCDD","W12","CHONGI80"]');
  await d.click('[data-claim="W12"]');
  check('領取 marks the coupon as claimed', (await d.text('[data-claim="W12"]')) === '已領取' && (await d.state()).claimedCoupons.includes('W12'));
  check('claiming does not apply anything', (await d.state()).couponCode === null);
  check('disclaimer present', (await d.text('.o-footer')).includes('非官方學術專題'));
  await d.page.close();

  d = await openTop('checkout.html');
  check('empty bag cannot be checked out', (await d.visible('#co-empty')) && !(await d.visible('#co-form')) && !(await d.visible('#co-bar')));
  await d.page.close();

  d = await openTop('order.html?id=W0000000000');
  check('unknown order id shows 找不到這筆訂單', (await d.visible('#od-missing')) && !(await d.visible('#od-body')));
  await d.page.close();

  d = await openTop('bag.html');
  check('empty bag state', (await d.visible('#bag-empty')) && !(await d.visible('#bag-bar')) && (await d.text('.o-footer')).includes('Unofficial academic recreation'));
  await d.page.close();

  d = await openTop('member.html');
  check('signed out: 成為寵i會員 + 登入/註冊, no order card', (await d.text('#m-title')) === '成為寵i會員' && (await d.text('#m-btn')) === '登入/註冊' && !(await d.visible('#m-orders')));
  await d.click('#m-btn');
  check('登入/註冊 opens the sign-in view', await d.visible('#m-login.is-on'));
  await d.page.keyboard.press('Escape');
  await sleep(200);
  check('Escape closes it', !(await d.visible('#m-login.is-on')));
  await d.click('[data-act="faq"]');
  check('常見問題 sheet states the delivery fees', (await d.text('#m-sheet-body')).includes('滿 $990 免運') && (await d.text('#m-sheet-body')).includes('滿 $1,500 免運'), await d.text('#m-sheet-body'));
  await d.click('#m-sheet-close');
  await d.click('#m-name');
  await d.type('#l-name', '王小明');
  await d.type('#l-phone', '0912345678');
  await d.click('#l-submit');
  check('signed in on the member page', (await d.text('#m-title')) === 'Hi, 王小明' && (await d.text('#m-btn')) === '登出' && (await d.state()).member.phone === '0912345678');
  check('我的訂單 appears for a member', (await d.visible('#m-orders')) && (await d.text('#m-orders-list')).includes('目前沒有訂單'));
  await d.click('#m-btn');
  check('登出 signs out', (await d.state()).member === null && (await d.text('#m-title')) === '成為寵i會員');
  const links = await d.eval(() => [...new Set([...document.querySelectorAll('.o-app a[href]')].map((a) => a.getAttribute('href')))]);
  console.log('     member links:', links.join(' '));
  await d.page.close();
}

// ═══ E — stale pages (back/forward cache) and the default hook mapping ══════════════════════
scenario = 'E';
{
  // bag.html is "restored" after another page changed the stored state: it must re-read it, and a
  // later save from this page must not wipe what the other page wrote.
  let d = await openTop('bag.html', baseState({ bag: [line('nivea-creme', '150ml', 1)] }));
  await d.eval(() => {
    const s = JSON.parse(localStorage.getItem('watsons.old.v1'));
    s.bag.push({ key: 'colgate-max-white|75ml|-', productId: 'colgate-max-white', sizeId: '75ml', shadeId: null, qty: 2 });
    s.claimedCoupons = ['JCDD'];
    s.member = { name: '外部登入', phone: '0911222333', since: '2026-12-10' };
    localStorage.setItem('watsons.old.v1', JSON.stringify(s));
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  });
  await sleep(300);
  check('restored bag page shows the line added elsewhere', await d.eval(() => document.querySelectorAll('#bag-lines [data-key]').length) === 2);
  check('subtotal 199 + 2 x 129 = $457', (await d.text('#bag-total')) === '$457', await d.text('#bag-total'));
  await d.click('[data-key^="nivea-creme"] [data-step="1"]');
  const st = await d.state();
  check('saving from the restored page keeps the other page\'s data', st.bag.length === 2 && st.claimedCoupons[0] === 'JCDD' && st.member && st.member.name === '外部登入' && st.bag[0].qty === 2, st);
  await d.page.close();

  // checkout.html restored after a sign-in made elsewhere: the member-only parts follow.
  d = await openTop('checkout.html', baseState({ bag: [line('cerave-daily-lotion', '473ml', 1)] }));
  await d.type('#f-name', '保留姓名');
  await d.type('#f-card', '5555444433332222');
  await d.type('#f-coupon', 'CHONGI80');
  await d.click('#btn-coupon');
  check('guest: CHONGI80 refused', (await d.text('#e-coupon')).includes('請先登入'));
  await d.eval(() => {
    const s = JSON.parse(localStorage.getItem('watsons.old.v1'));
    s.member = { name: '外部登入', phone: '0911222333', since: '2026-12-10' };
    localStorage.setItem('watsons.old.v1', JSON.stringify(s));
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  });
  await sleep(300);
  check('typed fields survive the restore (including the unsaved card number)', (await d.value('#f-name')) === '保留姓名' && (await d.value('#f-card')) === '5555 4444 3333 2222');
  await d.click('#btn-coupon');
  check('after the restore the member code is accepted: 899 - 80 + 80 shipping = $899', (await d.text('#co-total')) === '$899', await d.text('#co-total'));
  await d.click('input[name="invoice"][value="member"]');
  check('會員載具 text shows the member', (await d.text('#memberinv-text')).includes('0911-***-333'), await d.text('#memberinv-text'));
  await d.click('input[name="delivery"][value="pickup"]');
  await d.click('input[name="payment"][value="cod"]');
  await d.type('#f-phone', '0911222333');
  await d.click('#btn-pay');
  check('order page reached (no ?task in the URL)', await d.waitUrl('order.html?id=W'), d.url());
  await sleep(300);
  const own = await d.eval(() => (window.__msgs || []).filter((m) => m && m.type === 'ux-task-done'));
  check('without ?task the confirmation reports task 3 by default', own.length === 1 && own[0].task === 3 && own[0].kind === 'order', own);
  const o = (await d.state()).orders[0];
  check('pickup member order: 899 - 80 = $819', o && o.total === 819 && o.shipping === 0 && o.couponCode === 'CHONGI80', o);
  await d.page.close();
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
console.log(errors.length ? 'CONSOLE ERRORS\n' + errors.join('\n') : 'no console errors, no failed requests');
if (failed.length || errors.length) process.exit(1);
