// Usage: node tools/shot.mjs <route> <out.png> [--w 390 --h 844 --full --wait 2500 --scroll 0 --click "text"]
import puppeteer from 'puppeteer-core';
const args = process.argv.slice(2);
let route = args[0] ?? '/';
if (/^[A-Za-z]:/.test(route)) route = '/'; // Git-Bash path mangling of a bare '/'
if (!route.startsWith('/')) route = '/' + route;
const out = args[1] ?? 'shot.png';
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const has = (k) => args.includes('--' + k);
const W = +opt('w', 390), H = +opt('h', 844), wait = +opt('wait', 2600), scroll = +opt('scroll', 0);
const base = process.env.APP_URL ?? 'http://localhost:8081';
const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: 'new',
  args: ['--hide-scrollbars', '--force-device-scale-factor=2'],
});
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
// Skip the brand splash in screenshots unless asked
if (!has('splash')) await page.evaluateOnNewDocument(() => { window.__SKIP_SPLASH__ = true; });
const seed = opt('seed', null);
if (seed) await page.evaluateOnNewDocument((s) => { localStorage.setItem('watsons.tw.v2', s); }, seed);
await page.goto(base + route, { waitUntil: 'networkidle2', timeout: 120000 });
await new Promise((r) => setTimeout(r, wait));
const clicks = args.reduce((a, v, i) => (v === '--click' ? [...a, args[i + 1]] : a), []);
for (const label of clicks) {
  const ok = await page.evaluate((label) => {
    const els = [...document.querySelectorAll('[role="button"],[role="tab"],[role="radio"],a,button,[tabindex]')];
    const el = els.find((e) => (e.getAttribute('aria-label') ?? '').includes(label)) ?? els.find((e) => (e.innerText ?? '').trim().includes(label));
    if (el) { el.click(); return true; } return false;
  }, label);
  if (!ok) errors.push('click target not found: ' + label);
  await new Promise((r) => setTimeout(r, 1200));
}
if (scroll) {
  // Real wheel events over the middle of the viewport scroll whichever scroller is under the pointer.
  await page.mouse.move(W / 2, H / 2);
  let left = scroll;
  while (left > 0) {
    const step = Math.min(400, left);
    await page.mouse.wheel({ deltaY: step });
    left -= step;
    await new Promise((r) => setTimeout(r, 60));
  }
  await new Promise((r) => setTimeout(r, 1400));
}
await page.screenshot({ path: out, fullPage: has('full') });
if (errors.length) console.log(errors.slice(0, 12).join('\n'));
console.log('saved', out);
await browser.close();
