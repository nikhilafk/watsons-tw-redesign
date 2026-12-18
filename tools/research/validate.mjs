// Guards the published research: every quote is a verbatim excerpt of a real review, every listing-based
// feature claim is a verbatim excerpt of the store listing, every reference points at something that exists.
// Usage: node tools/research/validate.mjs   (exits 1 when anything fails)
import fs from 'node:fs';
import path from 'node:path';
import { here, inOut, readJson, norm } from './lib.mjs';

const errors = [], warnings = [];
const need = (name) => { const p = inOut(name); if (!fs.existsSync(p)) { errors.push(`missing out/${name}`); return null; } try { return readJson(p); } catch (e) { errors.push(`out/${name} is not valid JSON: ${e.message}`); return null; } };

const reviews = readJson(path.join(here, 'reviews.json')).reviews;
const stores = readJson(path.join(here, 'stores.json'));
const byRid = new Map(reviews.map((r) => [r.rid, r]));
const apps = Object.keys(stores.apps);
const codebook = need('codebook.json');
const coding = need('coding.json');
const ids = codebook ? codebook.codes.map((c) => c.id) : [];
const finalByRid = new Map((coding?.final ?? []).map((f) => [f.rid, f]));
const SCOPES = ['app-ux', 'app-tech', 'service', 'other'];

if (codebook) for (const c of codebook.codes) {
  for (const k of ['id', 'zh', 'en', 'def_zh', 'def_en', 'scope']) if (typeof c[k] !== 'string' || !c[k].trim()) errors.push(`codebook: code ${c.id ?? '?'} missing "${k}"`);
  if (!/^[a-z][a-z0-9-]*$/.test(c.id ?? '')) errors.push(`codebook: id "${c.id}" must be kebab-case`);
  if (!SCOPES.includes(c.scope)) errors.push(`codebook: ${c.id} scope must be one of ${SCOPES.join(', ')}`);
}
if (coding && coding.final.length !== reviews.length) errors.push(`coding: ${coding.final.length} rows, expected ${reviews.length}`);

// Quotes
const quotes = need('quotes.json');
const qlist = quotes ? (Array.isArray(quotes) ? quotes : quotes.quotes) : [];
for (const q of qlist ?? []) {
  const tag = `quote ${q.rid}/${q.code}`;
  const r = byRid.get(q.rid);
  if (!r) { errors.push(`${tag}: unknown rid`); continue; }
  if (!ids.includes(q.code)) errors.push(`${tag}: unknown code`);
  else if (!(q.code in (finalByRid.get(q.rid)?.codes ?? {}))) errors.push(`${tag}: this review is not coded "${q.code}" in the final coding`);
  const hay = norm(`${r.title}\n${r.text}`), needle = norm(q.quote);
  if (!needle) errors.push(`${tag}: empty quote`);
  else if (!hay.includes(needle)) errors.push(`${tag}: NOT VERBATIM - "${needle.slice(0, 50)}..." does not appear in the review`);
  if ([...needle].length > 140) errors.push(`${tag}: quote longer than 140 characters`);
  if (r.app !== 'oliveyoung' || /[\u4e00-\u9fff]/.test(needle)) { if (typeof q.en !== 'string' || !q.en.trim()) errors.push(`${tag}: needs an English translation in "en"`); }
  if (typeof q.zh !== 'undefined' && r.app !== 'oliveyoung' && norm(q.zh) !== needle) warnings.push(`${tag}: "zh" differs from the verbatim quote`);
}

