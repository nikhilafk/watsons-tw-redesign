// Usage: node tools/render-svg.mjs <in.svg> <out.png> <widthPx> [background css]
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';
const [inp, out, w = '1000', bg = 'transparent'] = process.argv.slice(2);
const svg = fs.readFileSync(inp, 'utf8').replace(/<\?xml[^>]*\?>/, '').replace(/<!DOCTYPE[^>]*>/, '');
const vb = /viewBox="([\d.\s-]+)"/.exec(svg)[1].trim().split(/\s+/).map(Number);
const W = +w, H = Math.round((W * vb[3]) / vb[2]);
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
await page.setContent(`<html><body style="margin:0;background:${bg}"><div style="width:${W}px;height:${H}px">${svg.replace(/<svg /, `<svg style="width:${W}px;height:${H}px;display:block" `)}</div></body></html>`);
await page.screenshot({ path: out, omitBackground: bg === 'transparent' });
await browser.close();
console.log('rendered', out, W + 'x' + H);
