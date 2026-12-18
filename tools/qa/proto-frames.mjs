// Does prototype.html actually load both prototypes into its frames?
import puppeteer from 'puppeteer-core';
const BASE = process.env.APP_URL ?? 'http://localhost:4173/watsons-tw-redesign';
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 860 });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });
await page.goto(`${BASE}/prototype.html`, { waitUntil: 'networkidle2' });
for (const s of [3, 8, 16]) {
  await new Promise((r) => setTimeout(r, s * 1000 - (s === 3 ? 0 : s === 8 ? 3000 : 8000)));
  const frames = page.frames().filter((f) => f !== page.mainFrame()).map((f) => f.url());
  const iframes = await page.$$eval('iframe', (els) => els.map((e) => ({ src: e.getAttribute('src'), loading: e.getAttribute('loading'), w: e.clientWidth, h: e.clientHeight })));
  console.log(`t+${s}s  iframes:`, JSON.stringify(iframes), ' frames:', frames.join(' , ') || '(none)');
}
console.log('errors:', errors.length ? errors.slice(0, 5).join(' ; ') : 'none');
await browser.close();
