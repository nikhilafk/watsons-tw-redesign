// Checks that the NEW prototype reports usability-test events to an embedding page on the same site.
import puppeteer from 'puppeteer-core';
const BASE = process.env.APP_URL ?? 'http://localhost:4173/watsons-tw-redesign';
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await browser.newPage();
await page.setViewport({ width: 420, height: 880 });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(`${BASE}/_events-harness.html?src=${encodeURIComponent('new/?splash=0')}`, { waitUntil: 'networkidle2' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await sleep(4000);
const frame = page.frames().find((f) => f.url().includes('/new/'));
if (!frame) { console.log('NO FRAME'); process.exit(1); }
console.log('frame url', frame.url());
// Deep link into the product page: should emit screen + product-view
await frame.evaluate(() => { history.pushState({}, '', location.pathname.replace(/\/new\/.*$/, '/new/') ); });
await frame.goto(`${BASE}/new/product/bioderma-sensibio-h2o?splash=0`, { waitUntil: 'networkidle2' }).catch((e) => console.log('goto err', e.message));
await sleep(5000);
const f2 = page.frames().find((f) => f.url().includes('/new/'));
console.log('frame url now', f2?.url());
const text = await f2.evaluate(() => document.body.innerText.slice(0, 200).replace(/\n+/g, ' | '));
console.log('frame text:', text);
const ev = await page.evaluate(() => window.events);
console.log('events:', ev.map((e) => e.event + (e.path ? ':' + e.path : '') + (e.productId ? ':' + e.productId : '')).join(', '));
console.log('errors:', errors.length ? errors.join(' ; ') : 'none');
await browser.close();
