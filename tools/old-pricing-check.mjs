// Pricing parity check: OLD baseline (site/old) vs the NEW version's rules (src/store/store.tsx).
//
//   node tools/old-pricing-check.mjs            three named carts (printed) + 400 seeded random carts
//   node tools/old-pricing-check.mjs --quiet    summary only
//   OLD_JS=<file> OLD_DATA_JS=<file> node tools/old-pricing-check.mjs   check a different copy of old.js / data.js
//                                               (used to prove this check fails when a rule is broken)
//
// Three implementations are compared for every cart x delivery method x member state x coupon code:
//   OLD  site/old/assets/old.js — Old.addToBag / applyCoupon / totals, run in a vm sandbox with a
//        fake localStorage (the same code the pages run)
//   REF  an independent re-implementation written in this file from the rules in store.tsx. It prices
//        unit by unit (no closed formula) and reads its data straight from src/data/*.ts, not data.js
//   NEW  the real computeTotals() of src/store/store.tsx, transpiled with the local TypeScript compiler
//
// The ONE intended difference between the versions: NEW applies the best eligible coupon automatically
// when none is chosen; OLD never does — the shopper types the code at checkout. Therefore
//   * with an explicit code:  OLD === REF === NEW  (subtotal, savings, shipping, discount, total)
//   * with no code:           OLD === REF, OLD.discount === 0, and
//                             OLD.total === NEW.total + NEW.discount   (NEW's automatic coupon), and
//                             typing NEW's automatic code into OLD reproduces NEW's total exactly.
// Exit code 1 on any mismatch.
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const quiet = process.argv.includes('--quiet');

