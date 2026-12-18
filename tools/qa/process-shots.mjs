// Captures the prototype screens used on the process page (site/index.html).
// Usage (from the project root):  node tools/qa/process-shots.mjs [name-filter]
// Writes PNG (786x1704, 2x) to tools/shots/proc-<name>.png. Fresh Chrome profile every run.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const BASE = process.env.APP_URL ?? 'http://localhost:4173/watsons-tw-redesign';
const filter = process.argv[2] ?? '';
const W = 393, H = 852;
// A small bag that is NOT the task-3 basket, so no screenshot shows an expected answer.
const bag = [
  { key: 'nivea-creme|150ml|-', productId: 'nivea-creme', sizeId: '150ml', shadeId: null, qty: 1 },
  { key: 'loreal-extraordinary-oil|100ml|-', productId: 'loreal-extraordinary-oil', sizeId: '100ml', shadeId: null, qty: 1 },
  { key: 'colgate-max-white|75ml|-', productId: 'colgate-max-white', sizeId: '75ml', shadeId: null, qty: 2 },
];
const OLD_SEED = { key: 'watsons.old.v1', value: JSON.stringify({ v: 1, bag }) };
const NEW_SEED = { key: 'watsons.tw.v2', value: JSON.stringify({ bag: bag.map(({ shadeId, ...b }) => b) }) };
const shots = [
  { name: 'old-home', url: '/old/index.html', wait: 1500 },
  { name: 'old-categories', url: '/old/categories.html', wait: 1500 },
  { name: 'old-product', url: '/old/product.html?id=bioderma-sensibio-h2o', wait: 1500 },
  { name: 'old-bag', url: '/old/bag.html', wait: 1500, seed: OLD_SEED },
  { name: 'old-stores', url: '/old/stores.html', wait: 1500 },
  { name: 'old-checkout', url: '/old/checkout.html', wait: 1500, seed: OLD_SEED },
  { name: 'old-member', url: '/old/member.html', wait: 1500 },
  { name: 'old-discover', url: '/old/discover.html', wait: 1500 },
  { name: 'old-search', url: '/old/search.html', wait: 1500 },
  { name: 'old-coupons', url: '/old/coupons.html', wait: 1500 },
  { name: 'new-today', url: '/new/', wait: 6000 },
  { name: 'new-needs', url: '/new/needs', wait: 6000 },
  { name: 'new-offers', url: '/new/offers', wait: 6000 },
  { name: 'new-bag', url: '/new/bag', wait: 6000, seed: NEW_SEED },
  { name: 'new-checkout', url: '/new/checkout', wait: 6000, seed: NEW_SEED },
  { name: 'new-pass', url: '/new/pass', wait: 6000 },
  { name: 'new-stores', url: '/new/stores', wait: 6000 },
  { name: 'new-search', url: '/new/search', wait: 6000 },
  { name: 'new-product', url: '/new/product/bioderma-sensibio-h2o', wait: 6000 },
  { name: 'new-today-bag', url: '/new/', wait: 6000, seed: NEW_SEED },
];
const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: 'new',
  args: ['--hide-scrollbars', '--force-device-scale-factor=2'],
});
for (const s of shots) {
  if (filter && !s.name.includes(filter)) continue;
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });
  await page.evaluateOnNewDocument(() => { window.__SKIP_SPLASH__ = true; });
  if (s.seed) await page.evaluateOnNewDocument((k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }, s.seed.key, s.seed.value);
  const res = await page.goto(BASE + s.url, { waitUntil: 'networkidle2', timeout: 120000 });
  const status = res ? res.status() : 0;
  if (s.url.startsWith('/old/') && status !== 200) { console.log(`SKIP ${s.name}: HTTP ${status}`); await ctx.close(); continue; }
  await new Promise((r) => setTimeout(r, s.wait));
  if (s.scroll) { await page.mouse.move(W / 2, H / 2); await page.mouse.wheel({ deltaY: s.scroll }); await new Promise((r) => setTimeout(r, 1200)); }
  const out = `tools/shots/proc-${s.name}.png`;
  await page.screenshot({ path: out });
  console.log('saved', out, status, errors.length ? '\n  ' + errors.slice(0, 4).join('\n  ') : '');
  await ctx.close();
}
await browser.close();
