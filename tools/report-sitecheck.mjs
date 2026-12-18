// Behaviour check of assets/site.js in Chrome (never deployed). Usage: node tools/report-sitecheck.mjs
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const url = pathToFileURL(path.resolve('site/_template.html')).href;
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
const out = [];
const check = (name, cond, extra = '') => out.push((cond ? 'ok   ' : 'FAIL ') + name + (cond ? '' : '  ' + extra));
await page.goto(url, { waitUntil: 'load' });
let s = await page.evaluate(() => ({
  lang: document.documentElement.getAttribute('data-lang'), htmlLang: document.documentElement.lang,
  title: document.title, h1: document.querySelector('h1').textContent,
  enHidden: getComputedStyle(document.querySelector('.l-en')).display, zhShown: getComputedStyle(document.querySelector('.l-zh')).display,
  pressed: [...document.querySelectorAll('[data-set-lang]')].map((b) => b.getAttribute('aria-pressed')).join(','),
  navAria: document.querySelector('.site-nav').getAttribute('aria-label'),
  current: [...document.querySelectorAll('.site-nav a[aria-current]')].length,
  hasSite: typeof window.Site, pending: document.documentElement.classList.contains('i18n-pending'),
}));
check('default language is zh', s.lang === 'zh' && s.htmlLang === 'zh-Hant-TW', JSON.stringify(s));
check('zh title and h1', s.title.startsWith('頁面標題') && s.h1 === '頁面標題', JSON.stringify(s));
check('.l-en hidden, .l-zh shown', s.enHidden === 'none' && s.zhShown !== 'none', JSON.stringify(s));
check('toggle state zh', s.pressed === 'true,false', s.pressed);
check('no nav link is current on _template.html', s.current === 0, String(s.current));
await page.click('[data-set-lang="en"]');
s = await page.evaluate(() => ({
  lang: document.documentElement.getAttribute('data-lang'), htmlLang: document.documentElement.lang, title: document.title,
  h1: document.querySelector('h1').textContent, nav: [...document.querySelectorAll('.site-nav a')].map((a) => a.textContent).join('|'),
  enShown: getComputedStyle(document.querySelector('.l-en')).display, zhHidden: getComputedStyle(document.querySelector('.l-zh')).display,
  pressed: [...document.querySelectorAll('[data-set-lang]')].map((b) => b.getAttribute('aria-pressed')).join(','),
  navAria: document.querySelector('.site-nav').getAttribute('aria-label'), stored: localStorage.getItem('watsons.report.lang'),
}));
check('click EN switches language', s.lang === 'en' && s.htmlLang === 'en' && s.h1 === 'Page title', JSON.stringify(s));
check('nav labels in English', s.nav === 'Process|Testing kit|Results|Submission', s.nav);
check('title in English', s.title.startsWith('Page title'), s.title);
check('.l-en shown, .l-zh hidden', s.enShown !== 'none' && s.zhHidden === 'none', JSON.stringify(s));
check('aria-label attribute swapped', s.navAria === 'Report pages', s.navAria);
check('choice persisted', s.stored === 'en', String(s.stored));
await page.reload({ waitUntil: 'load' });
s = await page.evaluate(() => ({ lang: document.documentElement.getAttribute('data-lang'), h1: document.querySelector('h1').textContent, pending: document.documentElement.classList.contains('i18n-pending'), vis: getComputedStyle(document.body).visibility }));
check('English survives a reload and the page is visible', s.lang === 'en' && s.h1 === 'Page title' && !s.pending && s.vis === 'visible', JSON.stringify(s));
await page.goto(url + '?lang=zh', { waitUntil: 'load' });
s = await page.evaluate(() => ({ lang: document.documentElement.getAttribute('data-lang'), h1: document.querySelector('h1').textContent }));
check('?lang=zh overrides the stored choice', s.lang === 'zh' && s.h1 === '頁面標題', JSON.stringify(s));
s = await page.evaluate(async () => {
  const S = window.Site, r = {};
  const node = S.el('p', { class: 'x', zh: '你好', en: 'Hello', dataset: { k: 'v' }, title: 't' }, ' ', S.el('b', { text: 'B' }), null, ['a', 'b']);
  r.el = node.outerHTML;
  const bi = S.bi('甲', 'A'); document.body.appendChild(bi); S.setLang('en'); r.bi = bi.textContent; r.t = S.t('中', 'E');
  let seen = []; const off = S.onLang((l) => seen.push(l)); S.setLang('zh'); off(); S.setLang('en'); S.setLang('zh'); r.seen = seen.join(',');
  const inp = S.el('input', { 'data-zh-placeholder': '搜尋', 'data-en-placeholder': 'Search', placeholder: '搜尋' }); document.body.appendChild(inp);
  S.setLang('en'); r.ph = inp.getAttribute('placeholder'); S.setLang('zh'); r.ph2 = inp.getAttribute('placeholder');
  const st = S.store('selftest'); st.set({ a: [1, 2] }); r.store = JSON.stringify(st.get()); st.remove(); r.store2 = st.get('none');
  r.svg = S.svg('rect', { class: 'bar-new', x: 1, width: 2 }).namespaceURI;
  r.utf8 = S.decodeText(new TextEncoder().encode('P1,女,備註').buffer);
  r.big5 = S.decodeText(new Uint8Array([0x50, 0x31, 0x2c, 0xa4, 0x6b]).buffer);   // "P1," + 女 in Big5 (A4 6B)
  r.file = await S.readFile(new File([new Uint8Array([0xef, 0xbb, 0xbf, 0x61, 0x2c, 0xe5, 0xa5, 0xb3])], 'x.csv'));
  r.fetch = await S.fetchText('data-template.csv');
  let widths = []; const stop = S.observeWidth(document.querySelector('.stage-main'), (w) => widths.push(w)); stop(); r.widths = widths.length === 1 && widths[0] > 0;
  r.lsLang = localStorage.getItem('watsons.report.lang');
  return r;
});
check('Site.el builds bilingual nodes', s.el === '<p class="x" data-zh="你好" data-en="Hello" data-k="v" title="t">你好 <b>B</b>ab</p>', s.el);
check('Site.bi + setLang + t', s.bi === 'A' && s.t === 'E', JSON.stringify([s.bi, s.t]));
check('onLang fires and unsubscribes', s.seen === 'zh', s.seen);
check('placeholder attributes swap both ways', s.ph === 'Search' && s.ph2 === '搜尋', s.ph + '/' + s.ph2);
check('Site.store round trip and remove', s.store === '{"a":[1,2]}' && s.store2 === 'none', s.store + ' ' + s.store2);
check('Site.svg namespace', s.svg === 'http://www.w3.org/2000/svg', s.svg);
check('decodeText UTF-8', s.utf8 === 'P1,女,備註', s.utf8);
check('decodeText falls back to Big5', s.big5 === 'P1,女', s.big5);
check('readFile strips the UTF-8 BOM', s.file === 'a,女', JSON.stringify(s.file));
check('fetchText is null on file://', s.fetch === null, String(s.fetch));
check('observeWidth reports the width once', s.widths === true);
const pages = ['index.html', 'test.html', 'results.html', 'submit.html'];
s = await page.evaluate((pages) => {
  // nav highlighting logic, exercised without navigating: emulate each file name
  const out = {};
  for (const p of pages) {
    const here = p;
    out[p] = [...document.querySelectorAll('.site-nav a')].filter((a) => (a.getAttribute('href').split('#')[0].split('?')[0].split('/').pop() || 'index.html') === here).map((a) => a.getAttribute('href')).join(',');
  }
  return out;
}, pages);
check('each nav href maps to exactly one page name', pages.every((p) => s[p] === p), JSON.stringify(s));
console.log(out.join('\n'));
if (errors.length) console.log(errors.join('\n'));
console.log(out.some((l) => l.startsWith('FAIL')) || errors.length ? 'SITE CHECK FAILED' : 'SITE CHECK OK: ' + out.length + ' checks');
await browser.close();
