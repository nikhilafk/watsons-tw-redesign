/**
 * Browse helpers shared by 搜尋 / 商品列表 / 品牌:
 * accent-, case- and width-insensitive matching, sorting, filtering and small derived indexes.
 */
import { brandById, brands } from '@/data/brands';
import { campaignById, campaigns, categories, promoLabel } from '@/data/catalog';
import { needProducts, needs, type Need } from '@/data/needs';
import { lowestPrice, products } from '@/data/products';
import type { Brand, Campaign, CategoryId, Product, Promo, SkinType } from '@/data/types';
import { formatNumber, offerFor, unitPrice } from '@/store/store';

// ——— Folding ————————————————————————————————————————————————————————————
const MARKS = /[̀-ͯ]/g;

/** Canonicalise the ways shoppers type offer names: 買一送一, 買 1 送 1, 1+1, 第二件五折, 半價 … */
const ALIASES: [RegExp, string][] = [
  [/1\s*\+\s*1/g, '買1送1'],
  [/買\s*(一|1)/g, '買1'],
  [/送\s*(一|1)/g, '送1'],
  [/買1\s+送1/g, '買1送1'],
  [/第\s*(二|2)\s*件/g, '第2件'],
  [/(五|5)\s*折|半價/g, '5折'],
  [/第2件\s+5折/g, '第2件5折'],
  [/(五|5)\s*倍/g, '5倍'],
  [/一小時|1\s*小時/g, '1小時'],
];

const foldChunk = (s: string) => s.normalize('NFKD').replace(MARKS, '').toLowerCase();

/** Fold accents, full-width forms and case so "cerave", "CéraVe" and "ＣＥＲＡＶＥ" all meet. */
export function fold(s: string) {
  let out = foldChunk(s).replace(/\s+/g, ' ').trim();
  for (const [re, to] of ALIASES) out = out.replace(re, to);
  return out;
}

/** Fold while remembering which original character each folded character came from (for highlighting). */
function foldWithMap(s: string) {
  let out = '';
  const map: number[] = [];
  let offset = 0;
  for (const ch of s) {
    for (const c of foldChunk(ch)) {
      out += c;
      map.push(offset);
    }
    offset += ch.length;
  }
  return { out, map };
}

/** Range [start, end) of the first folded match of `q` inside `text`, in original string offsets. */
export function matchRange(text: string, q: string): [number, number] | null {
  const needle = fold(q);
  if (!needle) return null;
  const { out, map } = foldWithMap(text);
  const at = out.indexOf(needle);
  if (at < 0) return null;
  const start = map[at];
  const last = map[at + needle.length - 1];
  const end = last + ((text.codePointAt(last) ?? 0) > 0xffff ? 2 : 1);
  return [start, end];
}

// ——— Brand helpers ————————————————————————————————————————————————————
/** "CeraVe 適樂膚" → "適樂膚" (falls back to the full name). */
export const brandLocalName = (b: Brand) => b.name.match(/[㐀-鿿豈-﫿].*$/)?.[0].trim() ?? b.name;

export const productsOfBrand = (brandId: string) => products.filter((p) => p.brandId === brandId);

export const brandCount: Record<string, number> = products.reduce<Record<string, number>>((acc, p) => {
  acc[p.brandId] = (acc[p.brandId] ?? 0) + 1;
  return acc;
}, {});

/** Brands ordered by catalogue depth — a neutral proxy for 人氣 (no sales data is fabricated). */
export const brandsByDepth = [...brands].filter((b) => (brandCount[b.id] ?? 0) > 0).sort((a, b) => (brandCount[b.id] ?? 0) - (brandCount[a.id] ?? 0));

