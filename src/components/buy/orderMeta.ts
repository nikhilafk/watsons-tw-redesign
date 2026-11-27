import type { IconName } from '@/components/Icon';
import { brandById } from '@/data/brands';
import { deliveryOptions, stores } from '@/data/catalog';
import { productById } from '@/data/products';
import type { Coupon, DeliveryMethod, Store } from '@/data/types';
import { formatNumber, type Order, type OrderStatus, type PricedLine } from '@/store/store';

/**
 * Shared vocabulary for 結帳 → 訂單: labels, the plain-language list of what the offer
 * engine applied, coupon eligibility, ETA copy and the (simulated) tracking timeline.
 */

// ——— Payment & invoice ————————————————————————————————————————————————
/** 街口支付 isn't in the shared `Order['payment']` union — it rides along as extra JSON. */
export type PaymentId = Order['payment'] | 'jkopay';

export const paymentOptions: { id: PaymentId; title: string; detail: string; icon: IconName }[] = [
  { id: 'card', title: '信用卡', detail: 'VISA・Mastercard・JCB，一次付清', icon: 'card' },
  { id: 'linepay', title: 'LINE Pay', detail: '確認後跳轉 LINE Pay', icon: 'phone' },
  { id: 'jkopay', title: '街口支付', detail: '確認後跳轉街口支付', icon: 'wallet' },
  { id: 'cod', title: '貨到付款', detail: '收貨時付現', icon: 'package' },
];

export const paymentLabel = (p: PaymentId | string, delivery?: DeliveryMethod) =>
  p === 'cod' ? (delivery === 'pickup' ? '取貨付款' : '貨到付款') : (paymentOptions.find((o) => o.id === p)?.title ?? '');

export type InvoiceKind = 'mobile' | 'member' | 'company';
export type InvoiceInfo = { kind: InvoiceKind; carrier?: string; taxId?: string; title?: string };
export const invoiceLabel = (i?: InvoiceInfo) =>
  !i ? '電子發票' : i.kind === 'mobile' ? `手機條碼載具 ${i.carrier ?? ''}` : i.kind === 'member' ? '寵i 會員載具' : `統一編號 ${i.taxId ?? ''}`;

/** The order object we persist: shared `Order` plus 街口支付 + invoice (extra JSON fields are kept by the store). */
export type BuyOrder = Omit<Order, 'payment'> & { payment: PaymentId; invoice?: InvoiceInfo };
export const asBuyOrder = (o: Order) => o as unknown as BuyOrder;

// ——— Delivery ————————————————————————————————————————————————————————
export const deliveryIcon: Record<DeliveryMethod, IconName> = { express: 'bolt', pickup: 'store', home: 'truck' };
export const deliveryShort: Record<DeliveryMethod, string> = { express: '閃電送', pickup: '門市取貨', home: '宅配' };
export const deliveryOption = (d: DeliveryMethod) => deliveryOptions.find((o) => o.id === d)!;
export const deliveryLabel = (d: DeliveryMethod) => deliveryOption(d).title;
export const storeById = (id?: string): Store | undefined => stores.find((s) => s.id === id);

// ——— What the engine applied ——————————————————————————————————————————
export type AppliedRow = { key: string; label: string; note?: string; amount: number };

/**
 * The bag's automatic savings, one row per cause, so the summary adds up on screen:
 * 原價 − 特價 − 買1送1／第2件5折 = 小計 (`bag.subtotal`); the rows total `bag.savings`.
 */
export function appliedRows(lines: PricedLine[]): { gross: number; rows: AppliedRow[] } {
  const gross = lines.reduce((s, l) => s + l.lineCompareAt, 0);
  const rows: AppliedRow[] = [];
  const markdown = lines.reduce((s, l) => s + l.qty * ((l.size.compareAt ?? l.size.price) - l.size.price), 0);
  if (markdown > 0) rows.push({ key: 'markdown', label: '特價商品', note: '已是折後價', amount: markdown });
  lines.forEach((l) => {
    const off = l.qty * l.size.price - l.lineTotal;
    if (off <= 0) return;
    const brand = brandById(l.product.brandId)?.nameEn ?? '';
    rows.push({
      key: l.key,
      label: l.isBogo ? `${brand} 買 1 送 1` : `${brand} 第 2 件 5 折`,
      note: l.isBogo ? `${l.qty - l.payableUnits} 件免費` : `${Math.floor(l.qty / 2)} 件半價`,
      amount: off,
    });
  });
  return { gross, rows };
}

/** One more unit would unlock a multi-buy — worth saying before the shopper pays. */
export const oddMultiBuy = (lines: PricedLine[]) => lines.find((l) => (l.isBogo || l.isSecondHalf) && l.qty % 2 === 1);

// ——— Coupons ——————————————————————————————————————————————————————————
/** Mirrors the store's automatic rule, so the sheet never offers a coupon the bag would reject. */
export function couponStatus(c: Coupon, ctx: { subtotal: number; delivery: DeliveryMethod }): { ok: boolean; reason: string } {
  if (c.expressOnly && ctx.delivery !== 'express') return { ok: false, reason: '改選閃電送就能用' };
  if (ctx.subtotal < c.minSpend) return { ok: false, reason: `再買 $${formatNumber(c.minSpend - ctx.subtotal)} 就能用` };
  return { ok: true, reason: `這筆可折 $${formatNumber(c.discount)}` };
}