// ——— NEW: load the redesign's TypeScript modules (transpile + evaluate, UI libraries stubbed) ————————
const ts = require(join(root, 'node_modules/typescript/lib/typescript.js'));
const STUBS = {
  react: {
    createContext: () => ({}), useCallback: (f) => f, useContext: () => null, useEffect() {}, useMemo: (f) => f(),
    useReducer: () => [null, () => {}], useRef: () => ({ current: null }),
  },
  'react/jsx-runtime': { jsx: () => null, jsxs: () => null, Fragment: null },
  '@react-native-async-storage/async-storage': { __esModule: true, default: { getItem: async () => null, setItem: async () => {} } },
  'react-native': { Platform: { OS: 'node' } },
};
const tsCache = new Map();
function resolveTs(spec, fromDir) {
  let base;
  if (spec.startsWith('@/')) base = join(root, 'src', spec.slice(2));
  else if (spec.startsWith('.')) base = resolve(fromDir, spec);
  else return null;
  for (const ext of ['.ts', '.tsx', '/index.ts', '/index.tsx']) if (existsSync(base + ext)) return base + ext;
  return null;
}
function loadTs(file) {
  if (tsCache.has(file)) return tsCache.get(file).exports;
  const mod = { exports: {} };
  tsCache.set(file, mod);
  const js = ts.transpileModule(readFileSync(file, 'utf8'), {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  const req = (spec) => {
    if (STUBS[spec]) return STUBS[spec];
    const f = resolveTs(spec, dirname(file));
    return f ? loadTs(f) : spec; // image assets and anything else: only the key matters here
  };
  vm.runInNewContext(js, { module: mod, exports: mod.exports, require: req, console, setTimeout, clearTimeout });
  return mod.exports;
}
const newStore = loadTs(join(root, 'src/store/store.tsx'));
const src = {
  products: loadTs(join(root, 'src/data/products.ts')).products,
  ...(({ coupons, deliveryOptions, stores }) => ({ coupons, deliveryOptions, stores }))(loadTs(join(root, 'src/data/catalog.ts'))),
};

// ——— OLD: run data.js + old.js exactly as shipped, inside a sandbox ————————————————————————
function loadOld() {
  const mem = new Map();
  const storage = () => ({
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => void mem.set(k, String(v)),
    removeItem: (k) => void mem.delete(k),
  });
  const win = { postMessage() {} };
  win.parent = win;   // top-level page: old.js posts nothing to an embedding kit
  const node = () => ({ classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, appendChild() {} });
  const sandbox = {
    window: win, console, setTimeout, clearTimeout, URLSearchParams,
    location: { search: '', pathname: '/old/index.html', hash: '', href: 'file:///old/index.html' }, localStorage: storage(), sessionStorage: storage(),
    document: { readyState: 'complete', addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], createElement: node, body: node() },
  };
  vm.createContext(sandbox);
  const files = [process.env.OLD_DATA_JS || 'site/old/data.js', process.env.OLD_JS || 'site/old/assets/old.js'];
  for (const f of files) vm.runInContext(readFileSync(resolve(root, f), 'utf8'), sandbox, { filename: f });
  if (!win.Old) throw new Error('old.js did not export window.Old');
  return win.Old;
}
const Old = loadOld();

// ——— REF: independent re-implementation of the rules (written from store.tsx, data from src/data) —————
const refProduct = (id) => src.products.find((p) => p.id === id);
function refLine(line) {
  const p = refProduct(line.productId);
  const size = p.sizes.find((s) => s.id === line.sizeId) ?? p.sizes[0];
  const bogo = p.promos.includes('bogo');
  const half = !bogo && p.promos.includes('second50'); // 第2件5折 never stacks on 買1送1
  let sum = 0, paid = 0;
  for (let unit = 1; unit <= line.qty; unit++) {
    const second = unit % 2 === 0;
    if (bogo && second) continue;            // 買1送1: every second unit is free -> ceil(qty/2) charged
    paid += 1;
    sum += half && second ? size.price / 2 : size.price; // 第2件5折: every second unit at half price
  }
  return { lineTotal: Math.round(sum), payableUnits: paid, lineCompareAt: line.qty * (size.compareAt ?? size.price) };
}
function refTotals(bag, { delivery, code, member }) {
  const lines = bag.map(refLine);
  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  const savings = lines.reduce((s, l) => s + l.lineCompareAt - l.lineTotal, 0);
  const itemCount = bag.reduce((s, l) => s + l.qty, 0);
  const d = src.deliveryOptions.find((o) => o.id === delivery);
  const free = d.freeOver > 0 && subtotal >= d.freeOver;     // threshold is on the subtotal BEFORE the coupon
  const shipping = bag.length === 0 ? 0 : free ? 0 : d.fee;
  const freeShippingGap = d.freeOver > 0 && subtotal < d.freeOver ? d.freeOver - subtotal : 0;
  let discount = 0, problem = null;
  if (code != null) {
    const c = src.coupons.find((x) => x.code.toUpperCase() === String(code).trim().toUpperCase());
    if (!c) problem = 'unknown';
    else if (c.expressOnly && delivery !== 'express') problem = 'express';
    else if (c.memberOnly && !member) problem = 'member';
    else if (subtotal < c.minSpend) problem = 'min:' + (c.minSpend - subtotal);
    else discount = c.discount;
  }
  return { lines, subtotal, savings, itemCount, shipping, freeShippingGap, discount, problem, total: Math.max(0, subtotal - discount + shipping) };
}
/** Maps either version's error sentence onto the same category the reference uses. */
function problemOf(message) {
  if (!message) return null;
  if (/無效/.test(message)) return 'unknown';
  if (/閃電送/.test(message)) return 'express';
  if (/會員/.test(message)) return 'member';
  const m = /再買\s*(?:NT)?\$([\d,]+)/.exec(message);
  return m ? 'min:' + Number(m[1].replace(/,/g, '')) : 'other:' + message;
}

// ——— drivers —————————————————————————————————————————————————————————————————————
const lineKey = (l) => [l.productId, l.sizeId, l.shadeId ?? '-'].join('|');
function runOld(bag, { delivery, code, member }) {
  Old.reset();
  if (member) Old.signIn({ name: '測試會員', phone: '0912345678' });
  for (const l of bag) Old.addToBag(l.productId, l.sizeId, l.shadeId, l.qty);
  Old.setDelivery(delivery);
  const typed = code == null ? null : Old.applyCoupon(code); // the path a shopper takes: type the code, press 套用
  const t = Old.totals();
  const peek = Old.totals({ couponCode: code ?? null, delivery }); // the override path must agree with the typed path
  return {
    lines: t.lines.map((l) => ({ lineTotal: l.lineTotal, payableUnits: l.payableUnits, lineCompareAt: l.lineCompareAt })),
    subtotal: t.subtotal, savings: t.savings, itemCount: t.itemCount, shipping: t.shipping, freeShippingGap: t.freeShippingGap,
    discount: t.discount, total: t.total, problem: typed && !typed.ok ? problemOf(typed.error) : null,
    stored: Old.state.couponCode, peekTotal: peek.total, peekDiscount: peek.discount, peekProblem: problemOf(peek.couponError),
  };
}
function runNew(bag, { delivery, code, member }) {
  const lines = bag.map((l) => ({ key: lineKey(l), productId: l.productId, sizeId: l.sizeId, shadeId: l.shadeId ?? undefined, qty: l.qty }));
  const t = newStore.computeTotals(lines, code ?? null, delivery, { member });
  return {
    lines: t.lines.map((l) => ({ lineTotal: l.lineTotal, payableUnits: l.payableUnits, lineCompareAt: l.lineCompareAt })),
    subtotal: t.subtotal, savings: t.savings, itemCount: t.itemCount, shipping: t.shipping, freeShippingGap: t.freeShippingGap,
    discount: t.discount, total: t.total, problem: problemOf(t.couponError), auto: t.couponAuto ? t.coupon.code : null,
  };
}

let checks = 0;
const failures = [];
function same(label, ctx, a, b) {
  checks += 1;
  if (JSON.stringify(a) !== JSON.stringify(b)) failures.push(`${label}: ${JSON.stringify(a)} != ${JSON.stringify(b)}  @ ${ctx}`);
}
const CORE = ['subtotal', 'savings', 'itemCount', 'shipping', 'freeShippingGap', 'discount', 'total'];
const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k]]));
const KNOWN = src.coupons.map((c) => c.code);

