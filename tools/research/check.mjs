// Usage: node tools/research/check.mjs A|B   - validates out/coderA.json or out/coderB.json against the codebook.
import { loadBase, checkCoding, inOut, readJson } from './lib.mjs';
const who = (process.argv[2] || '').toUpperCase();
if (!['A', 'B'].includes(who)) { console.error('usage: node tools/research/check.mjs A|B'); process.exit(2); }
const { rids, ids, codebook } = loadBase();
const errs = [];
const SCOPES = ['app-ux', 'app-tech', 'service', 'other'];
for (const c of codebook.codes) {
  for (const k of ['id', 'zh', 'en', 'def_zh', 'def_en', 'scope']) if (typeof c[k] !== 'string' || !c[k].trim()) errs.push(`codebook: ${c.id ?? '?'} missing "${k}"`);
  if (!/^[a-z][a-z0-9-]*$/.test(c.id ?? '')) errs.push(`codebook: id "${c.id}" must be kebab-case`);
  if (!SCOPES.includes(c.scope)) errs.push(`codebook: ${c.id} scope must be one of ${SCOPES.join(', ')}`);
}
if (new Set(ids).size !== ids.length) errs.push('codebook: duplicate ids');
const { errors, map } = checkCoding('coder' + who, inOut(`coder${who}.json`), rids, ids);
errs.push(...errors);
if (errs.length) { console.error(errs.join('\n')); console.error(`\n${errs.length} problem(s).`); process.exit(1); }
const use = Object.fromEntries(ids.map((i) => [i, 0]));
for (const codes of map.values()) for (const k of Object.keys(codes)) use[k]++;
console.log(`coder ${who}: OK - ${map.size} reviews coded.`, Object.entries(use).map(([k, v]) => `${k}=${v}`).join(' '));
