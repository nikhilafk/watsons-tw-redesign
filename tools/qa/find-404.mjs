// Lists every failed request of a page. Usage: node tools/qa/find-404.mjs /old/index.html
import puppeteer from 'puppeteer-core';
const BASE = process.env.APP_URL ?? 'http://localhost:4173/watsons-tw-redesign';
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await browser.newPage();
await page.setViewport({ width: 393, height: 852, isMobile: true });
const bad = [];
page.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
page.on('requestfailed', (r) => bad.push('FAILED ' + r.url()));
for (const route of process.argv.slice(2)) {
  bad.length = 0;
  await page.goto(BASE + route, { waitUntil: 'networkidle2' });
  await new Promise((r) => setTimeout(r, 800));
  console.log(route, '->', bad.length ? bad.join(' | ') : 'no failed requests');
}
await browser.close();
