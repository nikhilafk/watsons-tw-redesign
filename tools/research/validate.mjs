// Guards everything the research stages publish. Nothing reaches site/assets/research-data.js unless it
// passes here. The rules, in one sentence each:
//   codebook    every code has an id, both languages, a definition and a scope, and the ids are unique
//   coding      one row per stored review, only known codes and valences, reconciled rows match resolved.json
//   agreement   agreement.json exists and carries a real kappa over the full review x code grid
//   quotes      quote === review.text.slice(start, end), byte for byte; the review really carries that code
//   features    a "yes" cell quotes the stored listing verbatim, or names a screenshot that exists in site/img
//   heuristics  every finding points at a reference screenshot that exists, with a severity in range
//   narrative   every sentence block is bilingual and every evidence reference resolves to something real
// Usage: node tools/research/validate.mjs            (exits 1 when anything fails)
//        node tools/research/validate.mjs --selftest (proves the guard fires on planted faults)
import fs from 'node:fs';
import path from 'node:path';
import { here, inOut, readJson, norm } from './lib.mjs';

const root = path.join(here, '..', '..');
const imgDir = path.join(root, 'site', 'img');
const refDir = path.join(root, 'docs', 'reference');
const SCOPES = ['app-ux', 'app-tech', 'service', 'other'];
const VALENCES = ['neg', 'pos', 'mixed'];
const ROLES = ['subject', 'direct-competitor', 'same-category', 'cross-category-benchmark'];
const SOURCE_TYPES = ['app-store-listing', 'google-play-listing', 'screenshot'];
/** The only app whose screens the team captured, so the only app a screenshot may serve as evidence for. */
const SCREENSHOT_APP = 'watsons';

const load = (name, errors) => {
  const p = inOut(name);
  if (!fs.existsSync(p)) { errors.push(`missing out/${name}`); return null; }
  try { return readJson(p); } catch (e) { errors.push(`out/${name} is not valid JSON: ${e.message}`); return null; }
};

/** Both-languages check for a { zh, en } block. */
const bi = (v, tag, errors) => {
  if (!v || typeof v.zh !== 'string' || typeof v.en !== 'string' || !v.zh.trim() || !v.en.trim()) errors.push(`${tag} needs non-empty zh and en text`);
};

// ---------------------------------------------------------------- the checks

export function checkCodebook(d, errors) {
  const codes = d?.codes;
  if (!Array.isArray(codes) || codes.length < 2) { errors.push('codebook: codes must be a list of at least two codes'); return []; }
  for (const c of codes) {
    for (const k of ['id', 'zh', 'en', 'def_zh', 'def_en', 'scope']) if (typeof c[k] !== 'string' || !c[k].trim()) errors.push(`codebook: code ${c.id ?? '?'} missing "${k}"`);
    if (!/^[a-z][a-z0-9-]*$/.test(c.id ?? '')) errors.push(`codebook: id "${c.id}" must be kebab-case`);
    if (!SCOPES.includes(c.scope)) errors.push(`codebook: ${c.id} scope must be one of ${SCOPES.join(', ')}`);
  }
  const ids = codes.map((c) => c.id);
  if (new Set(ids).size !== ids.length) errors.push('codebook: duplicate code ids');
  return ids;
}

