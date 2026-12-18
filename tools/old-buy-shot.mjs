// Seeded screenshot / click-and-type driver for the OLD baseline pages (file://, no server).
// tools/shot.mjs can click but cannot seed the old state or type; this one can.
//
// Usage: node tools/old-buy-shot.mjs <page.html[?query]> <out.png> [options]
//   --bag "id*qty,id:size*qty,id:size:shade*qty"   seed bag lines (default size/shade when omitted)
//   --member                 seed a signed-in demo member
//   --state '<json>'         merged over the seeded state (couponCode, delivery, claimedCoupons …)
//   --do "<step>"            repeatable, run in order after load:
//        click:<css>   clickText:<text>   type:<css>=<text>   clear:<css>   press:<Key>
//        wait:<ms>     scroll:<px>        eval:<js expression, result is printed>
//   --w 393 --h 852 --wait 600 --full --dpr 2
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const pageArg = args[0] ?? 'bag.html';
const out = args[1] ?? 'tools/shots/old-buy.png';
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const has = (k) => args.includes('--' + k);
const steps = args.reduce((a, v, i) => (v === '--do' ? [...a, args[i + 1]] : a), []);
const W = +opt('w', 393), H = +opt('h', 852), wait = +opt('wait', 600), dpr = +opt('dpr', 2);

// product data, to resolve default sizes/shades for --bag
const sandbox = { window: {} };
vm.runInNewContext(readFileSync(resolve(root, 'site/old/data.js'), 'utf8'), sandbox);
const products = sandbox.window.OLD_DATA.products;
function seedState() {
  const bag = (opt('bag', '') || '').split(',').filter(Boolean).map((spec) => {
    const [ref, qty = '1'] = spec.split('*');
    const [id, size, shade] = ref.split(':');
    const p = products.find((x) => x.id === id);
    if (!p) throw new Error('unknown product ' + id);
    const sizeId = size || p.sizes[0].id, shadeId = shade || (p.shades[0] ? p.shades[0].id : null);
    return { key: [id, sizeId, shadeId || '-'].join('|'), productId: id, sizeId, shadeId, qty: +qty };
  });
  const state = {
    v: 1, bag, recent: [], wishlist: [], searchHistory: [], member: null, couponCode: null, claimedCoupons: [],
    delivery: 'home', pickupStoreId: 'xinyi', checkout: { recipient: '', phone: '', address: '', payment: 'card' }, orders: [],
  };
  if (has('member')) state.member = { name: '王小明', phone: '0912345678', since: '2026-12-10' };
  return Object.assign(state, JSON.parse(opt('state', '{}')));
}
const seeded = has('bag') || has('member') || has('state') ? JSON.stringify(seedState()) : null;

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--hide-scrollbars', '--allow-file-access-from-files'],
});
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: dpr, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
await page.evaluateOnNewDocument((json) => {
  window.__SKIP_SPLASH__ = true;
  try {
    if (json && !sessionStorage.getItem('__seeded')) { localStorage.setItem('watsons.old.v1', json); sessionStorage.setItem('__seeded', '1'); }
  } catch (e) { /* ignore */ }
}, seeded);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto(pathToFileURL(resolve(root, 'site/old')).href + '/' + pageArg, { waitUntil: 'load' });
await sleep(wait);
for (const step of steps) {
  const i = step.indexOf(':');
  const kind = step.slice(0, i), rest = step.slice(i + 1);
  try {
    if (kind === 'click') await page.click(rest);
    else if (kind === 'clickText') {
      const ok = await page.evaluate((label) => {
        const els = [...document.querySelectorAll('a,button,label,[role="button"],[role="tab"]')].filter((e) => e.offsetParent !== null || e.getClientRects().length);
        const el = els.find((e) => (e.getAttribute('aria-label') ?? '') === label) ?? els.find((e) => (e.innerText ?? '').trim() === label) ?? els.find((e) => (e.innerText ?? '').includes(label));
        if (el) { el.scrollIntoView({ block: 'center' }); el.click(); return true; }
        return false;
      }, rest);
      if (!ok) errors.push('clickText target not found: ' + rest);
    } else if (kind === 'type') { const j = rest.indexOf('='); await page.type(rest.slice(0, j), rest.slice(j + 1), { delay: 5 }); }
    else if (kind === 'clear') await page.$eval(rest, (el) => { el.value = ''; el.dispatchEvent(new Event('input', { bubbles: true })); });
    else if (kind === 'press') await page.keyboard.press(rest);
    else if (kind === 'wait') await sleep(+rest);
    else if (kind === 'scroll') await page.evaluate((y) => window.scrollTo(0, y), +rest);
    else if (kind === 'eval') console.log('eval:', JSON.stringify(await page.evaluate(rest)));
    else errors.push('unknown step ' + step);
  } catch (e) { errors.push(`step "${step}" failed: ${e.message.split('\n')[0]}`); }
  await sleep(250);
}
await page.screenshot({ path: out, fullPage: has('full') });
console.log('url', page.url().replace(/^.*\/old\//, ''));
if (errors.length) console.log(errors.slice(0, 12).join('\n'));
console.log('saved', out);
await browser.close();
