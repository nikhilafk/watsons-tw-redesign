// Reference-only scrolled captures (not used on the page): node tools/qa/process-shots-scroll.mjs
import puppeteer from 'puppeteer-core';
const BASE = process.env.APP_URL ?? 'http://localhost:4173/watsons-tw-redesign';
const W = 393, H = 852;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const bag = [
  { key: 'nivea-creme|150ml|-', productId: 'nivea-creme', sizeId: '150ml', qty: 1 },
  { key: 'loreal-extraordinary-oil|100ml|-', productId: 'loreal-extraordinary-oil', sizeId: '100ml', qty: 1 },
  { key: 'colgate-max-white|75ml|-', productId: 'colgate-max-white', sizeId: '75ml', qty: 2 },
];
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--hide-scrollbars', '--force-device-scale-factor=1'] });
async function run(name, url, seed, scrolls) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.evaluateOnNewDocument(() => { window.__SKIP_SPLASH__ = true; });
  if (seed) await page.evaluateOnNewDocument((k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }, seed[0], seed[1]);
  await page.goto(BASE + url, { waitUntil: 'networkidle2', timeout: 120000 });
  await sleep(url.startsWith('/new') ? 6000 : 1200);
  let i = 0;
  for (const dy of scrolls) {
    await page.mouse.move(W / 2, H / 2); await page.mouse.wheel({ deltaY: dy }); await sleep(1200);
    await page.screenshot({ path: `tools/shots/proc-ref-${name}-${++i}.png` });
  }
  await ctx.close();
}
await run('new-checkout', '/new/checkout', ['watsons.tw.v2', JSON.stringify({ bag })], [700, 700, 700]);
await run('old-product', '/old/product.html?id=bioderma-sensibio-h2o', null, [700, 700]);
await run('new-today', '/new/', null, [750, 750]);
await browser.close();
console.log('done');