function compare(bag, opts) {
  const ctx = JSON.stringify({ bag: bag.map((l) => `${l.productId}/${l.sizeId}${l.shadeId ? '/' + l.shadeId : ''} x${l.qty}`), ...opts });
  const o = runOld(bag, opts), r = refTotals(bag, opts), n = runNew(bag, opts);
  same('OLD vs REF lines', ctx, o.lines, r.lines);
  same('OLD vs REF totals', ctx, pick(o, CORE), pick(r, CORE));
  same('OLD vs REF coupon outcome', ctx, o.problem, r.problem);
  same('OLD typed path vs override path', ctx, [o.total, o.discount, o.problem], [o.peekTotal, o.peekDiscount, o.peekProblem]);
  same('OLD stores the code only when accepted', ctx, o.stored, r.discount > 0 ? String(opts.code).trim().toUpperCase() : null);
  same('NEW vs REF lines', ctx, n.lines, r.lines);
  const known = opts.code != null && KNOWN.includes(String(opts.code).trim().toUpperCase());
  if (known) {
    same('OLD vs NEW totals (explicit code)', ctx, pick(o, CORE), pick(n, CORE));
    same('OLD vs NEW coupon outcome', ctx, o.problem, n.problem);
  } else if (opts.code == null) {
    same('OLD never applies a coupon by itself', ctx, o.discount, 0);
    same('OLD vs NEW before coupon', ctx, pick(o, ['subtotal', 'savings', 'itemCount', 'shipping', 'freeShippingGap']), pick(n, ['subtotal', 'savings', 'itemCount', 'shipping', 'freeShippingGap']));
    same('OLD total = NEW total + NEW automatic discount', ctx, o.total, bag.length ? Math.max(0, n.subtotal + n.shipping) : 0);
    if (n.auto) {
      const typed = runOld(bag, { ...opts, code: n.auto });
      same('typing NEW\'s automatic code into OLD gives NEW\'s total', ctx, [typed.total, typed.discount], [n.total, n.discount]);
    }
  }
  return { o, r, n };
}

// ——— 0. the generated data.js carries the same commerce data as the TypeScript source ————————————
same('product ids', 'data', Old.data.products.map((p) => p.id), src.products.map((p) => p.id));
for (const p of src.products) {
  const q = Old.product(p.id);
  same('sizes ' + p.id, 'data', q && q.sizes, p.sizes);
  same('promos ' + p.id, 'data', q && q.promos, p.promos);
  same('shades ' + p.id, 'data', q && q.shades.map((s) => s.id), (p.shades ?? []).map((s) => s.id));
}
same('coupons', 'data', Old.data.coupons, src.coupons);
same('delivery options', 'data', Old.data.deliveryOptions, src.deliveryOptions);
same('stores', 'data', Old.data.stores, src.stores);

// ——— 1. three named carts, printed ————————————————————————————————————————————————
const L = (productId, qty, sizeId, shadeId) => {
  const p = refProduct(productId);
  if (!p) throw new Error('unknown product ' + productId);
  return { productId, sizeId: sizeId ?? p.sizes[0].id, shadeId: shadeId ?? p.shades?.[0]?.id ?? null, qty };
};
const CARTS = [
  { name: 'A 買1送1（單數件）', bag: [L('hs-classic-2in1', 3), L('vaseline-lip-therapy', 2), L('listerine-teeth-gum', 1)] },
  { name: 'B 第2件5折（含四捨五入與色號）', bag: [L('cerave-moisturizing-cream', 3), L('maybelline-fitme-concealer', 2), L('dove-body-wash', 2)] },
  { name: 'C 一般商品＋大容量＋上限 10 件', bag: [L('bioderma-sensibio-h2o', 1, '500ml'), L('lrp-effaclar-gel', 1), L('maybelline-fitme-matte', 1), L('listerine-total-care', 10)] },
];
const DELIVERIES = ['home', 'pickup', 'express'];
const CODES = [null, 'W12', 'JCDD', 'FLASH120', 'CHONGI80', ' w12 ', 'NOPE'];
const money = (n) => '$' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
for (const cart of CARTS) {
  if (!quiet) {
    console.log('\n' + cart.name);
    for (const l of cart.bag) {
      const p = refProduct(l.productId), r = refLine(l), size = p.sizes.find((s) => s.id === l.sizeId);
      console.log(`  ${p.name} ${size.label} x${l.qty} @${money(size.price)} [${p.promos.filter((x) => x === 'bogo' || x === 'second50').join(',') || '-'}]  付 ${r.payableUnits} 件 = ${money(r.lineTotal)}`);
    }
    console.log('  delivery member code      | OLD sub ship disc total | REF total | NEW total (auto coupon)   | coupon outcome');
  }
  for (const delivery of DELIVERIES) for (const member of [false, true]) for (const code of CODES) {
    const { o, r, n } = compare(cart.bag, { delivery, code, member });
    if (!quiet) {
      console.log(
        `  ${delivery.padEnd(8)} ${member ? 'yes' : 'no '}    ${String(code === null ? '(none)' : JSON.stringify(code)).padEnd(10)}| ` +
        `${money(o.subtotal).padStart(6)} ${money(o.shipping).padStart(4)} ${('-' + money(o.discount)).padStart(5)} ${money(o.total).padStart(6)} | ` +
        `${money(r.total).padStart(6)}    | ${money(n.total).padStart(6)} ${(n.auto ? '(auto ' + n.auto + ' -' + money(n.discount) + ')' : '').padEnd(21)}| ${o.problem ?? (o.discount ? 'applied' : '')}`,
      );
    }
  }
}

