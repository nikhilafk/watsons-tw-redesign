// Rasterise pages of a PDF by opening it in Chrome's built-in viewer (never deployed).
// Usage: node tools/report-pdfview.mjs <file.pdf> <out-base> <firstPage> <lastPage>
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const [file, out, a = '1', b = '1'] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--hide-scrollbars'] });
for (let n = +a; n <= +b; n++) {
  const page = await browser.newPage();
  await page.setViewport({ width: 900, height: 1240, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(path.resolve(file)).href + '#page=' + n + '&toolbar=0&navpanes=0&view=Fit', { waitUntil: 'load' }).catch((e) => console.log('goto:', e.message));
  await new Promise((r) => setTimeout(r, 2500));
  await page.screenshot({ path: out + '-' + n + '.png' });
  await page.close();
  console.log('saved', out + '-' + n + '.png');
}
await browser.close();
