import { couponByCode, coupons } from '@/data/catalog';
import type { Coupon, DeliveryMethod } from '@/data/types';
import { POINTS_PER_NT, formatNumber, type Order } from '@/store/store';

/**
 * Shared membership vocabulary (寵i會員 · 點數 · 優惠券 · 訂單捷徑).
 * Everything here is a prototype simulation — no real member account is involved.
 */

// ——— Member number ——————————————————————————————————————————————————————
/** EAN-13 check digit for a 12-digit body. */
function ean13Check(body: string) {
  const sum = body.split('').reduce((s, d, i) => s + Number(d) * (i % 2 ? 3 : 1), 0);
  return String((10 - (sum % 10)) % 10);
}

/** Simulated 13-digit 會員編號 derived from the phone number (stable per member). */
export function memberNumber(phone: string) {
  const digits = phone.replace(/\D/g, '').slice(-9).padStart(9, '0');
  const body = `288${digits}`; // 2xx = in-store / internal numbering range
  return body + ean13Check(body);
}

export const formatMemberNumber = (n: string) => `${n.slice(0, 1)} ${n.slice(1, 7)} ${n.slice(7)}`;

// ——— Dates ————————————————————————————————————————————————————————————
const pad = (n: number) => String(n).padStart(2, '0');
export const ymd = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`;
};
export const md = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}/${d.getDate()}`;
};
export const monthKey = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()} 年 ${d.getMonth() + 1} 月`;
};

// ——— Points ——————————————————————————————————————————————————————————
export const pointsToNT = (balance: number) => Math.floor(Math.max(0, balance) / POINTS_PER_NT);

// ——— Orders —————————————————————————————————————————————————————————
export type OrderBucket = 'unpaid' | 'processing' | 'shipping' | 'done';

export const orderBuckets: { id: OrderBucket; label: string; icon: 'wallet' | 'package' | 'truck' | 'check' }[] = [
  { id: 'unpaid', label: '待付款', icon: 'wallet' },
  { id: 'processing', label: '處理中', icon: 'package' },
  { id: 'shipping', label: '配送中', icon: 'truck' },
  { id: 'done', label: '已完成', icon: 'check' },
];

// Mirrors the simulated tracking offsets used on the order screens (minutes after placing).
const MIN = 60_000;
const DAY = 24 * 60 * MIN;
function stageOf(order: Order, now: number): 'placed' | 'packed' | 'out' | 'delivered' {
  const t = now - new Date(order.createdAt).getTime();
  const steps =
    order.delivery === 'pickup'
      ? [0, 3 * MIN, 60 * MIN, 60 * MIN + DAY]
      : order.delivery === 'home'
        ? [0, 30 * MIN, DAY, 2 * DAY]
        : [0, 3 * MIN, 15 * MIN, 60 * MIN];
  const names = ['placed', 'packed', 'out', 'delivered'] as const;
  let i = 0;
  steps.forEach((s, k) => {
    if (t >= s) i = k;
  });
  return names[i];
}

/** Exclusive bucket per order: 貨到付款 that hasn't arrived yet counts as 待付款. */
export function bucketOf(order: Order, now = Date.now()): OrderBucket {
  const stage = stageOf(order, now);
  if (stage === 'delivered') return 'done';
  if (order.payment === 'cod') return 'unpaid';
  return stage === 'out' ? 'shipping' : 'processing';
}

export function countBuckets(orders: Order[], now = Date.now()) {
  const counts: Record<OrderBucket, number> = { unpaid: 0, processing: 0, shipping: 0, done: 0 };
  for (const o of orders) counts[bucketOf(o, now)] += 1;
  return counts;
}

// ——— Coupons ————————————————————————————————————————————————————————
/** Codes already redeemed on past orders. */
export const usedCouponCodes = (orders: Order[]) =>
  [...new Set(orders.map((o) => o.couponCode?.toUpperCase()).filter((c): c is string => !!c))];

export type CouponView = Coupon & { claimed: boolean; used: boolean; applied: boolean; usedOn?: string };

export function couponViews(claimed: string[], orders: Order[], applied: string | null): CouponView[] {
  const used = usedCouponCodes(orders);
  const claimedUp = claimed.map((c) => c.toUpperCase());
  // Claimed codes that are no longer in the catalogue still resolve through couponByCode.
  const all = [...coupons, ...claimedUp.map((c) => couponByCode(c)).filter((c): c is Coupon => !!c && !coupons.includes(c))];
  return all.map((c) => {
    const code = c.code.toUpperCase();
    const order = orders.find((o) => o.couponCode?.toUpperCase() === code);
    return {
      ...c,
      claimed: claimedUp.includes(code),
      used: used.includes(code),
      applied: applied?.toUpperCase() === code,
      usedOn: order?.createdAt,
    };
  });
}

/** Days left until a coupon's "YYYY/MM/DD" expiry (end of day, local time). */
export function daysLeft(expires: string, now = new Date()) {
  const [y, m, d] = expires.split('/').map(Number);
  if (!y || !m || !d) return null;
  const end = new Date(y, m - 1, d, 23, 59, 59);
  return Math.ceil((end.getTime() - now.getTime()) / DAY);
}

// ——— Stores ——————————————————————————————————————————————————————————
/** "台北市信義區" → "台北市". */
export const cityOf = (district: string) => district.slice(0, 3);

/** Whether a store is open now, from its "10:00 – 22:00" hours string. */
export function isOpenNow(hours: string, now = new Date()) {
  const m = hours.match(/(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const mins = now.getHours() * 60 + now.getMinutes();
  const open = Number(m[1]) * 60 + Number(m[2]);
  const close = Number(m[3]) * 60 + Number(m[4]);
  return mins >= open && mins < close;
}

/** Phone shown as 0912 345 678. */
export const formatPhone = (p: string) => (/^09\d{8}$/.test(p) ? `${p.slice(0, 4)} ${p.slice(4, 7)} ${p.slice(7)}` : p);

const WEEK = ['日', '一', '二', '三', '四', '五', '六'];
/** Next 寵i會員日 (1st or 15th of the month) on or after today, e.g. "12/1（一）". */
export function nextChongiDay(now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = d.getDate();
  const target = day === 1 || day === 15 ? d : day < 15 ? new Date(d.getFullYear(), d.getMonth(), 15) : new Date(d.getFullYear(), d.getMonth() + 1, 1);
  const today = target.getTime() === d.getTime();
  return { today, label: `${target.getMonth() + 1}/${target.getDate()}（${WEEK[target.getDay()]}）` };
}

export const weekday = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `週${WEEK[d.getDay()]}`;
};

/** Open / closed in words, with the next change: 「營業中・22:00 打烊」「休息中・10:00 開門」. */
export function openStatus(hours: string, now = new Date()) {
  const m = hours.match(/(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const mins = now.getHours() * 60 + now.getMinutes();
  const open = Number(m[1]) * 60 + Number(m[2]);
  const close = Number(m[3]) * 60 + Number(m[4]);
  const opens = `${pad(Number(m[1]))}:${m[2]}`;
  const closes = `${pad(Number(m[3]))}:${m[4]}`;
  if (mins >= open && mins < close) return { open: true, label: '營業中', detail: `${closes} 打烊` };
  return { open: false, label: '休息中', detail: mins < open ? `${opens} 開門` : `明天 ${opens} 開門` };
}

// ——— Coupons against the live bag ————————————————————————————————————————
export type CouponLiveKind = 'applied' | 'ready' | 'express' | 'gap' | 'idle';
export type CouponLive = {
  coupon: Coupon;
  kind: CouponLiveKind;
  /** 已套用 / 再買 $X 可用 / 需選閃電送 … */
  label: string;
  gap: number;
  /** Bag subtotal as a share of the coupon's threshold (0–1). */
  progress: number;
  needsExpress: boolean;
};

type BagSnapshot = { coupon?: Coupon; discount: number; subtotal: number; itemCount: number; delivery: DeliveryMethod };

/** Where one coupon stands against the current bag — the bag applies the best one by itself. */
export function couponLive(c: Coupon, bag: BagSnapshot): CouponLive {
  const gap = Math.max(0, c.minSpend - bag.subtotal);
  const needsExpress = !!c.expressOnly && bag.delivery !== 'express';
  const base = { coupon: c, gap, needsExpress, progress: Math.min(1, bag.subtotal / c.minSpend) };
  if (bag.coupon?.code === c.code && bag.discount > 0) return { ...base, kind: 'applied', label: '已套用' };
  if (bag.itemCount === 0) return { ...base, kind: 'idle', label: `滿 $${formatNumber(c.minSpend)} 自動套用` };
  if (gap > 0) return { ...base, kind: 'gap', label: `再買 $${formatNumber(gap)} 可用` };
  if (needsExpress) return { ...base, kind: 'express', label: '需選閃電送' };
  return { ...base, kind: 'ready', label: '可用・已選折更多的一張' };
}

const LIVE_ORDER: Record<CouponLiveKind, number> = { applied: 0, ready: 1, express: 2, gap: 3, idle: 4 };
export const sortCouponLive = (list: CouponLive[]) =>
  [...list].sort((a, b) => LIVE_ORDER[a.kind] - LIVE_ORDER[b.kind] || (a.kind === 'gap' ? a.gap - b.gap : 0));

/** Coupons redeemed on past orders, newest first. */
export function usedCoupons(orders: Order[]) {
  return orders
    .filter((o) => !!o.couponCode && o.discount > 0)
    .map((o) => ({ order: o, coupon: couponByCode(o.couponCode!), saved: o.discount }))
    .sort((a, b) => new Date(b.order.createdAt).getTime() - new Date(a.order.createdAt).getTime());
}