// ——— 2. seeded random carts ——————————————————————————————————————————————————————
function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const rnd = mulberry32(20261210);
const int = (n) => Math.floor(rnd() * n);
const RANDOM_CARTS = 400;
for (let i = 0; i < RANDOM_CARTS; i++) {
  const bag = [], seen = new Set();
  const n = 1 + int(5);
  while (bag.length < n) {
    const p = src.products[int(src.products.length)];
    const size = p.sizes[int(p.sizes.length)];
    const shade = p.shades?.length ? p.shades[int(p.shades.length)].id : null;
    const line = { productId: p.id, sizeId: size.id, shadeId: shade, qty: 1 + int(10) };
    if (seen.has(lineKey(line))) continue;
    seen.add(lineKey(line));
    bag.push(line);
  }
  for (const delivery of DELIVERIES) for (const member of [false, true]) for (const code of CODES) compare(bag, { delivery, code, member });
}
// boundary carts: a subtotal exactly on, and one dollar either side of, every free-shipping and coupon threshold
const THRESHOLDS = [...new Set([...src.deliveryOptions.map((o) => o.freeOver), ...src.coupons.map((c) => c.minSpend)].filter(Boolean))].sort((a, b) => a - b);
const singles = src.products.flatMap((p) => p.sizes.map((sz) => ({ p, sz })));
function cartWithSubtotal(target, maxLines = 4, maxQty = 3) {
  // small exhaustive search: up to maxLines different lines, 1..maxQty units each
  const pickLines = (start, left, acc) => {
    const sum = acc.reduce((t, l) => t + refLine(l).lineTotal, 0);
    if (sum === target) return acc;
    if (sum > target || left === 0) return null;
    for (let i = start; i < singles.length; i++) for (let qty = 1; qty <= maxQty; qty++) {
      const { p, sz } = singles[i];
      const found = pickLines(i + 1, left - 1, [...acc, { productId: p.id, sizeId: sz.id, shadeId: p.shades?.[0]?.id ?? null, qty }]);
      if (found) return found;
    }
    return null;
  };
  return pickLines(0, maxLines, []);
}
let boundaryCarts = 0;
const boundaryMissing = [];
for (const T of THRESHOLDS) for (const target of [T - 1, T, T + 1]) {
  const bag = cartWithSubtotal(target) ?? cartWithSubtotal(target, 6, 10);   // widen the search before giving up
  if (!bag) { boundaryMissing.push(target); continue; }
  boundaryCarts += 1;
  for (const delivery of DELIVERIES) for (const member of [false, true]) for (const code of CODES) compare(bag, { delivery, code, member });
}
if (!quiet) {
  console.log('');
  console.log(`boundary carts on thresholds ${THRESHOLDS.join(', ')} (each at -1 / exact / +1): ${boundaryCarts} found` + (boundaryMissing.length ? `, no cart exists for subtotal ${boundaryMissing.join(', ')}` : ''));
}
// empty bag: nothing to ship, nothing to discount
for (const delivery of DELIVERIES) compare([], { delivery, code: null, member: false });
Old.reset();

console.log(`\n${CARTS.length} named carts + ${boundaryCarts} boundary carts + ${RANDOM_CARTS} random carts, ${checks} comparisons, ${failures.length} mismatches`);
if (failures.length) {
  console.log(failures.slice(0, 25).join('\n'));
  process.exit(1);
}
console.log('PASS — OLD pricing equals the NEW rules; the only difference is that OLD needs the coupon code typed.');
