// Re-reads the saved App Store pages (fetched with curl) and fills ratingCounts + reviews in stores.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const s = JSON.parse(fs.readFileSync(path.join(here, 'stores.json'), 'utf8'));
for (const k of Object.keys(s.apps)) {
  const html = fs.readFileSync(path.join(here, 'raw', `ios-page-${k}.html`), 'utf8');
  const m = html.match(/<script[^>]*id="serialized-server-data"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) { console.log(k, 'no data'); continue; }
  const sm = JSON.parse(m[1]).data?.[0]?.data?.shelfMapping ?? {};
  const pr = sm.productRatings?.items?.[0] ?? {};
  const reviews = (sm.allProductReviews?.items ?? []).map((it) => it.review).filter(Boolean).map((r) => ({ id: String(r.id), rating: r.rating, date: String(r.date).slice(0, 10), title: r.title ?? '', text: r.contents ?? '' }));
  Object.assign(s.apps[k].ios, { ratingCounts: pr.ratingCounts ?? null, pageRatingAverage: pr.ratingAverage ?? null, reviews });
  const c = pr.ratingCounts; const tot = c ? c.reduce((a, b) => a + b, 0) : 0;
  console.log(k, 'hist', JSON.stringify(c), 'sum', tot, 'lookup n', s.apps[k].ios.userRatingCount, 'reviews', reviews.length, c ? `1★ ${(100 * c[4] / tot).toFixed(1)}%` : '');
}
fs.writeFileSync(path.join(here, 'stores.json'), JSON.stringify(s, null, 1));