// Features
const features = need('features.json');
const frows = features ? (Array.isArray(features) ? features : features.features) : [];
const VALUES = ['yes', 'no-evidence'];
for (const f of frows ?? []) {
  for (const k of ['id', 'zh', 'en']) if (typeof f[k] !== 'string' || !f[k].trim()) errors.push(`features: row ${f.id ?? '?'} missing "${k}"`);
  for (const app of apps) {
    const c = f.cells?.[app]; const tag = `feature ${f.id}/${app}`;
    if (!c) { errors.push(`${tag}: missing cell`); continue; }
    if (!VALUES.includes(c.value)) { errors.push(`${tag}: value must be yes or no-evidence`); continue; }
    if (c.value !== 'yes') continue;
    if (c.verified !== true) errors.push(`${tag}: a "yes" cell must have verified: true (otherwise downgrade to no-evidence)`);
    if (typeof c.evidence !== 'string' || !c.evidence.trim()) { errors.push(`${tag}: yes without evidence`); continue; }
    if (typeof c.source !== 'string' || !/^https:\/\//.test(c.source)) errors.push(`${tag}: source must be an https URL`);
    if (c.sourceType === 'app-store-listing' || c.sourceType === 'google-play-listing') {
      const s = stores.apps[app];
      const hay = norm(c.sourceType === 'app-store-listing' ? `${s.ios.description}\n${s.ios.releaseNotes}\n${s.ios.name}` : `${s.android.description}\n${s.android.name}`);
      if (!hay.includes(norm(c.evidence))) errors.push(`${tag}: NOT VERBATIM - evidence does not appear in the stored ${c.sourceType}`);
    } else if (c.sourceType !== 'official-site' && c.sourceType !== 'news') errors.push(`${tag}: unknown sourceType "${c.sourceType}"`);
    else if (typeof c.accessed !== 'string') errors.push(`${tag}: web evidence needs an "accessed" date`);
  }
}

// Narrative references
const narrative = need('narrative.json');
if (narrative) {
  const fids = (frows ?? []).map((f) => f.id);
  const bi = (v, tag) => { if (!v || typeof v.zh !== 'string' || typeof v.en !== 'string' || !v.zh.trim() || !v.en.trim()) errors.push(`narrative: ${tag} needs both zh and en text`); };
  bi(narrative.method, 'method');
  if (!Array.isArray(narrative.limitations) || !narrative.limitations.length) errors.push('narrative: limitations must be a non-empty list'); else narrative.limitations.forEach((l, i) => bi(l, `limitations[${i}]`));
  for (const a of narrative.apps ?? []) { if (!apps.includes(a.key)) errors.push(`narrative: unknown app ${a.key}`); bi(a.why, `apps.${a.key}.why`); }
  for (const app of apps) if (!(narrative.apps ?? []).some((a) => a.key === app)) errors.push(`narrative: apps is missing ${app}`);
  const refs = (list, tag) => { for (const ref of list ?? []) { const [kind, id] = String(ref).split(':'); const ok = kind === 'code' ? ids.includes(id) : kind === 'feature' ? fids.includes(id) : kind === 'rid' ? byRid.has(id) : kind === 'heuristic' ? true : kind === 'rating'; if (!ok) errors.push(`narrative: ${tag} has a dangling reference "${ref}"`); } };
  for (const key of ['comparison', 'insights', 'problems']) {
    if (!Array.isArray(narrative[key]) || !narrative[key].length) { errors.push(`narrative: ${key} must be a non-empty list`); continue; }
    narrative[key].forEach((it, i) => { const tag = `${key}[${i}]`; bi(it.title, `${tag}.title`); bi(it.body, `${tag}.body`); if (!Array.isArray(it.evidence) || !it.evidence.length) errors.push(`narrative: ${tag} has no evidence references`); refs(it.evidence, tag); if (key === 'problems') { bi(it.objective, `${tag}.objective`); bi(it.metric, `${tag}.metric`); } });
  }
}

// Heuristic review of the baseline screenshots
const heur = need('heuristics.json');
const hl = heur ? (Array.isArray(heur) ? heur : heur.findings) : [];
for (const h of hl ?? []) {
  const tag = `heuristic ${h.id ?? '?'}`;
  if (!/^0[1-7]-[a-z-]+\.png$/.test(h.screenshot ?? '')) errors.push(`${tag}: screenshot must be one of docs/reference/0N-name.png`);
  else if (!fs.existsSync(path.join(here, '..', '..', 'docs', 'reference', h.screenshot))) errors.push(`${tag}: screenshot ${h.screenshot} does not exist`);
  if (!(Number.isInteger(h.severity) && h.severity >= 1 && h.severity <= 4)) errors.push(`${tag}: severity must be 1-4`);
  for (const k of ['heuristic', 'observation', 'why']) if (!h[k] || typeof h[k].zh !== 'string' || typeof h[k].en !== 'string') errors.push(`${tag}: "${k}" needs zh and en`);
}

for (const w of warnings) console.log('warn  ' + w);
if (errors.length) { console.error(errors.map((e) => 'FAIL  ' + e).join('\n')); console.error(`\n${errors.length} problem(s).`); process.exit(1); }
console.log(`OK - ${qlist?.length ?? 0} quotes verbatim, ${frows?.length ?? 0} feature rows, ${hl?.length ?? 0} heuristic findings, narrative references resolve.`);
