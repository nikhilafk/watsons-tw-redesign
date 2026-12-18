// Desk-research fetcher: public App Store + Google Play listing data for the five apps.
// Reviewer names are dropped on purpose; only rating, date, title and text are kept.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const raw = path.join(here, 'raw');
fs.mkdirSync(raw, { recursive: true });
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const H = { 'User-Agent': UA, 'Accept-Language': 'zh-TW,zh;q=0.9' };

const APPS = [
  { key: 'watsons', ios: '477968775', android: 'tw.com.watsons.app' },
  { key: 'cosmed', ios: '1108323834', android: 'com.nineyi.shop.s002131' },
  { key: 'poya', ios: '907010134', android: 'com.openlife.poya' },
  { key: 'oliveyoung', ios: '1466755724', android: 'com.cafe24.ec.pluseoliveyoung' },
  { key: 'momo', ios: '861796017', android: 'com.momo.mobile.shoppingv2.android' },
];

const get = async (url) => {
  const r = await fetch(url, { headers: H, redirect: 'follow' });
  return { status: r.status, text: await r.text(), url };
};

function iosFromPage(html) {
  const m = html.match(/<script[^>]*id="serialized-server-data"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) return null;
  const j = JSON.parse(m[1]);
  const sm = j.data?.[0]?.data?.shelfMapping ?? {};
  const pr = sm.productRatings?.items?.[0] ?? {};
  const reviews = (sm.allProductReviews?.items ?? []).map((it) => it.review).filter(Boolean).map((r) => ({
    id: String(r.id), rating: r.rating, date: String(r.date).slice(0, 10), title: r.title ?? '', text: r.contents ?? '',
  }));
  return { ratingAverage: pr.ratingAverage ?? null, totalRatings: pr.totalNumberOfRatings ?? null, ratingCounts: pr.ratingCounts ?? null, reviews };
}

function playBlocks(html) {
  const out = [];
  const re = /AF_initDataCallback\(\{key: '(ds:\d+)', hash: '\d+', data:([\s\S]*?), sideChannel: \{\}\}\);<\/script>/g;
  let m;
  while ((m = re.exec(html))) { try { out.push({ key: m[1], data: JSON.parse(m[2]) }); } catch { /* skip unparsable block */ } }
  return out;
}

const isReview = (a) => Array.isArray(a) && typeof a[0] === 'string' && a[0].length > 20 && Array.isArray(a[1]) && typeof a[1][0] === 'string'
  && Number.isInteger(a[2]) && a[2] >= 1 && a[2] <= 5 && typeof a[4] === 'string' && Array.isArray(a[5]) && Number.isInteger(a[5][0]);

function playFromPage(html) {
  const blocks = playBlocks(html);
  const reviews = new Map();
  (function walk(o) {
    if (!Array.isArray(o)) return;
    if (isReview(o)) { reviews.set(o[0], { id: o[0], rating: o[2], date: new Date(o[5][0] * 1000).toISOString().slice(0, 10), title: '', text: o[4], appVersion: typeof o[10] === 'string' ? o[10] : null, helpful: Number.isInteger(o[6]) ? o[6] : null }); return; }
    for (const x of o) walk(x);
  })(blocks.map((b) => b.data));
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/) || [])[1] ?? null;
  const ld = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => { try { return JSON.parse(m[1]); } catch { return null; } }).filter(Boolean);
  const app = ld.find((x) => x['@type'] === 'SoftwareApplication') ?? null;
  return { title, name: app?.name ?? null, ratingValue: app?.aggregateRating?.ratingValue ?? null, ratingCount: app?.aggregateRating?.ratingCount ?? null, category: app?.applicationCategory ?? null, description: app?.description ?? null, reviews: [...reviews.values()] };
}

const accessed = new Date().toISOString();
const result = { accessed, apps: {} };
for (const a of APPS) {
  const entry = { key: a.key, ios: null, android: null };
  try {
    const lookupUrl = `https://itunes.apple.com/lookup?id=${a.ios}&country=tw&lang=zh_tw`;
    const lk = await get(lookupUrl);
    fs.writeFileSync(path.join(raw, `lookup-${a.key}.json`), lk.text);
    const r = JSON.parse(lk.text).results?.[0] ?? {};
    const pageUrl = `https://apps.apple.com/tw/app/id${a.ios}?see-all=reviews`;
    const pg = await get(pageUrl);
    fs.writeFileSync(path.join(raw, `ios-page-${a.key}.html`), pg.text);
    const p = iosFromPage(pg.text) ?? {};
    entry.ios = {
      id: a.ios, url: `https://apps.apple.com/tw/app/id${a.ios}`, lookupUrl, name: r.trackName, seller: r.sellerName, genre: r.primaryGenreName,
      averageUserRating: r.averageUserRating, userRatingCount: r.userRatingCount, version: r.version, currentVersionReleaseDate: r.currentVersionReleaseDate,
      released: r.releaseDate, minimumOsVersion: r.minimumOsVersion, fileSizeBytes: r.fileSizeBytes, contentAdvisoryRating: r.contentAdvisoryRating,
      description: r.description, releaseNotes: r.releaseNotes, ratingCounts: p.ratingCounts ?? null, pageRatingAverage: p.ratingAverage ?? null, reviews: p.reviews ?? [],
    };
  } catch (e) { entry.iosError = String(e); }
  try {
    const url = `https://play.google.com/store/apps/details?id=${a.android}&hl=zh_TW&gl=TW`;
    const pg = await get(url);
    fs.writeFileSync(path.join(raw, `play-page-${a.key}.html`), pg.text);
    entry.android = { id: a.android, url, status: pg.status, ...playFromPage(pg.text) };
  } catch (e) { entry.androidError = String(e); }
  result.apps[a.key] = entry;
  const i = entry.ios, d = entry.android;
  console.log(a.key, '| iOS', i?.name, i?.averageUserRating?.toFixed?.(2), i?.userRatingCount, 'hist', JSON.stringify(i?.ratingCounts), 'reviews', i?.reviews?.length,
    '| Play', d?.status, d?.name, d?.ratingValue, d?.ratingCount, 'reviews', d?.reviews?.length);
}
fs.writeFileSync(path.join(here, 'stores.json'), JSON.stringify(result, null, 1));
console.log('wrote stores.json', accessed);