export function checkCoding(coded, resolved, reviews, ids, errors) {
  if (!coded) return new Map();
  const final = coded.final ?? [];
  if (final.length !== reviews.length) errors.push(`coding: ${final.length} rows, expected ${reviews.length}`);
  const rids = new Set(reviews.map((r) => r.rid));
  const map = new Map();
  for (const f of final) {
    if (!rids.has(f.rid)) { errors.push(`coding: unknown rid ${f.rid}`); continue; }
    if (map.has(f.rid)) errors.push(`coding: duplicate rid ${f.rid}`);
    const keys = Object.keys(f.codes ?? {});
    if (!keys.length) errors.push(`coding: ${f.rid} has no code`);
    for (const k of keys) {
      if (!ids.includes(k)) errors.push(`coding: ${f.rid} unknown code "${k}"`);
      if (!VALENCES.includes(f.codes[k])) errors.push(`coding: ${f.rid} bad valence for "${k}"`);
    }
    map.set(f.rid, f.codes);
  }
  for (const r of reviews) if (!map.has(r.rid)) errors.push(`coding: missing rid ${r.rid}`);
  // Reconciled rows must be exactly the rows resolved.json decided, with the same codes.
  const res = new Map(((resolved?.resolved ?? resolved) ?? []).map((x) => [x.rid, x]));
  for (const f of final) {
    if (f.reconciled && !res.has(f.rid)) errors.push(`coding: ${f.rid} is marked reconciled but resolved.json has no decision for it`);
    if (!f.reconciled && res.has(f.rid)) errors.push(`coding: resolved.json decides ${f.rid} but the coding does not mark it reconciled`);
    if (f.reconciled && res.has(f.rid) && JSON.stringify(f.codes) !== JSON.stringify(res.get(f.rid).codes)) errors.push(`coding: ${f.rid} does not carry the codes resolved.json decided`);
  }
  return map;
}

export function checkAgreement(a, reviewCount, codeCount, errors) {
  if (!a) return;
  const p = a.presence;
  if (!p || typeof p.kappa !== 'number') { errors.push('agreement: presence.kappa must be a number'); return; }
  if (p.n !== reviewCount * codeCount) errors.push(`agreement: presence.n is ${p.n}, expected ${reviewCount * codeCount} (every review against every code)`);
  if (p.kappa < -1 || p.kappa > 1) errors.push(`agreement: kappa ${p.kappa} is out of range`);
}

export function checkQuotes(quotes, byRid, ids, finalCodes, errors) {
  const list = Array.isArray(quotes) ? quotes : quotes?.quotes;
  if (!Array.isArray(list) || !list.length) { errors.push('quotes: must be a non-empty list'); return []; }
  const seen = new Set();
  for (const q of list) {
    const tag = `quote ${q.id ?? '?'} (${q.rid})`;
    if (!q.id || seen.has(q.id)) errors.push(`${tag}: id must be present and unique`);
    seen.add(q.id);
    const r = byRid.get(q.rid);
    if (!r) { errors.push(`${tag}: unknown rid`); continue; }
    if (!ids.includes(q.code)) errors.push(`${tag}: unknown code "${q.code}"`);
    else if (!(q.code in (finalCodes.get(q.rid) ?? {}))) errors.push(`${tag}: the final coding of this review does not carry "${q.code}"`);
    if (!Number.isInteger(q.start) || !Number.isInteger(q.end) || q.start < 0 || q.end <= q.start || q.end > r.text.length) {
      errors.push(`${tag}: start/end must be character offsets inside the review text`);
    } else if (r.text.slice(q.start, q.end) !== q.quote) {
      errors.push(`${tag}: NOT VERBATIM - text.slice(${q.start}, ${q.end}) is not the published quote`);
    }
    if (typeof q.quote !== 'string' || !q.quote.trim()) errors.push(`${tag}: empty quote`);
    else if ([...q.quote].length > 140) errors.push(`${tag}: quote longer than 140 characters`);
    if (typeof q.en !== 'string' || !q.en.trim()) errors.push(`${tag}: needs an English rendering in "en"`);
    if (q.valence && q.valence !== finalCodes.get(q.rid)?.[q.code]) errors.push(`${tag}: valence does not match the final coding`);
  }
  return list;
}