// ——— Dates ————————————————————————————————————————————————————————————
const pad = (n: number) => String(n).padStart(2, '0');
export const formatDate = (d: Date) => `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`;
export const formatDay = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`;
export const formatTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
/** "16:42" today, otherwise "11/27 16:42". */
export const formatWhen = (d: Date, now: Date) => (sameDay(d, now) ? formatTime(d) : `${formatDay(d)} ${formatTime(d)}`);
/** Phone shown as 0912-345-678. */
export const formatPhone = (p: string) => (/^09\d{8}$/.test(p) ? `${p.slice(0, 4)}-${p.slice(4, 7)}-${p.slice(7)}` : p);

/** Order number like W2611261642A7 (simulated). */
export function newOrderId(now = new Date()) {
  const s = `${String(now.getFullYear()).slice(2)}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}`;
  const tail = Math.floor(Math.random() * 1296)
    .toString(36)
    .toUpperCase()
    .padStart(2, '0');
  return `W${s}${tail}`;
}

// ——— Tracking timeline ————————————————————————————————————————————————
/*
 * DEMO SIMULATION — there is no order-status API in this prototype, so the current
 * tracking step is DERIVED from the minutes elapsed since `order.createdAt` using the
 * offsets below (the persisted `order.status` stays 'placed'). Replace `trackOrder()`
 * with the live status feed once a real order-status endpoint is connected.
 */
type StepDef = { status: OrderStatus; label: string; detail: string; at: number };
const DAY = 24 * 60;

function stepDefs(order: Pick<Order, 'delivery' | 'storeId'>): StepDef[] {
  const store = storeById(order.storeId);
  if (order.delivery === 'pickup') {
    const ready = store?.expressReady === false ? DAY : 60;
    return [
      { status: 'placed', label: '訂單成立', detail: '已收到你的訂單', at: 0 },
      { status: 'packed', label: '門市備貨中', detail: `${store?.name ?? '門市'}正在為你包裝`, at: 3 },
      { status: 'out', label: '可以取貨', detail: '到櫃檯出示訂單編號', at: ready },
      { status: 'delivered', label: '已取貨', detail: '取貨完成，謝謝你', at: ready + DAY },
    ];
  }
  if (order.delivery === 'home') {
    return [
      { status: 'placed', label: '訂單成立', detail: '已收到你的訂單', at: 0 },
      { status: 'packed', label: '備貨中', detail: '物流中心揀貨、包裝', at: 30 },
      { status: 'out', label: '配送中', detail: '包裹已交給宅配人員', at: DAY },
      { status: 'delivered', label: '已送達', detail: '包裹已送到收件地址', at: 2 * DAY },
    ];
  }
  return [
    { status: 'placed', label: '訂單成立', detail: '已收到你的訂單', at: 0 },
    { status: 'packed', label: '門市揀貨中', detail: '鄰近門市正在為你包裝', at: 3 },
    { status: 'out', label: '外送中', detail: '外送夥伴已取件，正在路上', at: 15 },
    { status: 'delivered', label: '已送達', detail: '送到了，祝你用得愉快', at: 60 },
  ];
}

export type TrackStep = StepDef & { time: Date; state: 'done' | 'current' | 'upcoming' };

export function trackOrder(order: Pick<Order, 'delivery' | 'storeId' | 'createdAt'>, now: Date = new Date()) {
  const created = new Date(order.createdAt);
  const elapsed = Math.max(0, (now.getTime() - created.getTime()) / 60000);
  const defs = stepDefs(order);
  let current = 0;
  defs.forEach((d, i) => {
    if (elapsed >= d.at) current = i;
  });
  const last = defs.length - 1;
  const steps: TrackStep[] = defs.map((d, i) => ({
    ...d,
    time: new Date(created.getTime() + d.at * 60000),
    state: i < current || (i === current && i === last) ? 'done' : i === current ? 'current' : 'upcoming',
  }));
  return { steps, current, complete: current === last, status: defs[current].status, label: defs[current].label, elapsed };
}

export type OrderBucket = 'processing' | 'shipping' | 'done';
export const bucketOf = (s: OrderStatus): OrderBucket => (s === 'delivered' ? 'done' : s === 'out' ? 'shipping' : 'processing');

/** Headline ETA copy by delivery method. */
export function etaCopy(order: Pick<Order, 'delivery' | 'storeId' | 'createdAt'>, now: Date = new Date()) {
  const created = new Date(order.createdAt);
  const { complete, steps } = trackOrder(order, now);
  const store = storeById(order.storeId);
  if (order.delivery === 'pickup') {
    if (complete) return { title: `已在${store?.name ?? '門市'}取貨`, detail: `取貨時間 ${formatWhen(steps[3].time, now)}` };
    if (store?.expressReady === false) return { title: '約 1 個工作天後可取貨', detail: `${store.name}・需調貨・營業 ${store.hours}` };
    return { title: `${formatWhen(steps[2].time, now)} 起可取貨`, detail: `${store?.name ?? '門市'}・營業 ${store?.hours ?? ''}` };
  }
  if (order.delivery === 'home') {
    if (complete) return { title: '包裹已送達', detail: `送達時間 ${formatWhen(steps[3].time, now)}` };
    return { title: '預計 2–3 個工作天送達', detail: `${formatDate(created)} 成立・宅配到府` };
  }
  if (complete) return { title: '已送達', detail: `送達時間 ${formatWhen(steps[3].time, now)}` };
  return { title: `預計 ${formatWhen(new Date(created.getTime() + 60 * 60000), now)} 前送達`, detail: '閃電送 1 小時・由鄰近門市出貨' };
}

/** Savings for orders placed before `savings` was persisted. */
export function orderSavings(order: Order) {
  if (typeof order.savings === 'number') return order.savings;
  return (
    order.discount +
    order.lines.reduce((sum, l) => {
      const size = productById(l.productId)?.sizes.find((s) => s.id === l.sizeId);
      const compare = size?.compareAt ?? l.unitPrice;
      return sum + Math.max(0, l.qty * compare - l.payable);
    }, 0)
  );
}
