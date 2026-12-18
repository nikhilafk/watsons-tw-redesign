// Click-through test for the OLD baseline's browsing screens (site/old, opened from file://).
// Embeds the prototype in an iframe — exactly as a testing harness would — records the
// postMessage hooks, and walks tasks 1 (搜尋商品), 2 (查看優惠價格) and 4 (查詢門市) by real clicks.
// Usage: node tools/old-browse-test.mjs [--shots]
import puppeteer from 'puppeteer-core';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve } from 'node:path';
import { writeFileSync, mkdirSync } from 'node:fs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const shots = process.argv.includes('--shots');
const outDir = resolve(root, 'tools/shots');
mkdirSync(outDir, { recursive: true });
const base = pathToFileURL(resolve(root, 'site/old')).href + '/';
const harnessFile = resolve(outDir, 'old-harness.html');
writeFileSync(harnessFile, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>harness</title>
<style>html,body{margin:0;height:100%}iframe{border:0;width:100%;height:100%;display:block}</style>
<iframe id="f"></iframe>
<script>
  window.msgs = [];
  window.addEventListener('message', function (e) { if (e.data && (e.data.type === 'ux-task-done' || e.data.type === 'ux-event')) window.msgs.push(e.data); });
  document.getElementById('f').src = decodeURIComponent(location.hash.slice(1));
</script>`);

const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--hide-scrollbars'] });
const results = [];
const problems = [];
const ok = (name, cond, got) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : ' -> ' + JSON.stringify(got))); };

async function open(path) {
  const page = await browser.newPage();
  await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
  // a navigation aborts the image loads still in flight — that is not a missing file
  page.on('requestfailed', (r) => { const why = r.failure()?.errorText ?? ''; if (why !== 'net::ERR_ABORTED') problems.push('requestfailed: ' + r.url() + ' ' + why); });
  await page.evaluateOnNewDocument(() => { window.__SKIP_SPLASH__ = true; });
  await page.goto(pathToFileURL(harnessFile).href + '#' + encodeURIComponent(base + path), { waitUntil: 'load' });
  await sleep(500);
  return page;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const frameOf = (page) => page.frames().find((f) => f !== page.mainFrame());
const where = (page) => { const u = frameOf(page).url(); return u.slice(u.lastIndexOf('/') + 1); };
const done = (page) => page.evaluate(() => window.msgs.filter((m) => m.type === 'ux-task-done'));
const events = (page) => page.evaluate(() => window.msgs.filter((m) => m.type === 'ux-event').map((m) => m.event));
async function tap(page, selector, opts = {}) {
  const f = frameOf(page);
  const el = await f.waitForSelector(selector, { timeout: 5000 });
  const nav = opts.nav ? f.waitForNavigation({ waitUntil: 'load', timeout: 8000 }) : null;
  await el.evaluate((e) => e.scrollIntoView({ block: 'center', inline: 'center' }));
  await sleep(80);
  await el.tap();
  if (nav) await nav;
  await sleep(opts.wait ?? 250);
}
async function tapText(page, text, opts = {}) {
  const f = frameOf(page);
  const handle = await f.evaluateHandle((text, scope) => {
    const els = [...document.querySelectorAll(scope || 'a,button')];
    return els.find((e) => (e.getAttribute('aria-label') || '').includes(text)) || els.find((e) => (e.innerText || '').replace(/\s+/g, '').includes(text.replace(/\s+/g, '')));
  }, text, opts.scope || null);
  const el = handle.asElement();
  if (!el) throw new Error('no element with text: ' + text);
  const nav = opts.nav ? f.waitForNavigation({ waitUntil: 'load', timeout: 8000 }) : null;
  await el.evaluate((e) => e.scrollIntoView({ block: 'center', inline: 'center' }));
  await sleep(80);
  await el.tap();
  if (nav) await nav;
  await sleep(opts.wait ?? 250);
}
const shot = async (page, name) => { if (shots) await page.screenshot({ path: resolve(outDir, 'old-br-t-' + name + '.png') }); };
const text = (page, sel) => frameOf(page).$eval(sel, (e) => e.innerText);

// ——— TASK 1 搜尋商品: home → search icon → type the name → results grid → product ———
{
  const pid = 'cerave-moisturizing-cream';
  const page = await open('index.html?reset=1&task=1&pid=' + pid);
  await tap(page, '.o-header a[aria-label="搜尋"]', { nav: true });
  ok('t1 search page opens from the home search icon', where(page).startsWith('search.html'), where(page));
  ok('t1 nothing posted before the product is open', (await done(page)).length === 0, await done(page));
  await shot(page, '1a-search-entry');
  const f = frameOf(page);
  const input = await f.waitForSelector('#s-input');
  await input.type('適樂膚 修護霜');
  const nav = f.waitForNavigation({ waitUntil: 'load' });
  await input.press('Enter');
  await nav; await sleep(300);
  ok('t1 results url carries the query', decodeURIComponent(where(page)) === 'search.html?q=適樂膚+修護霜' || decodeURIComponent(where(page)).startsWith('search.html?q=適樂膚'), where(page));
  const tiles = await frameOf(page).$$eval('.o-grid .o-tile', (els) => els.map((e) => e.getAttribute('href')));
  ok('t1 one matching product in a plain grid', tiles.length === 1 && tiles[0] === 'product.html?id=' + pid, tiles);
  await shot(page, '1b-results');
  await tap(page, '.o-grid .o-tile', { nav: true });
  ok('t1 product page opened', where(page) === 'product.html?id=' + pid, where(page));
  const d = await done(page);
  ok('t1 ux-task-done posted once with task 1', d.length === 1 && d[0].task === 1 && d[0].version === 'old' && d[0].kind === 'product' && d[0].pid === pid && typeof d[0].t === 'number', d);
  const ev = await events(page);
  ok('t1 generic events seen (search, product-view)', ev.includes('search') && ev.includes('product-view'), ev);
  const recent = await frameOf(page).evaluate(() => Old.state.recent[0] + '|' + Old.state.searchHistory[0]);
  ok('t1 recent + search history stored', recent === pid + '|適樂膚 修護霜', recent);
  await shot(page, '1c-product');
  await page.close();
}

// ——— TASK 1 (variant): 分類 page search field, wrong product first, then the right one ———
{
  const pid = 'hs-classic-2in1';
  const page = await open('categories.html?reset=1&task=1&pid=' + pid);
  const f = frameOf(page);
  const input = await f.waitForSelector('#cat-search input[name=q]');
  await input.type('洗髮');
  const nav = f.waitForNavigation({ waitUntil: 'load' });
  await input.press('Enter');
  await nav; await sleep(300);
  const hrefs = await frameOf(page).$$eval('.o-grid .o-tile', (els) => els.map((e) => e.getAttribute('href')));
  ok('t1b category search field leads to results', where(page).startsWith('search.html?q=') && hrefs.length >= 3 && hrefs.includes('product.html?id=' + pid), hrefs);
  await tap(page, '.o-grid .o-tile[href="product.html?id=loreal-hyaluron-shampoo"]', { nav: true });
  ok('t1b a different product does not finish the task', (await done(page)).length === 0, await done(page));
  await frameOf(page).evaluate(() => history.back());
  await frameOf(page).waitForSelector('.o-grid .o-tile'); await sleep(300);
  await tap(page, '.o-grid .o-tile[href="product.html?id=' + pid + '"]', { nav: true });
  const d = await done(page);
  ok('t1b the named product finishes task 1', d.length === 1 && d[0].task === 1 && d[0].pid === pid, d);
  await page.close();
}

// ——— TASK 2 查看優惠價格: home top tab 買1送1 → list → product with the terms as text ———
{
  const pid = 'hs-classic-2in1';
  const page = await open('index.html?reset=1&task=2&pid=' + pid);
  await tapText(page, '買1送1', { nav: true, scope: '.o-toptabs a' });
  ok('t2 promotion list opens', where(page) === 'list.html?promo=bogo', where(page));
  const head = await text(page, '.o-pagehead__title');
  const info = await text(page, '.br-listinfo');
  ok('t2 list is titled and explains the campaign', head === '買1送1' && info.includes('放入 2 件只需付 1 件') && info.includes('活動期間'), [head, info]);
  await shot(page, '2a-list');
  const n = await frameOf(page).$$eval('.o-grid .o-tile', (e) => e.length);
  ok('t2 six 買1送1 products listed', n === 6, n);
  // sort dropdown
  await frameOf(page).select('#sort', 'price-desc'); await sleep(200);
  const prices = await frameOf(page).$$eval('.o-grid .o-tile .o-price', (els) => els.map((e) => parseInt(e.textContent.replace(/[^0-9]/g, ''), 10)));
  ok('t2 sort by price high→low', prices.join() === [...prices].sort((a, b) => b - a).join() && where(page).includes('sort=price-desc'), [prices, where(page)]);
  await tap(page, '.o-grid .o-tile[href="product.html?id=' + pid + '"]', { nav: true });
  ok('t2 product page opened', where(page) === 'product.html?id=' + pid, where(page));
  const promo = await text(page, 'section[aria-label="促銷活動"]');
  const price = await text(page, '#p-price');
  ok('t2 price and promotion terms are written on the page', price === '$199' && promo.includes('買1送1') && promo.includes('放入 2 件只需付 1 件') && promo.includes('活動期間'), [price, promo]);
  ok('t2 no computed deal price shown (baseline: terms only)', !/平均每件|2 件 \$/.test(await text(page, '#pdp')), null);
  const d = await done(page);
  ok('t2 ux-task-done posted with task 2', d.length === 1 && d[0].task === 2 && d[0].pid === pid && d[0].kind === 'product', d);
  await shot(page, '2b-product');
  // quantity + add to bag: 買1送1 charges ceil(qty/2)
  await tap(page, '#q-plus'); await tap(page, '#q-plus');
  await tap(page, '#add');
  const bag = await frameOf(page).evaluate(() => ({ n: Old.bagCount(), sub: Old.totals().subtotal, badge: document.querySelector('.o-pagehead [data-bag-count]').textContent, toast: document.querySelector('.o-toast').textContent }));
  ok('t2 add 3 to bag → count 3, subtotal 398, badge + toast', bag.n === 3 && bag.sub === 398 && bag.badge === '3' && bag.toast === '已加入購物袋', bag);
  await shot(page, '2c-added');
  await tap(page, '#buy', { nav: true });
  ok('t2 立即購買 adds again and opens the bag', where(page) === 'bag.html' && (await frameOf(page).evaluate(() => Old.bagCount())) === 6, where(page));
  await page.close();
}

// ——— TASK 2 (variant): size + shade selection, wishlist ———
{
  const page = await open('product.html?reset=1&id=bioderma-sensibio-h2o');
  ok('t2b default size price + compare-at', (await text(page, '#p-price')) === '$599' && (await text(page, '#p-was')) === '$680', await text(page, '#p-price'));
  await tap(page, '#sizes [data-size="500ml"]');
  ok('t2b second size updates name and price', (await text(page, '#p-price')) === '$899' && (await text(page, '#p-was')) === '' && (await text(page, '#p-name')).endsWith('500ml'), await text(page, '#p-name'));
  await tap(page, '#add');
  const line = await frameOf(page).evaluate(() => Old.state.bag[0]);
  ok('t2b the chosen size goes into the bag', line && line.sizeId === '500ml' && line.qty === 1, line);
  await tap(page, '#p-wish');
  ok('t2b wishlist toggles', await frameOf(page).evaluate(() => Old.isWished('bioderma-sensibio-h2o') && document.querySelector('#p-wish').getAttribute('aria-pressed') === 'true'), null);
  const d = await done(page);
  ok('t2b without ?task a product view reports task 1 (default)', d.length === 1 && d[0].task === 1, d);
  await page.close();
  const p2 = await open('product.html?reset=1&id=maybelline-fitme-matte');
  await tap(p2, '#shades [data-shade="128"]');
  await tap(p2, '#add');
  const l2 = await frameOf(p2).evaluate(() => Old.state.bag[0]);
  ok('t2b the chosen shade goes into the bag', l2 && l2.shadeId === '128' && l2.key === 'maybelline-fitme-matte|30ml|128', l2);
  ok('t2b gallery has two pictures', (await frameOf(p2).$$eval('.br-gallery__slide img', (e) => e.length)) === 2, null);
  await p2.close();
  const p3 = await open('product.html?id=nope');
  ok('t2b unknown product id shows an empty state, no hook', (await text(p3, '.o-empty')).includes('找不到這項商品') && (await done(p3)).length === 0, null);
  await p3.close();
}

// ——— TASK 4 查詢門市: home → 探索全新APP → 查詢門市 → store → hours ———
{
  const page = await open('index.html?reset=1&task=4');
  await tapText(page, '查詢門市', { nav: true, scope: '#sc2 a' });
  ok('t4 store finder opens', where(page) === 'stores.html', where(page));
  const rows = await frameOf(page).$$eval('.br-store', (els) => els.map((e) => e.innerText.replace(/\s+/g, ' ')));
  ok('t4 six stores with district, hours, services', rows.length === 6 && rows[0].includes('信義旗艦店') && rows[0].includes('台北市信義區') && rows[0].includes('10:00 – 22:00') && rows[0].includes('美容諮詢'), rows[0]);
  ok('t4 the list alone does not finish the task', (await done(page)).length === 0, await done(page));
  await shot(page, '4a-list');
  await frameOf(page).select('#city', '新北市'); await sleep(200);
  ok('t4 city filter', (await frameOf(page).$$eval('.br-store', (e) => e.length)) === 1 && (await text(page, '#count')) === '共 1 間門市', await text(page, '#count'));
  await frameOf(page).select('#city', ''); await sleep(150);
  const kw = await frameOf(page).$('#kw'); await kw.type('大安'); await sleep(200);
  ok('t4 keyword filter', (await frameOf(page).$$eval('.br-store', (e) => e.map((x) => x.getAttribute('href')))).join() === 'stores.html?id=daan', null);
  await tap(page, '.br-store', { nav: true });
  ok('t4 store detail opens', where(page) === 'stores.html?id=daan', where(page));
  const detail = await text(page, '#stores');
  ok('t4 detail shows the hours', detail.includes('營業時間') && detail.includes('09:00 – 23:00') && detail.includes('大安忠孝店') && detail.includes('藥師諮詢'), detail);
  const d = await done(page);
  ok('t4 ux-task-done posted with task 4', d.length === 1 && d[0].task === 4 && d[0].kind === 'store' && d[0].storeId === 'daan', d);
  ok('t4 generic store-view event', (await events(page)).includes('store-view'), await events(page));
  await shot(page, '4b-detail');
  await tap(page, '#set-pickup');
  ok('t4 設為取貨門市 stores the pickup store', await frameOf(page).evaluate(() => Old.state.pickupStoreId === 'daan' && document.querySelector('#set-pickup').disabled), null);
  await page.close();
}

// ——— TASK 4 (variants): from 發現 and from the home pill ———
{
  const page = await open('discover.html?reset=1&task=4');
  await tapText(page, '查詢門市', { nav: true, scope: '#cuts a' });
  ok('t4b 發現 shortcut 查詢門市 → stores', where(page) === 'stores.html', where(page));
  await tapText(page, '台中勤美店', { nav: true, scope: '.br-store' });
  const d = await done(page);
  ok('t4b task 4 done from the 發現 route', d.length === 1 && d[0].task === 4 && d[0].storeId === 'taichung', d);
  await page.close();
}

// ——— 分類 page behaviour ———
{
  const page = await open('categories.html?reset=1');
  const f = () => frameOf(page);
  ok('cat sidebar lists 屈臣氏獨家 + 6 departments', (await f().$$eval('.br-side__label', (e) => e.map((x) => x.textContent))).join('|') === '屈臣氏獨家|臉部保養|彩妝|身體沐浴|洗髮護髮|口腔保健|男士專區', null);
  ok('cat landing pane: banner, 4 brands, button, 6 cards', await f().evaluate(() => document.querySelectorAll('#pane .br-brandtile').length === 4 && document.querySelectorAll('#pane .br-catcard').length === 6 && document.querySelector('#pane .br-gobtn').innerText.replace(/\s+/g, '') === '前往屈臣氏獨家頁面'), null);
  const before = await f().$$eval('#pane .br-brandtile', (e) => e.map((x) => x.getAttribute('href')).join());
  await tap(page, '#refresh');
  const after = await f().$$eval('#pane .br-brandtile', (e) => e.map((x) => x.getAttribute('href')).join());
  ok('cat 重新整理 shows other brands', before !== after && after.split(',').length === 4, [before, after]);
  await tap(page, '[data-side="hair"]');
  ok('cat sidebar switches the pane', await f().evaluate(() => document.querySelector('[data-side="hair"]').classList.contains('is-active') && document.querySelector('#pane .br-gobtn').getAttribute('href') === 'list.html?cat=hair' && document.querySelectorAll('#pane .br-catcard').length === 1 && document.querySelectorAll('#pane .br-subcat').length === 2 && location.hash === '#hair'), await f().evaluate(() => location.href));
  await shot(page, 'cat-hair');
  await tapText(page, '洗髮精', { nav: true, scope: '#pane .br-subcat' });
  ok('cat sub-category thumbnail → filtered list', decodeURIComponent(where(page)) === 'list.html?cat=hair&sub=洗髮精' && (await f().$$eval('.o-grid .o-tile', (e) => e.length)) === 3, where(page));
  ok('list sub-category chip is marked', (await text(page, '.br-subchips .is-active')) === '洗髮精' && (await text(page, '.o-pagehead__title')) === '洗髮護髮', null);
  await f().evaluate(() => history.back());
  await f().waitForSelector('#pane .br-gobtn'); await sleep(300);
  ok('cat back restores the selected department', await f().evaluate(() => document.querySelector('[data-side="hair"]').classList.contains('is-active')), null);
  await tap(page, '#tab-brand');
  ok('cat 品牌 tab lists all 17 brands A–Z', await f().evaluate(() => !document.querySelector('#view-brand').hidden && document.querySelector('#view-cat').hidden && document.querySelectorAll('.br-brandrow').length === 17 && location.search === '?tab=brand'), await f().evaluate(() => location.href));
  await shot(page, 'cat-brand');
  await tapText(page, 'Maybelline', { nav: true, scope: '.br-brandrow' });
  ok('cat brand row → brand list', where(page) === 'list.html?brand=maybelline' && (await f().$$eval('.o-grid .o-tile', (e) => e.length)) === 6 && (await text(page, '.br-listinfo')).includes('紐約'), where(page));
  await page.close();
}

// ——— 分類: the pane's scroll position survives a visit to a list ———
{
  const page = await open('categories.html?reset=1');
  const f = () => frameOf(page);
  // bring the 彩妝 card into view the way a participant would (scrolling), then wait for the pane to settle
  await f().evaluate(() => { [...document.querySelectorAll('#pane .br-subcat')].find((e) => e.textContent.includes('粉底')).scrollIntoView({ block: 'center' }); });
  await sleep(400);
  const top = await f().evaluate(() => document.querySelector('#pane').scrollTop);
  await tapText(page, '粉底', { nav: true, scope: '#pane .br-subcat' });
  ok('cat2 second card thumbnail → makeup list', decodeURIComponent(where(page)) === 'list.html?cat=makeup&sub=粉底', where(page));
  await f().evaluate(() => history.back());
  await f().waitForSelector('#pane .br-gobtn'); await sleep(400);
  const back = await f().evaluate(() => document.querySelector('#pane').scrollTop);
  ok('cat2 back returns to the same scroll position', top > 300 && Math.abs(back - top) < 3, [top, back]);
  await page.close();
}

// ——— empty and hostile inputs ———
{
  const page = await open('list.html?cat=nope');
  ok('edge unknown category → empty state', (await text(page, '.o-empty')).includes('目前沒有符合條件的商品') && (await text(page, '.o-pagehead__title')) === '商品列表', await text(page, '#list'));
  await page.close();
  const p2 = await open('search.html?q=' + encodeURIComponent('<img src=x onerror=window.__xss=1>'));
  await sleep(300);
  ok('edge search text is escaped, no-results state shown', await frameOf(p2).evaluate(() => !window.__xss && !document.querySelector('#s-main img') && document.querySelector('.o-empty').textContent.includes('<img src=x')), null);
  ok('edge no-results offers trending searches', (await frameOf(p2).$$eval('#s-main .o-chip', (e) => e.length)) === 8, null);
  await p2.close();
  const p3 = await open('list.html?brand=' + encodeURIComponent('"><script>window.__xss=1</script>'));
  ok('edge hostile brand id is inert', await frameOf(p3).evaluate(() => !window.__xss && !!document.querySelector('.o-empty')), null);
  await p3.close();
  const p4 = await open('stores.html?id=nope');
  ok('edge unknown store → empty state, no hook', (await text(p4, '.o-empty')).includes('找不到這間門市') && (await done(p4)).length === 0, null);
  await p4.close();
  const p5 = await open('list.html');
  ok('edge list.html without params lists all 34 products', (await frameOf(p5).$$eval('.o-grid .o-tile', (e) => e.length)) === 34 && (await text(p5, '.o-pagehead__title')) === '全部商品', null);
  await tap(p5, '.o-grid .o-tile__add');
  ok('edge tile cart button adds without leaving the list', where(p5) === 'list.html' && (await frameOf(p5).evaluate(() => Old.bagCount())) === 1, where(p5));
  await p5.close();
}

// ——— 發現 sheets ———
{
  const page = await open('discover.html');
  const f = () => frameOf(page);
  await tapText(page, '熱門活動', { scope: '#cuts button' });
  ok('dis 熱門活動 sheet lists the 7 campaigns', await f().evaluate(() => document.querySelector('#sheet').classList.contains('is-on') && document.querySelectorAll('#sheet-body li').length === 7), null);
  await shot(page, 'dis-campaigns');
  await tap(page, '#sheet-close');
  await tap(page, '#live-card');
  ok('dis WATSLive opens the programme list', await f().evaluate(() => document.querySelector('#sheet').classList.contains('is-on') && document.querySelectorAll('#sheet-body li').length === 3), null);
  await tap(page, '#sheet-close');
  await tap(page, '.br-story');
  ok('dis story opens with its products', await f().evaluate(() => document.querySelector('#sheet').classList.contains('is-on') && document.querySelectorAll('#sheet-body .o-tile').length === 4 && document.querySelector('#sheet-title').textContent.includes('保濕')), null);
  await shot(page, 'dis-story');
  await page.keyboard.press('Escape'); await sleep(150);
  ok('dis Escape closes the sheet', await f().evaluate(() => !document.querySelector('#sheet').classList.contains('is-on')), null);
  await tapText(page, '虛擬試妝髮', { scope: '#cuts button' });
  ok('dis services outside the recreation say so', (await text(page, '.o-toast')) === '此服務未包含在本重現版本', await text(page, '.o-toast'));
  ok('dis disclaimer in the footer', (await text(page, '.o-footer')).includes('非官方學術專題') && (await text(page, '.o-footer')).includes('Unofficial academic recreation'), null);
  await page.close();
}

console.log(results.join('\n'));
const fails = results.filter((r) => r.startsWith('FAIL')).length;
console.log(`\n${results.length - fails}/${results.length} passed`);
console.log(problems.length ? 'PROBLEMS\n' + [...new Set(problems)].join('\n') : 'no console errors, page errors or failed requests');
await browser.close();
process.exit(fails || problems.length ? 1 : 0);
