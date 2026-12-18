// proc-new-sheet: a product sheet raised over a concern routine page (real tap, RN-web needs pointer events).
import puppeteer from 'puppeteer-core';
const BASE = process.env.APP_URL ?? 'http://localhost:4173/watsons-tw-redesign';
const W = 393, H = 852;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--hide-scrollbars', '--force-device-scale-factor=2'] });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.evaluateOnNewDocument(() => { window.__SKIP_SPLASH__ = true; });
await page.goto(BASE + '/new/need/sensitive', { waitUntil: 'networkidle2', timeout: 120000 });
await sleep(6000);
await page.mouse.move(W / 2, H / 2);
await page.mouse.wheel({ deltaY: 420 });
await sleep(1500);
const box = await page.evaluate(() => {
  const el = [...document.querySelectorAll('[aria-label]')].find((e) => /^BIODERMA|貝膚黛瑪 舒敏高效潔膚液，/.test(e.getAttribute('aria-label')) || /貝膚黛瑪 舒敏高效潔膚液，599 元/.test(e.getAttribute('aria-label')));
  if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, label: el.getAttribute('aria-label') };
});
console.log('target', JSON.stringify(box));
if (box) { await page.touchscreen.tap(box.x, box.y); }
await sleep(2800);
await page.screenshot({ path: 'tools/shots/proc-new-sheet.png' });
console.log('saved proc-new-sheet');
await browser.close();
