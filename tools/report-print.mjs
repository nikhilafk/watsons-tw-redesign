// Print check for the report site (never deployed).
// Usage: node tools/report-print.mjs <page.html> <out-base> [--lang en]
//   writes <out-base>.pdf (A4, print stylesheet) and <out-base>.png (print media at 794px wide)
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const [page_ = '_components.html', out = 'tools/shots/rep-print'] = process.argv.slice(2);
const lang = process.argv.includes('--lang') ? process.argv[process.argv.indexOf('--lang') + 1] : 'zh';
const url = pathToFileURL(path.resolve('site', page_)).href + '?lang=' + lang;
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 1.5 });
await page.goto(url, { waitUntil: 'networkidle2' });
await page.pdf({ path: out + '.pdf', format: 'A4', printBackground: true, preferCSSPageSize: true });
await page.emulateMediaType('print');
await page.screenshot({ path: out + '.png', fullPage: true });
if (errors.length) console.log(errors.join('\n'));
console.log('saved', out + '.pdf', out + '.png');
await browser.close();
