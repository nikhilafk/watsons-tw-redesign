import puppeteer from 'puppeteer-core';
const BASE = process.env.APP_URL ?? 'http://localhost:4173/watsons-tw-redesign';
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await browser.newPage();
await page.setViewport({ width: 393, height: 852, isMobile: true, hasTouch: true });
await page.goto(`${BASE}/old/search.html?q=${encodeURIComponent('舒敏')}`, { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 800));
console.log('tiles:', await page.$$eval('.o-tile, a[href*="product.html"]', (els) => els.slice(0, 4).map((e) => e.tagName + ' ' + (e.getAttribute('href') || '(no href)') + ' | ' + (e.innerText || '').replace(/\s+/g, ' ').slice(0, 40))));
const target = await page.$('a[href*="product.html"]');
if (!target) { console.log('NO product link on the results page'); process.exit(1); }
await target.click();
await new Promise((r) => setTimeout(r, 1500));
console.log('after click, url =', page.url().replace(BASE, ''));
console.log('h1/name:', await page.$eval('#p-name', (e) => e.innerText).catch(() => '(no #p-name)'));
await browser.close();
