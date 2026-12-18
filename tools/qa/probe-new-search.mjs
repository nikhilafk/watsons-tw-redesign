// Probe: what does the NEW prototype's search look like inside an iframe? (development helper)
import puppeteer from 'puppeteer-core';
const BASE = process.env.APP_URL ?? 'http://localhost:4173/watsons-tw-redesign';
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await browser.newPage();
await page.setViewport({ width: 420, height: 900 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto(`${BASE}/_events-harness.html?src=${encodeURIComponent('new/?splash=0')}`, { waitUntil: 'networkidle2' });
await sleep(4500);
const f = () => page.frames().find((x) => x.url().includes('/new/'));
const dump = async (label) => {
  const info = await f().evaluate(() => {
    const els = [...document.querySelectorAll('[role=button],[role=link],a,button,input,[tabindex]')]
      .filter((e) => e.getClientRects().length)
      .slice(0, 40)
      .map((e) => `${e.tagName.toLowerCase()}${e.getAttribute('role') ? '[' + e.getAttribute('role') + ']' : ''}:${(e.getAttribute('aria-label') || e.innerText || e.placeholder || '').replace(/\s+/g, ' ').slice(0, 30)}`);
    return { url: location.pathname, els };
  });
  console.log('—', label, info.url);
  console.log('  ', info.els.join(' | '));
};
await dump('home');
const clicked = await f().evaluate(() => {
  const els = [...document.querySelectorAll('[role=button],a,button,[tabindex]')].filter((e) => e.getClientRects().length);
  const hit = els.find((e) => ((e.getAttribute('aria-label') || '') + (e.innerText || '')).includes('搜尋'));
  if (hit) { hit.click(); return (hit.getAttribute('aria-label') || hit.innerText || '').slice(0, 40); }
  return null;
});
console.log('clicked 搜尋:', clicked);
await sleep(2500);
await dump('after search tap');
const typed = await f().evaluate(() => {
  const i = document.querySelector('input');
  if (!i) return false;
  i.focus();
  return true;
});
console.log('focused input:', typed);
if (typed) {
  await page.keyboard.type('舒敏', { delay: 60 });
  await sleep(2200);
  await dump('after typing');
}
console.log('events:', (await page.evaluate(() => window.events.map((e) => e.event + (e.path ? ':' + e.path : '') + (e.productId ? ':' + e.productId : '') + (e.query ? ':' + e.query : '')))).join(', '));
await browser.close();
