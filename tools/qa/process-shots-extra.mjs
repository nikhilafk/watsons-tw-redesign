// Extra captures for the process page that need interaction:
//   proc-new-need       a concern routine page (/new/need/sensitive)
//   proc-new-sheet      a product sheet raised over that page (click a product card)
//   proc-old-stores     the old store finder filtered to 台北 so the task-4 answer (板橋車站店 hours) is NOT on screen
//   proc-old-product-2  old product page scrolled, proc-old-checkout-2 old checkout scrolled to the code field
// Usage: node tools/qa/process-shots-extra.mjs
import puppeteer from 'puppeteer-core';
const BASE = process.env.APP_URL ?? 'http://localhost:4173/watsons-tw-redesign';
const W = 393, H = 852;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: 'new',
  args: ['--hide-scrollbars', '--force-device-scale-factor=2'],
});
async function open(url, seed) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  page.on('pageerror', (e) => console.log('  pageerror: ' + e.message));
  await page.evaluateOnNewDocument(() => { window.__SKIP_SPLASH__ = true; });
  if (seed) await page.evaluateOnNewDocument((k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }, seed.key, seed.value);
  await page.goto(BASE + url, { waitUntil: 'networkidle2', timeout: 120000 });
  return { ctx, page };
}
const only = process.argv[2] ?? '';
const want = (n) => !only || n.includes(only);

if (want('need') || want('sheet')) {
  const { ctx, page } = await open('/new/need/sensitive');
  await sleep(6000);
  await page.screenshot({ path: 'tools/shots/proc-new-need.png' });
  console.log('saved proc-new-need');
  await page.mouse.move(W / 2, H / 2);
  await page.mouse.wheel({ deltaY: 520 });
  await sleep(1500);
  await page.screenshot({ path: 'tools/shots/proc-new-need-2.png' });
  const labels = await page.evaluate(() => [...document.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')).filter((t) => /元$/.test(t)).slice(0, 12));
  console.log('  product cards:', labels.join(' | '));
  const ok = await page.evaluate(() => {
    const el = [...document.querySelectorAll('[aria-label]')].find((e) => /元$/.test(e.getAttribute('aria-label')) && !/雅漾|適樂膚 長效潤澤修護霜/.test(e.getAttribute('aria-label')));
    if (el) { el.click(); return el.getAttribute('aria-label'); } return null;
  });
  console.log('  clicked:', ok);
  await sleep(2500);
  await page.screenshot({ path: 'tools/shots/proc-new-sheet.png' });
  console.log('saved proc-new-sheet');
  await ctx.close();
}
if (want('stores')) {
  const { ctx, page } = await open('/old/stores.html');
  await sleep(1200);
  const info = await page.evaluate(() => [...document.querySelectorAll('input,select')].map((e) => e.tagName + ':' + (e.id || e.name || e.className) + ':' + (e.placeholder || '') + (e.tagName === 'SELECT' ? ' [' + [...e.options].map((o) => o.value + '=' + o.text).join(',') + ']' : '')));
  console.log('  controls:', info.join(' | '));
  const input = await page.$('input[type="search"], input[type="text"], input:not([type])');
  if (input) { await input.click(); await input.type('台北', { delay: 60 }); }
  await sleep(900);
  await page.evaluate(() => { if (document.activeElement) document.activeElement.blur(); });
  await sleep(400);
  const text = await page.evaluate(() => document.body.innerText);
  console.log('  banqiao visible after filter:', /板橋/.test(text), '| 08:00 present:', /08:00/.test(text));
  await page.screenshot({ path: 'tools/shots/proc-old-stores.png' });
  console.log('saved proc-old-stores (filtered)');
  await ctx.close();
}
if (want('scrolls')) {
  let o = await open('/old/product.html?id=bioderma-sensibio-h2o');
  await sleep(1200); await o.page.mouse.move(W / 2, H / 2); await o.page.mouse.wheel({ deltaY: 700 }); await sleep(900);
  await o.page.screenshot({ path: 'tools/shots/proc-old-product-2.png' }); await o.ctx.close();
  const bag = [{ key: 'nivea-creme|150ml|-', productId: 'nivea-creme', sizeId: '150ml', shadeId: null, qty: 1 }];
  o = await open('/old/checkout.html', { key: 'watsons.old.v1', value: JSON.stringify({ v: 1, bag }) });
  await sleep(1200); await o.page.mouse.move(W / 2, H / 2); await o.page.mouse.wheel({ deltaY: 1500 }); await sleep(900);
  await o.page.screenshot({ path: 'tools/shots/proc-old-checkout-2.png' }); await o.ctx.close();
  console.log('saved scroll shots');
}
await browser.close();