export function brandsOfCategory(category: CategoryId) {
  const counts = new Map<string, number>();
  for (const p of products) if (p.category === category) counts.set(p.brandId, (counts.get(p.brandId) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => brandById(id))
    .filter((b): b is Brand => !!b);
}

// ——— Offers ———————————————————————————————————————————————————————————
const DEAL_WEIGHT: Partial<Record<Promo, number>> = { bogo: 6, second50: 5, gift: 3, points: 2, online: 1 };
export const DEAL_PROMOS: Promo[] = ['bogo', 'second50', 'gift', 'points', 'online'];
export const dealScore = (p: Product) => p.promos.reduce((s, x) => s + (DEAL_WEIGHT[x] ?? 0), 0);
export const hasDeal = (p: Product) => p.promos.some((x) => DEAL_PROMOS.includes(x));

/** Display order for offer mechanics: the ones with arithmetic first. */
export const PROMO_ORDER: Promo[] = ['bogo', 'second50', 'points', 'gift', 'new', 'online', 'express'];

/** One plain sentence per mechanic (simulated rules keep their （示意） mark). */
export const PROMO_LINE: Record<Promo, string> = {
  bogo: '放入 2 件，只付 1 件',
  second50: '同品項第 2 件半價',
  points: '會員購買，點數 5 倍（示意）',
  gift: '指定商品滿 $1,500 送好禮（示意）',
  new: '本月新上架',
  online: '只在線上販售',
  express: '鄰近門市出貨，最快 1 小時到',
};

/** Extra words shoppers use for each mechanic, on top of its label. */
const PROMO_TERMS: Record<Promo, string[]> = {
  bogo: ['買1送1'],
  second50: ['第2件5折'],
  points: ['寵i點數5倍', '點數5倍', '點數加碼'],
  gift: ['滿額贈', '滿額好禮', '贈品'],
  new: ['新品', '新上架'],
  online: ['網路限定', '線上獨家'],
  express: ['閃電送', '閃電送1小時', '1小時到貨'],
};

/** Average price per piece once a multi-buy mechanic is applied (null when the mechanic has no arithmetic). */
export function averageWithOffer(p: Product): number | null {
  const price = p.sizes[0].price;
  if (p.promos.includes('bogo')) return price / 2;
  if (p.promos.includes('second50')) return price * 0.75;
  return null;
}

/** Offer in one line for lists: "買1送1・平均每件 $165". */
export function offerLine(p: Product): string | null {
  const offer = offerFor(p, p.sizes[0].price);
  if (!offer) return null;
  const avg = averageWithOffer(p);
  const title = offer.title.replace(/ /g, '');
  return avg !== null ? `${title}・平均每件 $${formatNumber(avg)}` : title;
}

const showcaseScore = (p: Product) => dealScore(p) + (p.promos.includes('new') ? 1.5 : 0);

/** A department's showcase products: strongest promos first, then new arrivals. */
export function hotProducts(category: CategoryId | 'all', n = 8) {
  const pool = category === 'all' ? products : products.filter((p) => p.category === category);
  return [...pool].sort((a, b) => showcaseScore(b) - showcaseScore(a)).slice(0, n);
}

// ——— Unit price ————————————————————————————————————————————————————————
/** Price per 1 ml / 1 g of the default size — comparable across pack sizes. Infinity when the label has no volume. */
export function unitValue(p: Product) {
  const size = p.sizes[0];
  const u = unitPrice(size.price, size.label);
  if (!u) return Infinity;
  return u.per.includes('100') ? u.value / 100 : u.value;
}

// ——— Sort & filter ————————————————————————————————————————————————————
export type SortKey = 'recommended' | 'unitAsc' | 'priceAsc' | 'priceDesc' | 'deals' | 'new';
export const SORTS: { key: SortKey; label: string; hint?: string }[] = [
  { key: 'recommended', label: '推薦' },
  { key: 'unitAsc', label: '單位價格低→高', hint: '換算成每 100ml／100g，不同容量也能比' },
  { key: 'priceAsc', label: '價格低→高' },
  { key: 'priceDesc', label: '價格高→低' },
  { key: 'deals', label: '優惠優先' },
  { key: 'new', label: '新品優先' },
];

export function sortProducts(list: Product[], key: SortKey) {
  const out = [...list];
  switch (key) {
    case 'new':
      return out.sort((a, b) => Number(b.promos.includes('new')) - Number(a.promos.includes('new')));
    case 'unitAsc':
      return out.sort((a, b) => {
        const ua = unitValue(a);
        const ub = unitValue(b);
        if (ua === ub) return lowestPrice(a) - lowestPrice(b);
        return ua < ub ? -1 : 1;
      });
    case 'priceAsc':
      return out.sort((a, b) => lowestPrice(a) - lowestPrice(b));
    case 'priceDesc':
      return out.sort((a, b) => lowestPrice(b) - lowestPrice(a));
    case 'deals':
      return out.sort((a, b) => dealScore(b) - dealScore(a));
    default:
      return out;
  }
}

export type PriceBand = { id: string; label: string; min: number; max: number };
export const PRICE_BANDS: PriceBand[] = [
  { id: 'u300', label: '$299 以下', min: 0, max: 299 },
  { id: '300', label: '$300–599', min: 300, max: 599 },
  { id: '600', label: '$600–999', min: 600, max: 999 },
  { id: '1000', label: '$1,000 以上', min: 1000, max: Infinity },
];

export type Filters = { promos: Promo[]; brands: string[]; prices: string[]; skin: SkinType[] };
export const EMPTY_FILTERS: Filters = { promos: [], brands: [], prices: [], skin: [] };
export const filterCount = (f: Filters) => f.promos.length + f.brands.length + f.prices.length + f.skin.length;

export function applyFilters(list: Product[], f: Filters) {
  return list.filter((p) => {
    if (f.promos.length && !f.promos.some((x) => p.promos.includes(x))) return false;
    if (f.brands.length && !f.brands.includes(p.brandId)) return false;
    if (f.prices.length) {
      const price = lowestPrice(p);
      if (!PRICE_BANDS.some((b) => f.prices.includes(b.id) && price >= b.min && price <= b.max)) return false;
    }
    if (f.skin.length && !f.skin.some((s) => p.skinTypes?.includes(s))) return false;
    return true;
  });
}

export function toggleIn<T>(arr: T[], v: T) {
  return arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];
}

