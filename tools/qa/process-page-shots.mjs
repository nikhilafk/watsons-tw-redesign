// Scroll-through capture of site/index.html (the process page) at one width and one language.
// Usage: node tools/qa/process-page-shots.mjs --w 1280 --h 800 --lang zh --tag d-zh [--step 760]
// Writes tools/shots/px-<tag>-NN.png and prints console errors / failed requests once.
import puppeteer from 'puppeteer-core';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const has = (k) => args.includes('--' + k);
const W = +opt('w', 1280), H = +opt('h', 800), lang = opt('lang', 'zh'), tag = opt('tag', 'x');
const route = opt('route', '/index.html');
const base = process.env.APP_URL ?? 'http://localhost:4173/watsons-tw-redesign';
const step = +opt('step', Math.round(H * 0.92));

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: 'new',
  args: [`--window-size=${W},${H}`, '--hide-scrollbars'],
});
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: 1, isMobile: has('mobile'), hasTouch: has('mobile') });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 160)); });
page.on('response', (r) => { if (r.status() >= 400) errors.push('http ' + r.status() + ' ' + r.url().replace(base, '')); });
await page.evaluateOnNewDocument((l) => { try { localStorage.setItem('watsons.report.lang', l); } catch (e) {} }, lang);
await page.goto(base + route, { waitUntil: 'networkidle2', timeout: 120000 });
await new Promise((r) => setTimeout(r, 1800));

const total = await page.evaluate(() => document.documentElement.scrollHeight);
let i = 0;
for (let y = 0; y < total; y += step) {
  await page.evaluate((y) => window.scrollTo(0, y), y);
  await new Promise((r) => setTimeout(r, 450));
  const out = `tools/shots/px-${tag}-${String(++i).padStart(2, '0')}.png`;
  await page.screenshot({ path: out });
}
console.log(`${tag}: ${W}x${H} lang=${lang} height=${total} slices=${i}`);
if (errors.length) console.log('  ' + [...new Set(errors)].slice(0, 8).join('\n  '));
await browser.close();
