// Final coding = coder A where both coders agreed, otherwise the reconciled decision in out/resolved.json.
// Writes out/coding.json and out/frequencies.json. Exits 1 when a disagreement is left unresolved.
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
const freq = {};
for (const app of apps) {
  const rows = final.filter((f) => f.app === app);
  const byCode = blank();
  for (const f of rows) for (const [k, v] of Object.entries(f.codes)) { byCode[k][v]++; byCode[k].total++; }
  freq[app] = { reviews: rows.length, ios: rows.filter((f) => f.store === 'ios').length, play: rows.filter((f) => f.store === 'play').length, stars: [1, 2, 3, 4, 5].map((s) => rows.filter((f) => f.rating === s).length), byCode };
}
writeJson(inOut('coding.json'), { reviews: final.length, reconciledReviews: rmap.size, final, resolutions: [...rmap.values()].map(({ rid, codes, reason }) => ({ rid, codes, reason })) });
writeJson(inOut('frequencies.json'), freq);
console.log(`final coding for ${final.length} reviews (${rmap.size} reconciled) -> out/coding.json, out/frequencies.json`);
for (const app of apps) console.log(app, Object.entries(freq[app].byCode).filter(([, v]) => v.total).sort((x, y) => y[1].total - x[1].total).map(([k, v]) => `${k}:${v.neg}-/${v.pos}+/${v.mixed}~`).join('  '));
