// Inter-coder agreement between out/coderA.json and out/coderB.json, on the shared codebook.
// Writes out/agreement.json and out/disagreements.json. Exits 1 when either coding is invalid.
import { loadBase, checkCoding, inOut, writeJson } from './lib.mjs';

const { reviews, rids, ids } = loadBase();
const A = checkCoding('coderA', inOut('coderA.json'), rids, ids);
const B = checkCoding('coderB', inOut('coderB.json'), rids, ids);
const errors = [...A.errors, ...B.errors];
if (errors.length) { console.error(errors.join('\n')); console.error(`\n${errors.length} problem(s). Fix the coder files and run again.`); process.exit(1); }

const kappa = (cells) => {
  const n = cells.length; if (!n) return null;
  const agree = cells.filter(([a, b]) => a === b).length / n;
  const pa = cells.filter(([a]) => a).length / n, pb = cells.filter(([, b]) => b).length / n;
  const pe = pa * pb + (1 - pa) * (1 - pb);
  return { n, percentAgreement: +agree.toFixed(4), kappa: pe === 1 ? null : +((agree - pe) / (1 - pe)).toFixed(4), aYes: Math.round(pa * n), bYes: Math.round(pb * n) };
};

const all = [];
const perCode = {};
for (const id of ids) {
  const cells = rids.map((rid) => [id in A.map.get(rid), id in B.map.get(rid)]);
  perCode[id] = kappa(cells); all.push(...cells);
}
let both = 0, sameValence = 0;
const disagreements = [];
for (const r of reviews) {
  const a = A.map.get(r.rid), b = B.map.get(r.rid);
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];
  let differs = false;
  for (const k of keys) {
    if (k in a && k in b) { both++; if (a[k] === b[k]) sameValence++; else differs = true; } else differs = true;
  }
  if (differs) disagreements.push({ rid: r.rid, coderA: a, coderB: b });
}
const exact = rids.length - disagreements.length;
const agreement = {
  reviews: rids.length, codes: ids.length,
  presence: kappa(all),
  valenceWhenBothApplied: { n: both, same: sameValence, percentAgreement: both ? +(sameValence / both).toFixed(4) : null },
  reviewsWithIdenticalCoding: exact, reviewsWithAnyDifference: disagreements.length,
  perCode,
};
writeJson(inOut('agreement.json'), agreement);
writeJson(inOut('disagreements.json'), { count: disagreements.length, disagreements });
console.log(`presence: agreement ${(agreement.presence.percentAgreement * 100).toFixed(1)}%, Cohen's kappa ${agreement.presence.kappa} over ${agreement.presence.n} review x code decisions`);
console.log(`identical coding on ${exact}/${rids.length} reviews; ${disagreements.length} to reconcile -> out/disagreements.json`);
