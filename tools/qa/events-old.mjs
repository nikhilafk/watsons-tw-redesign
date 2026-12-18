// Checks that the OLD prototype reports the shared usability-test events to an embedding page.
import puppeteer from 'puppeteer-core';
const BASE = process.env.APP_URL ?? 'http://localhost:4173/watsons-tw-redesign';
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await browser.newPage();
await page.setViewport({ width: 420, height: 880 });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const src = process.argv[2] ?? 'old/index.html?reset=1';
await page.goto(`${BASE}/_events-harness.html?src=${encodeURIComponent(src)}`, { waitUntil: 'networkidle2' });
await sleep(1500);
const ev = await page.evaluate(() => window.events);
console.log('events:', ev.map((e) => (e.type === 'ux-task-done' ? 'LEGACY task ' + e.task : e.event) + (e.path ? ':' + e.path : '') + (e.productId ? ':' + e.productId : '') + (e.storeId ? ':' + e.storeId : '')).join(', '));
console.log('errors:', errors.length ? errors.join(' ; ') : 'none');
await browser.close();
