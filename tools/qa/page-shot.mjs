// Screenshot of a project-site page the way a visitor's browser shows it.
// Unlike tools/shot.mjs this does NOT hide scrollbars and only emulates a phone when asked, so a
// desktop capture shows what a presenter's Chrome on Windows shows.
// Usage: node tools/qa/page-shot.mjs <path> <out.png> [--w 1280 --h 800 --lang en --mobile --full --wait 2500 --scroll 600 --click "css selector" --dpr 1]
import puppeteer from 'puppeteer-core';
const args = process.argv.slice(2);
let route = args[0] ?? '/index.html';
if (/^[A-Za-z]:/.test(route)) route = '/index.html';
if (!route.startsWith('/')) route = '/' + route;
const out = args[1] ?? 'shot.png';
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const has = (k) => args.includes('--' + k);
const W = +opt('w', 1280), H = +opt('h', 800), wait = +opt('wait', 2500), scroll = +opt('scroll', 0), dpr = +opt('dpr', 1);
const lang = opt('lang', null);
const base = process.env.APP_URL ?? 'http://localhost:4173/watsons-tw-redesign';
const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: 'new',
  args: [`--window-size=${W},${H}`],
});
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: dpr, isMobile: has('mobile'), hasTouch: has('mobile') });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200) + ' @ ' + (m.location()?.url ?? '')); });
page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
if (lang) await page.evaluateOnNewDocument((l) => { try { localStorage.setItem('watsons.report.lang', l); } catch (e) {} }, lang);
await page.goto(base + route, { waitUntil: 'networkidle2', timeout: 120000 });
await new Promise((r) => setTimeout(r, wait));
const clicks = args.reduce((a, v, i) => (v === '--click' ? [...a, args[i + 1]] : a), []);
for (const sel of clicks) {
  const ok = await page.evaluate((sel) => { const el = document.querySelector(sel); if (el) { el.click(); return true; } return false; }, sel);
  if (!ok) errors.push('click target not found: ' + sel);
  await new Promise((r) => setTimeout(r, 1200));
}
if (scroll) { await page.evaluate((y) => window.scrollTo(0, y), scroll); await new Promise((r) => setTimeout(r, 600)); }
await page.screenshot({ path: out, fullPage: has('full') });
if (errors.length) console.log(errors.slice(0, 12).join('\n'));
console.log('saved', out);
await browser.close();
