// Final coding = coder A where both coders agreed, otherwise the reconciled decision in out/resolved.json.
// Writes out/coded.json and out/frequencies.json. Exits 1 when a disagreement is left unresolved.
// Every count published on the site comes from this file; nothing here is typed by hand.
import { loadBase, checkCoding, inOut, readJson, writeJson, VALENCES } from './lib.mjs';

const { reviews, rids, ids } = loadBase();
const A = checkCoding('coderA', inOut('coderA.json'), rids, ids);
const B = checkCoding('coderB', inOut('coderB.json'), rids, ids);
const dis = readJson(inOut('disagreements.json')).disagreements;
const errors = [...A.errors, ...B.errors];
let resolved = [];
try { const r = readJson(inOut('resolved.json')); resolved = Array.isArray(r) ? r : r.resolved; } catch (e) { errors.push(`cannot read out/resolved.json: ${e.message}`); }
const rmap = new Map();
for (const row of resolved ?? []) {
  if (!dis.some((d) => d.rid === row.rid)) { errors.push(`resolved: ${row.rid} was not a disagreement`); continue; }
  const keys = Object.keys(row.codes ?? {});
  if (!keys.length) errors.push(`resolved: ${row.rid} has no code`);
  for (const k of keys) { if (!ids.includes(k)) errors.push(`resolved: ${row.rid} unknown code "${k}"`); if (!VALENCES.includes(row.codes[k])) errors.push(`resolved: ${row.rid} bad valence for "${k}"`); }
  if (typeof row.reason !== 'string' || row.reason.trim().length < 8) errors.push(`resolved: ${row.rid} needs a one-line reason`);
  rmap.set(row.rid, row);
}
for (const d of dis) if (!rmap.has(d.rid)) errors.push(`resolved: missing decision for ${d.rid}`);
if (errors.length) { console.error(errors.join('\n')); console.error(`\n${errors.length} problem(s).`); process.exit(1); }

const final = reviews.map((r) => ({ rid: r.rid, app: r.app, store: r.store, rating: r.rating, date: r.date, codes: rmap.has(r.rid) ? rmap.get(r.rid).codes : A.map.get(r.rid), reconciled: rmap.has(r.rid) }));
const apps = [...new Set(reviews.map((r) => r.app))];

const blank = () => Object.fromEntries(ids.map((id) => [id, { neg: 0, pos: 0, mixed: 0, total: 0 }]));
/** Tally a set of final rows into { reviews, ios, play, stars[1..5], byCode }. */
const tally = (rows) => {
  const byCode = blank();
  for (const f of rows) for (const [k, v] of Object.entries(f.codes)) { byCode[k][v]++; byCode[k].total++; }
  return {
    reviews: rows.length,
    ios: rows.filter((f) => f.store === 'ios').length,
    play: rows.filter((f) => f.store === 'play').length,
    stars: [1, 2, 3, 4, 5].map((s) => rows.filter((f) => f.rating === s).length),
    byCode,
  };
};
const BANDS = [
  { id: 'low', zh: '1–2 星', en: '1-2 stars', test: (r) => r.rating <= 2 },
  { id: 'mid', zh: '3 星', en: '3 stars', test: (r) => r.rating === 3 },
  { id: 'high', zh: '4–5 星', en: '4-5 stars', test: (r) => r.rating >= 4 },
];

const frequencies = {
  codes: ids,
  overall: tally(final),
  byApp: Object.fromEntries(apps.map((app) => [app, tally(final.filter((f) => f.app === app))])),
  byBand: BANDS.map((b) => ({ id: b.id, zh: b.zh, en: b.en, ...tally(final.filter(b.test)) })),
  byStore: Object.fromEntries(['ios', 'play'].map((s) => [s, tally(final.filter((f) => f.store === s))])),
};
// Sanity: the per-code totals of the parts must add up to the whole.
for (const id of ids) {
  const whole = frequencies.overall.byCode[id].total;
  for (const [part, sum] of [
    ['byApp', apps.reduce((n, a) => n + frequencies.byApp[a].byCode[id].total, 0)],
    ['byBand', frequencies.byBand.reduce((n, b) => n + b.byCode[id].total, 0)],
    ['byStore', ['ios', 'play'].reduce((n, s) => n + frequencies.byStore[s].byCode[id].total, 0)],
  ]) if (sum !== whole) { console.error(`internal: ${part} totals for ${id} are ${sum}, overall says ${whole}`); process.exit(1); }
}

writeJson(inOut('coded.json'), { reviews: final.length, reconciledReviews: rmap.size, final, resolutions: [...rmap.values()].map(({ rid, codes, reason }) => ({ rid, codes, reason })) });
writeJson(inOut('frequencies.json'), frequencies);
console.log(`final coding for ${final.length} reviews (${rmap.size} reconciled) -> out/coded.json, out/frequencies.json`);
const top = Object.entries(frequencies.overall.byCode).filter(([, v]) => v.total).sort((x, y) => y[1].total - x[1].total);
console.log('overall:', top.map(([k, v]) => `${k}=${v.total}(${v.neg}-/${v.pos}+/${v.mixed}~)`).join(' '));
for (const app of apps) console.log(app.padEnd(11), Object.entries(frequencies.byApp[app].byCode).filter(([, v]) => v.total).sort((x, y) => y[1].total - x[1].total).map(([k, v]) => `${k}:${v.total}`).join('  '));
