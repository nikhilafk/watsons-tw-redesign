// Shared helpers for the desk-research scripts (deterministic; no network).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const here = path.dirname(fileURLToPath(import.meta.url));
export const outDir = path.join(here, 'out');
export const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));
export const writeJson = (p, v) => fs.writeFileSync(p, JSON.stringify(v, null, 1) + '\n');
export const inOut = (name) => path.join(outDir, name);
export const VALENCES = ['neg', 'pos', 'mixed'];
export const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

export function loadBase() {
  const reviews = readJson(path.join(here, 'reviews.json')).reviews;
  const codebook = readJson(inOut('codebook.json'));
  const ids = codebook.codes.map((c) => c.id);
  return { reviews, rids: reviews.map((r) => r.rid), codebook, ids };
}

/** Checks one coder file: every review exactly once, known codes only, valid valence, at least one code. */
export function checkCoding(name, file, rids, ids) {
  const errors = [];
  let data;
  try { data = readJson(file); } catch (e) { return { errors: [`${name}: cannot read ${file}: ${e.message}`], map: new Map() }; }
  const list = Array.isArray(data) ? data : data.coding;
  if (!Array.isArray(list)) return { errors: [`${name}: expected { "coding": [...] }`], map: new Map() };
  const map = new Map();
  for (const row of list) {
    if (!row || typeof row.rid !== 'string') { errors.push(`${name}: row without rid`); continue; }
    if (!rids.includes(row.rid)) { errors.push(`${name}: unknown rid ${row.rid}`); continue; }
    if (map.has(row.rid)) { errors.push(`${name}: duplicate rid ${row.rid}`); continue; }
    const codes = row.codes;
    if (!codes || typeof codes !== 'object' || Array.isArray(codes)) { errors.push(`${name}: ${row.rid} codes must be an object { codeId: valence }`); continue; }
    const keys = Object.keys(codes);
    if (!keys.length) errors.push(`${name}: ${row.rid} has no code`);
    for (const k of keys) {
      if (!ids.includes(k)) errors.push(`${name}: ${row.rid} unknown code "${k}"`);
      if (!VALENCES.includes(codes[k])) errors.push(`${name}: ${row.rid} code "${k}" valence must be one of ${VALENCES.join('/')}`);
    }
    map.set(row.rid, codes);
  }
  for (const rid of rids) if (!map.has(rid)) errors.push(`${name}: missing rid ${rid}`);
  return { errors, map };
}
