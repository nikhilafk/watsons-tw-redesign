// Crawls the project site's own pages and reports broken links, missing images and console errors.
// Usage: node tools/qa/site-links.mjs [page.html ...]   (default: every *.html in site/ that is not a partial)
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
const BASE = process.env.APP_URL ?? 'http://localhost:4173/watsons-tw-redesign';
const ROOT = path.resolve('site');
const pages = process.argv.slice(2).length
  ? process.argv.slice(2)
  : fs.readdirSync(ROOT).filter((f) => f.endsWith('.html') && !f.startsWith('_'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900 });
let problems = 0;
for (const p of pages) {
  const errors = [];
  const bad = [];
  page.removeAllListeners('pageerror'); page.removeAllListeners('console'); page.removeAllListeners('response');
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message.slice(0, 160)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 160)); });
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) bad.push(r.status() + ' ' + r.url().replace(BASE, '')); });
  await page.goto(`${BASE}/${p}`, { waitUntil: 'networkidle2' }).catch((e) => errors.push('goto: ' + e.message));
  await new Promise((r) => setTimeout(r, 2500));
  // Every local link and image must resolve, and must be relative.
  const refs = await page.evaluate(() => {
    const out = [];
    for (const a of document.querySelectorAll('a[href]')) out.push({ kind: 'link', raw: a.getAttribute('href'), abs: a.href });
    for (const i of document.querySelectorAll('img[src], source[srcset], iframe[src]')) out.push({ kind: i.tagName.toLowerCase(), raw: i.getAttribute('src') || i.getAttribute('srcset'), abs: i.src || '' });
    return out;
  });
  const absolute = refs.filter((r) => /^https?:\/\/localhost|^\//.test(r.raw || '') && !/^https?:\/\//.test(r.raw));
  const local = [...new Set(refs.filter((r) => r.abs.startsWith(BASE)).map((r) => r.abs))];
  const broken = [];
  for (const u of local) {
    const res = await page.evaluate(async (u) => { try { const r = await fetch(u, { method: 'GET' }); return r.status; } catch { return 0; } }, u);
    if (res >= 400 || res === 0) broken.push(res + ' ' + u.replace(BASE, ''));
  }
  const n = errors.length + bad.length + broken.length + absolute.length;
  problems += n;
  console.log(`${p.padEnd(18)} refs ${String(local.length).padStart(3)}  ${n ? 'PROBLEMS' : 'ok'}`);
  if (errors.length) console.log('   errors:', errors.slice(0, 4).join(' ; '));
  if (bad.length) console.log('   failed requests:', [...new Set(bad)].slice(0, 6).join(' ; '));
  if (broken.length) console.log('   broken links:', [...new Set(broken)].slice(0, 8).join(' ; '));
  if (absolute.length) console.log('   root-absolute refs (must be relative):', absolute.slice(0, 5).map((r) => r.raw).join(' ; '));
}
console.log(problems ? `\n${problems} problem(s)` : '\nall pages clean');
await browser.close();
process.exit(problems ? 1 : 0);
