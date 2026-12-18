// Walks tasks 1, 2 and 4 through the OLD prototype the way a participant would (typing, tapping),
// and prints the events the testing kit would receive. Usage: node tools/qa/old-tasks.mjs
import puppeteer from 'puppeteer-core';
const BASE = process.env.APP_URL ?? 'http://localhost:4173/watsons-tw-redesign';
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await browser.newPage();
await page.setViewport({ width: 420, height: 900 });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const frame = () => page.frames().find((f) => f.url().includes('/old/'));
const events = () => page.evaluate(() => window.events.map((e) => (e.type === 'ux-task-done' ? 'task' + e.task : e.event) + (e.productId ? ':' + e.productId : '') + (e.storeId ? ':' + e.storeId : '') + (e.query ? ':' + e.query : '')));
const fresh = async (src) => { await page.goto(`${BASE}/_events-harness.html?src=${encodeURIComponent(src)}`, { waitUntil: 'networkidle2' }); await sleep(900); };
// Clicks inside the iframe through the DOM rather than with page.mouse: getBoundingClientRect() is
// frame-relative, so mouse coordinates would be offset by wherever the iframe sits in the harness.
// Prefers a real control (a/button) that contains the text, so a bare label inside a tile still
// activates the tile's link.
const clickText = async (text) => {
  const hit = await frame().evaluate((t) => {
    const want = t.replace(/\s+/g, '');
    const visible = (e) => e.getClientRects().length;
    const has = (e) => (e.innerText || e.getAttribute('aria-label') || '').replace(/\s+/g, '').includes(want);
    const controls = [...document.querySelectorAll('a[href],button,[role=button],[data-add]')].filter((e) => visible(e) && has(e));
    let el = controls.sort((a, b) => (a.innerText || '').length - (b.innerText || '').length)[0];
    if (!el) {
      const any = [...document.querySelectorAll('*')].filter((e) => visible(e) && has(e) && !e.children.length);
      const leaf = any.sort((a, b) => (a.innerText || '').length - (b.innerText || '').length)[0];
      el = leaf && (leaf.closest('a[href],button,[role=button],[data-add]') || leaf);
    }
    if (!el) return null;
    el.scrollIntoView({ block: 'center' });
    const label = (el.innerText || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').slice(0, 40);
    const tag = el.tagName + (el.getAttribute('href') ? ' → ' + el.getAttribute('href') : '');
    el.click();
    return { label, tag };
  }, text);
  if (!hit) throw new Error('no element with text ' + text);
  await sleep(1200);
  return hit.label + '  [' + hit.tag + ']';
};

console.log('— Task 1: search for 貝膚黛瑪 舒敏高效潔膚液 and open it');
await fresh('old/index.html?reset=1&task=1');
await clickText('搜尋').catch(async () => { await frame().goto(`${BASE}/old/search.html`, { waitUntil: 'networkidle2' }); });
await sleep(600);
const sel = await frame().evaluate(() => {
  const i = document.querySelector('input[type=search],input[name=q],#q,input');
  if (!i) return null;
  i.scrollIntoView({ block: 'center' });
  if (!i.id) i.id = 'qa-search-field';
  return '#' + i.id;
});
if (!sel) throw new Error('no search field at ' + frame().url());
await frame().focus(sel);
await frame().type(sel, '舒敏', { delay: 40 });
await page.keyboard.press('Enter');
await sleep(1500);
console.log('  at', frame().url().replace(BASE, ''));
console.log('  tapped:', await clickText('貝膚黛瑪 舒敏高效潔膚液'));
console.log('  at', frame().url().replace(BASE, ''), '| events:', (await events()).join(', '));

console.log('— Task 2: find the offer on 雅漾 控油清爽潔膚凝膠');
await fresh('old/index.html?reset=1&task=2');
await frame().goto(`${BASE}/old/search.html?q=${encodeURIComponent('雅漾')}`, { waitUntil: 'networkidle2' });
await sleep(800);
console.log('  tapped:', await clickText('雅漾 控油清爽潔膚凝膠'));
const promo = await frame().evaluate(() => document.body.innerText.replace(/\s+/g, ' ').match(/促銷活動.{0,120}/)?.[0] ?? '(no promo text)');
console.log('  promo shown:', promo);
console.log('  events:', (await events()).join(', '));

console.log('— Task 4: opening hours of 板橋車站店');
await fresh('old/index.html?reset=1&task=4');
await clickText('查詢門市').catch(async () => { await frame().goto(`${BASE}/old/stores.html`, { waitUntil: 'networkidle2' }); });
await sleep(800);
console.log('  at', frame().url().replace(BASE, ''));
console.log('  tapped:', await clickText('板橋車站店'));
const hours = await frame().evaluate(() => document.body.innerText.replace(/\s+/g, ' ').match(/板橋車站店.{0,90}/)?.[0] ?? '(not found)');
console.log('  shows:', hours);
console.log('  events:', (await events()).join(', '));
console.log('errors:', errors.length ? errors.join(' ; ') : 'none');
await browser.close();
