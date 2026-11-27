// Fetches candidate real-product photos from Open Beauty Facts (images: CC BY-SA 3.0).
// Polite: one search every 7s (their search limit is 10/min). Usage: node tools/obf-fetch.mjs brand-tag ...
import fs from 'node:fs';
const UA = 'AcademicRedesignPrototype/1.0 (design coursework)';
const dir = 'tools/dl/obf';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const tag of process.argv.slice(2)) {
  const out = `${dir}/${tag}.json`;
  if (fs.existsSync(out)) { console.log('skip', tag); continue; }
  const url = `https://world.openbeautyfacts.org/api/v2/search?brands_tags=${encodeURIComponent(tag)}&sort_by=unique_scans_n&page_size=24&fields=code,product_name,product_name_en,brands,quantity,image_front_url,categories_tags,countries_tags`;
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    const j = await res.json();
    const items = (j.products ?? []).filter((p) => p.image_front_url);
    fs.writeFileSync(out, JSON.stringify(items, null, 1));
    let n = 0;
    for (const p of items) {
      const f = `${dir}/img/${tag}__${p.code}.jpg`;
      if (fs.existsSync(f)) continue;
      const r = await fetch(p.image_front_url, { headers: { 'User-Agent': UA } });
      if (r.ok) { fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); n++; }
    }
    console.log(tag, 'products', items.length, 'downloaded', n);
  } catch (e) { console.log(tag, 'ERR', String(e).slice(0, 120)); }
  await sleep(7000);
}
