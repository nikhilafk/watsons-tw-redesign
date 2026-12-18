// Generates site/old/data.js (window.OLD_DATA) from the redesign's TypeScript data
// so the OLD baseline offers exactly the same merchandise, prices, promotions,
// coupons, delivery options and stores as the NEW version.
//
// Usage:  node tools/gen-old-data.mjs
// Source: src/data/products.ts, brands.ts, catalog.ts  (transpiled with the local
//         TypeScript compiler and evaluated — nothing is hand-copied).
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const ts = require(join(root, 'node_modules/typescript/lib/typescript.js'));
const dataDir = join(root, 'src/data');

const cache = new Map();
function load(name) {
  if (cache.has(name)) return cache.get(name).exports;
  const file = join(dataDir, name + '.ts');
  const mod = { exports: {} };
  cache.set(name, mod);
  if (!existsSync(file)) return mod.exports;
  const js = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const req = (spec) => {
    if (spec.startsWith('./')) return load(spec.slice(2));
    // asset require('@/assets/…') — only the key matters here
    return spec;
  };
  vm.runInNewContext(js, { module: mod, exports: mod.exports, require: req, console });
  return mod.exports;
}

const { products } = load('products');
const { brands } = load('brands');
const cat = load('catalog');

const has = (rel) => existsSync(join(root, 'site/old', rel));
const productImg = (key) => (has(`img/products/${key}.webp`) ? `img/products/${key}.webp` : null);

const out = {
  generatedFrom: ['src/data/products.ts', 'src/data/brands.ts', 'src/data/catalog.ts'],
  products: products.map((p) => ({
    id: p.id,
    brandId: p.brandId,
    name: p.name,
    category: p.category,
    subcategory: p.subcategory,
    sizes: p.sizes,
    shades: p.shades ?? [],
    image: productImg(p.image),
    // gallery may contain lifestyle PhotoKeys in the new app; the old baseline keeps packshots only
    gallery: [...new Set(p.gallery.map(productImg).filter(Boolean))],
    highlights: p.highlights,
    description: p.description,
    howToUse: p.howToUse,
    keyIngredients: p.keyIngredients,
    promos: p.promos,
    pairsWith: p.pairsWith,
  })),
  brands: brands.map((b) => ({
    id: b.id,
    name: b.name,
    nameEn: b.nameEn,
    tagline: b.tagline,
    origin: b.origin ?? null,
    logo: has(`img/brands/${b.id}.png`) ? `img/brands/${b.id}.png` : null,
  })),
  categories: cat.categories.map((c) => ({
    id: c.id,
    name: c.name,
    blurb: c.blurb,
    subcategories: [...new Set(products.filter((p) => p.category === c.id).map((p) => p.subcategory))],
  })),
  promoLabel: cat.promoLabel,
  // The ONE deliberate difference from the new version: in the old baseline a coupon is never
  // applied automatically — the shopper types the code at checkout. Campaign copy that promises
  // automatic application is reworded so the old site does not describe behaviour it lacks.
  campaigns: cat.campaigns.map(({ cover, accent, ...c }) =>
    c.code
      ? {
          ...c,
          description: c.description.replace(/自動折/g, `結帳輸入 ${c.code} 折`),
          rules: c.rules.map((r) => (r.includes('自動套用') ? `結帳時須輸入優惠代碼 ${c.code}` : r)),
        }
      : c,
  ),
  coupons: cat.coupons,
  deliveryOptions: cat.deliveryOptions,
  stores: cat.stores,
  trendingSearches: cat.trendingSearches,
  liveSessions: cat.liveSessions.map(({ cover, ...l }) => l),
  stories: cat.stories.map(({ cover, body, ...s }) => ({ ...s, body: body.map(({ image, ...b }) => b) })),
};

const missing = out.products.filter((p) => !p.image).map((p) => p.id);
if (missing.length) console.warn('products without a copied image:', missing.join(', '));

const banner =
  '/* GENERATED FILE — do not edit. Run: node tools/gen-old-data.mjs\n' +
  ' * Source of truth: src/data/products.ts, brands.ts, catalog.ts (same data as the new version).\n' +
  ' * Unofficial academic recreation for usability testing; prices and promotions are simulated. */\n';
writeFileSync(join(root, 'site/old/data.js'), banner + 'window.OLD_DATA = ' + JSON.stringify(out, null, 1) + ';\n');
console.log(`data.js: ${out.products.length} products, ${out.brands.length} brands, ${out.coupons.length} coupons, ${out.stores.length} stores`);