// ——— Campaign pairing ————————————————————————————————————————————————
const PROMO_CAMPAIGN: Partial<Record<Promo, string>> = {
  bogo: 'bogo',
  second50: 'moisture-week',
  express: 'express',
  points: 'chongi-day',
  new: 'new-in',
  online: 'online-only',
  gift: 'gift',
};
export const campaignForPromo = (p: Promo) => {
  const id = PROMO_CAMPAIGN[p];
  return id ? campaignById(id) : undefined;
};

/** The campaign that covers most of the given products (falls back to the first campaign). */
export function campaignFor(list: Product[], promo?: Promo): Campaign {
  if (promo) {
    const c = campaignForPromo(promo);
    if (c) return c;
  }
  const ids = new Set(list.map((p) => p.id));
  let best = campaigns[0];
  let bestScore = -1;
  for (const c of campaigns) {
    const score = c.productIds.filter((id) => ids.has(id)).length;
    if (score > bestScore) {
      best = c;
      bestScore = score;
    }
  }
  return best;
}

export function campaignsForProducts(list: Product[]) {
  const ids = new Set(list.map((p) => p.id));
  return campaigns
    .map((c) => ({ c, n: c.productIds.filter((id) => ids.has(id)).length }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .map((x) => x.c);
}

// ——— Search ———————————————————————————————————————————————————————————
type Indexed = { product: Product; name: string; brand: string; sub: string; rest: string };

/** What each product is filed under in 課題: the concern's title and tagline, and the step it serves. */
const NEED_WORDS = new Map<string, string[]>();
for (const n of needs) {
  for (const step of n.steps) {
    for (const id of step.productIds) NEED_WORDS.set(id, [...(NEED_WORDS.get(id) ?? []), n.title, n.tagline, step.label]);
  }
}

const INDEX: Indexed[] = products.map((p) => {
  const b = brandById(p.brandId);
  const cat = categories.find((c) => c.id === p.category);
  const offers = p.promos.flatMap((x) => [promoLabel[x], ...PROMO_TERMS[x]]);
  return {
    product: p,
    name: fold(p.name),
    brand: fold(b ? `${b.name} ${b.nameEn}` : ''),
    sub: fold(p.subcategory),
    rest: [cat?.name ?? '', ...offers, ...(NEED_WORDS.get(p.id) ?? [])].map(fold).join(' | '),
  };
});

const BRAND_KEYS = brands
  .flatMap((b) => [fold(b.nameEn), fold(brandLocalName(b))])
  .filter((k) => k.length >= 2)
  .sort((a, b) => b.length - a.length);

/** Split "理膚寶水防曬" into ["理膚寶水", "防曬"] so brand + need queries work without spaces. */
function tokenize(q: string) {
  const out: string[] = [];
  // Also split where Chinese meets Latin letters: "卸妝cerave" → "卸妝 cerave".
  const spaced = fold(q).replace(/([㐀-鿿])(?=[a-z])|([a-z])(?=[㐀-鿿])/g, '$1$2 ');
  for (const raw of spaced.split(' ').filter(Boolean)) {
    let t = raw;
    for (const k of BRAND_KEYS) {
      if (t !== k && t.includes(k)) {
        out.push(k);
        t = t.replace(k, ' ');
      }
    }
    out.push(...t.split(' ').filter(Boolean));
  }
  return out;
}

export function searchProducts(q: string): Product[] {
  const tokens = tokenize(q);
  if (tokens.length === 0) return [];
  const hits: { p: Product; score: number; i: number }[] = [];
  INDEX.forEach((it, i) => {
    let score = 0;
    for (const t of tokens) {
      const s = it.name.startsWith(t) ? 5 : it.brand.includes(t) ? 4 : it.name.includes(t) ? 3 : it.sub.includes(t) ? 2 : it.rest.includes(t) ? 1 : 0;
      if (!s) return;
      score += s;
    }
    hits.push({ p: it.product, score, i });
  });
  return hits.sort((a, b) => b.score - a.score || a.i - b.i).map((h) => h.p);
}

/** When no product matches every keyword, rank products by how many keywords they match. */
export function searchRelated(q: string): Product[] {
  const tokens = tokenize(q);
  if (tokens.length < 2) return [];
  const hits: { p: Product; n: number; i: number }[] = [];
  INDEX.forEach((it, i) => {
    const n = tokens.filter((t) => it.name.includes(t) || it.brand.includes(t) || it.sub.includes(t) || it.rest.includes(t)).length;
    if (n) hits.push({ p: it.product, n, i });
  });
  return hits.sort((a, b) => b.n - a.n || a.i - b.i).map((h) => h.p);
}

/** One ASCII character ("1", "a") is too little to name a concern or an offer. */
const meaningful = (n: string) => n.length >= 2 || /[^\x00-\x7f]/.test(n);

/** 課題 whose title, tagline or steps answer the query ("乾癢", "痘痘", "敏感" …). */
export function needsMatching(q: string): Need[] {
  const n = fold(q);
  if (!n || !meaningful(n)) return [];
  return needs.filter((need) => {
    const title = fold(need.title);
    if (title.includes(n) || fold(need.tagline).includes(n)) return true;
    if (n.length < 2) return false;
    return n.includes(title) || need.steps.some((s) => fold(s.label).includes(n));
  });
}

/** Offer mechanics the query names ("買一送一", "第2件", "點數" …). */
export function promosMatching(q: string): Promo[] {
  const n = fold(q);
  if (!n || !meaningful(n)) return [];
  return PROMO_ORDER.filter((promo) => [promoLabel[promo], ...PROMO_TERMS[promo]].some((t) => fold(t).includes(n) || (n.length >= 3 && n.includes(fold(t)))));
}

/** Places a query can jump to directly — a concern, a brand, an offer or a shelf — ahead of the product results. */
export type Shortcut =
  | { kind: 'need'; key: string; label: string; need: Need; count: number }
  | { kind: 'brand'; key: string; label: string; brand: Brand; count: number }
  | { kind: 'promo'; key: string; label: string; promo: Promo; count: number }
  | { kind: 'category'; key: string; label: string; id: CategoryId; count: number }
  | { kind: 'sub'; key: string; label: string; id: CategoryId; sub: string; parent: string; count: number };

export function shortcuts(q: string, limit = 5): Shortcut[] {
  const n = fold(q);
  if (!n) return [];
  const out: Shortcut[] = [];
  for (const need of needsMatching(q).slice(0, 2)) out.push({ kind: 'need', key: `n-${need.id}`, label: need.title, need, count: needProducts(need).length });
  let brandHits = 0;
  for (const b of brandsByDepth) {
    if (brandHits >= 2) break;
    const keys = [fold(b.name), fold(b.nameEn), fold(brandLocalName(b))];
    if (keys.some((k) => k.includes(n)) || (n.length >= 2 && keys.slice(1).some((k) => k.length >= 2 && n.includes(k)))) {
      out.push({ kind: 'brand', key: `b-${b.id}`, label: b.name, brand: b, count: brandCount[b.id] ?? 0 });
      brandHits += 1;
    }
  }
  for (const promo of promosMatching(q).slice(0, 2)) out.push({ kind: 'promo', key: `p-${promo}`, label: promoLabel[promo], promo, count: products.filter((p) => p.promos.includes(promo)).length });
  for (const c of categories) {
    if (fold(c.name).includes(n)) out.push({ kind: 'category', key: `c-${c.id}`, label: c.name, id: c.id, count: products.filter((p) => p.category === c.id).length });
  }
  const subs = new Map<string, Shortcut>();
  for (const p of products) {
    const k = `${p.category}|${p.subcategory}`;
    if (subs.has(k) || !fold(p.subcategory).includes(n)) continue;
    const parent = categories.find((c) => c.id === p.category)?.name ?? '';
    const count = products.filter((x) => x.category === p.category && x.subcategory === p.subcategory).length;
    subs.set(k, { kind: 'sub', key: `s-${k}`, label: p.subcategory, id: p.category, sub: p.subcategory, parent, count });
  }
  out.push(...[...subs.values()].slice(0, 2));
  return out.slice(0, limit);
}

export const categoryName = (id: string) => categories.find((c) => c.id === id)?.name;