export function checkFeatures(features, stores, apps, errors) {
  const rows = Array.isArray(features) ? features : features?.features;
  if (!Array.isArray(rows) || !rows.length) { errors.push('features: must be a non-empty list'); return []; }
  for (const f of rows) {
    for (const k of ['id', 'zh', 'en', 'ask_zh', 'ask_en']) if (typeof f[k] !== 'string' || !f[k].trim()) errors.push(`features: row ${f.id ?? '?'} missing "${k}"`);
    for (const app of apps) {
      const c = f.cells?.[app]; const tag = `feature ${f.id}/${app}`;
      if (!c) { errors.push(`${tag}: missing cell`); continue; }
      if (!['yes', 'no-evidence'].includes(c.value)) { errors.push(`${tag}: value must be yes or no-evidence`); continue; }
      if (c.value !== 'yes') continue;
      if (c.verified !== true) errors.push(`${tag}: a "yes" cell must set verified: true`);
      if (!SOURCE_TYPES.includes(c.sourceType)) { errors.push(`${tag}: sourceType must be one of ${SOURCE_TYPES.join(', ')}`); continue; }
      if (c.sourceType === 'screenshot') {
        if (app !== SCREENSHOT_APP) errors.push(`${tag}: screenshot evidence is only allowed for ${SCREENSHOT_APP}, the app the team captured`);
        if (!/^[a-z0-9-]+\.(jpg|png)$/.test(c.screenshot ?? '')) errors.push(`${tag}: screenshot must be a file name in site/img`);
        else if (!fs.existsSync(path.join(imgDir, c.screenshot))) errors.push(`${tag}: site/img/${c.screenshot} does not exist`);
        bi(c.element, `${tag}: element`, errors);
        if ((c.evidence ?? []).length) errors.push(`${tag}: screenshot evidence must not claim a quoted line; describe it in "element"`);
        continue;
      }
      if (typeof c.source !== 'string' || !/^https:\/\//.test(c.source)) errors.push(`${tag}: source must be an https URL`);
      const lines = Array.isArray(c.evidence) ? c.evidence : [c.evidence];
      if (!lines.length || lines.some((l) => typeof l !== 'string' || !l.trim())) { errors.push(`${tag}: yes without an evidence line`); continue; }
      const s = stores.apps[app];
      const hay = norm(c.sourceType === 'app-store-listing' ? `${s.ios.description}\n${s.ios.releaseNotes}\n${s.ios.name}` : `${s.android.description}\n${s.android.name}`);
      for (const line of lines) if (!hay.includes(norm(line))) errors.push(`${tag}: NOT VERBATIM - "${norm(line).slice(0, 40)}..." does not appear in the stored ${c.sourceType}`);
      if (c.note) bi(c.note, `${tag}: note`, errors);
    }
  }
  return rows;
}

export function checkHeuristics(heur, errors) {
  const findings = heur?.findings ?? [];
  if (!findings.length) { errors.push('heuristics: no findings'); return []; }
  bi(heur.method, 'heuristics: method', errors);
  const seen = new Set();
  const shot = (file, tag) => {
    if (!/^0[1-7]-[a-z-]+\.png$/.test(file ?? '')) { errors.push(`${tag}: screenshot must be one of docs/reference/0N-name.png`); return; }
    if (!fs.existsSync(path.join(refDir, file))) errors.push(`${tag}: docs/reference/${file} does not exist`);
    // The site renders the same capture from site/img; both copies must be there.
    if (!fs.existsSync(path.join(imgDir, 'old-' + file.replace(/\.png$/, '.jpg')))) errors.push(`${tag}: site/img/old-${file.replace(/\.png$/, '.jpg')} does not exist`);
  };
  for (const h of findings) {
    const tag = `heuristic ${h.id ?? '?'}`;
    if (!/^H\d\d$/.test(h.id ?? '') || seen.has(h.id)) errors.push(`${tag}: id must be Hnn and unique`);
    seen.add(h.id);
    shot(h.screenshot, tag);
    if (!(Number.isInteger(h.severity) && h.severity >= 1 && h.severity <= 4)) errors.push(`${tag}: severity must be 1-4`);
    for (const k of ['heuristic', 'observation', 'why', 'element']) bi(h[k], `${tag}: ${k}`, errors);
  }
  (heur.strengths ?? []).forEach((s, i) => { shot(s.screenshot, `heuristic strength[${i}]`); bi(s.observation, `heuristic strength[${i}]: observation`, errors); });
  return findings;
}

export function checkNarrative(n, ctx, errors) {
  if (!n) return;
  const { ids, featureIds, quoteIds, heuristicIds, apps, byRid } = ctx;
  const resolve = (ref) => {
    const i = String(ref).indexOf(':');
    const kind = String(ref).slice(0, i), id = String(ref).slice(i + 1);
    switch (kind) {
      case 'code': return ids.includes(id);
      case 'quote': return quoteIds.includes(id);
      case 'feature': return featureIds.includes(id);
      case 'heuristic': return heuristicIds.includes(id);
      case 'rating': return apps.includes(id);
      case 'rid': return byRid.has(id);
      default: return false;
    }
  };
  const refs = (list, tag) => {
    if (!Array.isArray(list) || !list.length) { errors.push(`narrative: ${tag} has no evidence references`); return; }
    for (const ref of list) if (!resolve(ref)) errors.push(`narrative: ${tag} has a dangling reference "${ref}"`);
  };

  if (!Array.isArray(n.stages) || n.stages.length !== 3) errors.push('narrative: stages must list the three stages 00, 01, 02');
  for (const s of n.stages ?? []) {
    if (!['00', '01', '02'].includes(s.id)) errors.push(`narrative: unknown stage "${s.id}"`);
    bi(s.title, `narrative: stage ${s.id} title`, errors);
    bi(s.lead, `narrative: stage ${s.id} lead`, errors);
  }
  bi(n.method, 'narrative: method', errors);
  if (!Array.isArray(n.limitations) || !n.limitations.length) errors.push('narrative: limitations must be a non-empty list');
  (n.limitations ?? []).forEach((l, i) => bi(l, `narrative: limitations[${i}]`, errors));

  for (const a of n.apps ?? []) {
    if (!apps.includes(a.key)) errors.push(`narrative: unknown app ${a.key}`);
    if (!ROLES.includes(a.role)) errors.push(`narrative: ${a.key} role must be one of ${ROLES.join(', ')}`);
    bi(a.why, `narrative: apps.${a.key}.why`, errors);
    bi(a.takeaway, `narrative: apps.${a.key}.takeaway`, errors);
  }
  for (const app of apps) if (!(n.apps ?? []).some((a) => a.key === app)) errors.push(`narrative: apps is missing ${app}`);
  if ((n.apps ?? []).filter((a) => a.role === 'subject').length !== 1) errors.push('narrative: exactly one app must be the subject of the redesign');

  // Honest empty states: what the team has not collected yet.
  if (!Array.isArray(n.gaps) || !n.gaps.length) errors.push('narrative: gaps must name the evidence the team has not collected yet');
  (n.gaps ?? []).forEach((g, i) => {
    const tag = `narrative: gaps[${i}]`;
    if (!g.id) errors.push(`${tag} needs an id`);
    bi(g.title, `${tag}.title`, errors); bi(g.body, `${tag}.body`, errors); bi(g.owner, `${tag}.owner`, errors);
    if (g.status !== 'not-collected') errors.push(`${tag}.status must be "not-collected" - this block may never carry a finding`);
  });

  for (const key of ['comparison', 'insights', 'problems']) {
    if (!Array.isArray(n[key]) || !n[key].length) { errors.push(`narrative: ${key} must be a non-empty list`); continue; }
    n[key].forEach((it, i) => {
      const tag = `${key}[${i}]`;
      bi(it.title, `narrative: ${tag}.title`, errors);
      bi(it.body, `narrative: ${tag}.body`, errors);
      refs(it.evidence, tag);
      if (key === 'problems') {
        if (!/^P\d$/.test(it.id ?? '')) errors.push(`narrative: ${tag}.id must be Pn`);
        bi(it.objective, `narrative: ${tag}.objective`, errors);
        bi(it.metric, `narrative: ${tag}.metric`, errors);
      }
    });
  }
}

// ---------------------------------------------------------------- run

function runAll(data) {
  const errors = [];
  const { reviews, stores, codebook, coded, resolved, agreement, quotes, features, narrative, heuristics } = data;
  const byRid = new Map(reviews.map((r) => [r.rid, r]));
  const apps = Object.keys(stores.apps);
  const ids = checkCodebook(codebook, errors);
  const finalCodes = checkCoding(coded, resolved, reviews, ids, errors);
  checkAgreement(agreement, reviews.length, ids.length, errors);
  const qlist = checkQuotes(quotes, byRid, ids, finalCodes, errors);
  const frows = checkFeatures(features, stores, apps, errors);
  const findings = checkHeuristics(heuristics, errors);
  checkNarrative(narrative, {
    ids, apps, byRid,
    featureIds: frows.map((f) => f.id),
    quoteIds: qlist.map((q) => q.id),
    heuristicIds: findings.map((h) => h.id),
  }, errors);
  return { errors, counts: { quotes: qlist.length, features: frows.length, findings: findings.length, codes: ids.length } };
}

const data = (() => {
  const errors = [];
  const d = {
    reviews: readJson(path.join(here, 'reviews.json')).reviews,
    stores: readJson(path.join(here, 'stores.json')),
    codebook: load('codebook.json', errors),
    coded: load('coded.json', errors),
    resolved: load('resolved.json', errors),
    agreement: load('agreement.json', errors),
    quotes: load('quotes.json', errors),
    features: load('features.json', errors),
    narrative: load('narrative.json', errors),
    heuristics: load('heuristics.json', errors),
  };
  if (errors.length) { console.error(errors.map((e) => 'FAIL  ' + e).join('\n')); process.exit(1); }
  return d;
})();

if (process.argv.includes('--selftest')) {
  const clone = () => JSON.parse(JSON.stringify(data));
  const cases = [
    ['a quote that is not verbatim', (d) => { d.quotes.quotes[0].quote = d.quotes.quotes[0].quote + '！'; }, /NOT VERBATIM/],
    ['a quote whose offsets were shifted', (d) => { d.quotes.quotes[1].start += 1; }, /NOT VERBATIM/],
    ['a quote on a code the review does not carry', (d) => { d.quotes.quotes[2].code = 'language'; }, /does not carry/],
    ['a dangling narrative reference', (d) => { d.narrative.problems[0].evidence.push('quote:q99'); }, /dangling reference/],
    ['a narrative block with no evidence', (d) => { d.narrative.insights[0].evidence = []; }, /no evidence references/],
    ['a feature claim that is not in the listing', (d) => { const c = d.features.features.find((f) => f.id === 'member-points').cells.cosmed; c.evidence = ['APP就是你的會員卡，還能一鍵比價']; }, /NOT VERBATIM/],
    ['a screenshot claim for an app the team did not capture', (d) => { d.features.features[0].cells.momo = { value: 'yes', verified: true, sourceType: 'screenshot', screenshot: 'old-02-home-top.jpg', element: { zh: 'x', en: 'x' }, evidence: [] }; }, /only allowed for watsons/],
    ['a heuristic finding pointing at a screenshot that is not there', (d) => { d.heuristics.findings[0].screenshot = '02-nope.png'; }, /does not exist/],
    ['an empty state dressed up as a finding', (d) => { d.narrative.gaps[0].status = 'done'; }, /may never carry a finding/],
    ['a monolingual narrative block', (d) => { d.narrative.insights[0].body.en = ''; }, /needs non-empty zh and en/],
  ];
  let bad = 0;
  for (const [what, breakIt, expect] of cases) {
    const d = clone(); breakIt(d);
    const { errors } = runAll(d);
    const caught = errors.some((e) => expect.test(e));
    console.log((caught ? 'caught  ' : 'MISSED  ') + what);
    if (!caught) { bad++; console.log('        errors were: ' + (errors.join(' | ') || '(none)')); }
  }
  const clean = runAll(clone());
  if (clean.errors.length) { bad++; console.log('MISSED  the untouched data should pass but did not'); }
  console.log(bad ? `\n${bad} check(s) did not fire.` : `\nall ${cases.length} planted faults were caught, and the untouched data passes.`);
  process.exit(bad ? 1 : 0);
}

const { errors, counts } = runAll(data);
if (errors.length) { console.error(errors.map((e) => 'FAIL  ' + e).join('\n')); console.error(`\n${errors.length} problem(s).`); process.exit(1); }
console.log(`OK - ${counts.codes} codes, ${counts.quotes} quotes verbatim at their offsets, ${counts.features} feature rows evidenced, ${counts.findings} heuristic findings, every narrative reference resolves.`);
