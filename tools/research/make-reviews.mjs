// Flattens stores.json into a compact review list with short stable ids (no reviewer names are stored anywhere).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const s = JSON.parse(fs.readFileSync(path.join(here, 'stores.json'), 'utf8'));
const out = [];
for (const [key, a] of Object.entries(s.apps)) {
  const add = (store, list) => [...list].sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : x.id < y.id ? -1 : 1)).forEach((r, i) => {
    out.push({ rid: `${key}-${store}-${String(i + 1).padStart(2, '0')}`, app: key, store, sourceId: r.id, rating: r.rating, date: r.date, appVersion: r.appVersion ?? null, title: r.title || '', text: r.text });
  });
  add('ios', a.ios.reviews); add('play', a.android.reviews);
}
fs.writeFileSync(path.join(here, 'reviews.json'), JSON.stringify({ accessed: s.accessed, count: out.length, reviews: out }, null, 1));
const by = {}; for (const r of out) { const k = r.app + '/' + r.store; by[k] = (by[k] || 0) + 1; }
console.log(out.length, JSON.stringify(by));
