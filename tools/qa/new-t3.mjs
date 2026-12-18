// Walks the purchase task (T3) through the NEW prototype in an iframe and prints the events received.
import puppeteer from 'puppeteer-core';
const BASE = process.env.APP_URL ?? 'http://localhost:4173/watsons-tw-redesign';
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await browser.newPage();
await page.setViewport({ width: 420, height: 900 });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const frame = () => page.frames().find((f) => f.url().includes('/new/'));
const shot = async (n) => { const el = await page.$('#f'); await el.screenshot({ path: `tools/shots/qa-new-t3-${n}.png` }); };
// Click the smallest element whose accessible label or text matches.
const tap = async (label) => {
  const ok = await frame().evaluate((label) => {
    const norm = (s) => (s || '').replace(/\s+/g, '');
    const els = [...document.querySelectorAll('[role=button],button,a,[tabindex],[aria-label]')].filter((e) => e.offsetParent !== null || e.getClientRects().length);
    const key = norm(label);
    const score = (e) => {
      const a = norm(e.getAttribute('aria-label')), t = norm(e.innerText);
      if (a.startsWith(key)) return 0;
      if (t.startsWith(key)) return 1;
      if (a.includes(key)) return 2;
      if (t.includes(key)) return 3;
      return 9;
    };
    const hits = els.filter((e) => score(e) < 9);
    hits.sort((a, b) => score(a) - score(b) || (a.innerText || '').length - (b.innerText || '').length);
    if (!hits.length) return null;
    hits[0].scrollIntoView({ block: 'center' });
    const r = hits[0].getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, t: (hits[0].getAttribute('aria-label') || hits[0].innerText).slice(0, 40) };
  }, label);
  if (!ok) throw new Error(`no element for "${label}"`);
  await sleep(250);
  await page.mouse.click(ok.x, ok.y);
  await sleep(700);
  return ok.t;
};
const type = async (ariaOrPlaceholder, text) => {
  const ok = await frame().evaluate((k) => {
    const els = [...document.querySelectorAll('input,textarea')];
    const e = els.find((x) => (x.getAttribute('aria-label') || '').includes(k) || (x.placeholder || '').includes(k));
    if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, ariaOrPlaceholder);
  if (!ok) throw new Error(`no input for "${ariaOrPlaceholder}"`);
  await page.mouse.click(ok.x, ok.y); await sleep(150); await page.keyboard.type(text, { delay: 12 }); await sleep(150);
};
try {
  await page.goto(`${BASE}/_events-harness.html?src=${encodeURIComponent('new/?splash=0')}`, { waitUntil: 'networkidle2' });
  await sleep(4500);
  await frame().evaluate(() => localStorage.removeItem('watsons.tw.v2'));
  await frame().goto(`${BASE}/new/product/cerave-moisturizing-cream?splash=0`, { waitUntil: 'networkidle2' });
  await sleep(4500);
  console.log('tap:', await tap('增加數量'));
  console.log('tap:', await tap('放入購物袋'));
  await shot('1-added');
  console.log('tap:', await tap('購物袋'));
  await sleep(1200);
  await shot('2-bag');
  console.log('bag text:', await frame().evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 320)));
  console.log('bag labels:', await frame().evaluate(() => [...document.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')).filter(Boolean).slice(0, 30).join(' | ')));
  console.log('tap:', await tap('門市取貨'));
  console.log('tap:', await tap('結帳'));
  await sleep(2000);
  await shot('3-checkout');
  console.log('checkout labels:', await frame().evaluate(() => [...document.querySelectorAll('input,[aria-label]')].map((e) => e.getAttribute('aria-label') || e.placeholder).filter(Boolean).slice(0, 45).join(' | ')));
} catch (e) { console.log('ERR', e.message); }
const ev = await page.evaluate(() => window.events);
console.log('events:', ev.map((e) => e.event + (e.path ? ':' + e.path : '') + (e.productId ? ':' + e.productId : '')).join(', '));
console.log('errors:', errors.length ? errors.join(' ; ') : 'none');
await browser.close();
