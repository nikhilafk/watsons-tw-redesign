import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from 'react';

import { couponByCode, coupons, deliveryOptions } from '@/data/catalog';
import { productById } from '@/data/products';
import type { Concern, DeliveryMethod, Product, SizeOption, SkinType } from '@/data/types';
import { reportAction } from '@/lib/uxEvents';

// ——— Types ———————————————————————————————————————————————————————————

export type BagLine = { key: string; productId: string; sizeId: string; shadeId?: string; qty: number };

export type BeautyProfile = {
  skinType?: SkinType;
  concerns: Concern[];
  undertone?: 'cool' | 'neutral' | 'warm';
};

export type Member = { name: string; phone: string; since: string };

/** 寵i點數 ledger entry (simulated). */
export type PointsEntry = { id: string; label: string; delta: number; date: string };

/** Simulated 寵i rules for the prototype: earn 1 點 per NT$1; 300 點 = NT$1 折抵. */
export const POINTS_PER_DOLLAR = 1;
export const POINTS_PER_NT = 300;
export const VIP_THRESHOLD = 5000;
export const WELCOME_POINTS = 3000;

export type Review = { id: string; author: string; text: string; createdAt: string };

export type OrderStatus = 'placed' | 'packed' | 'out' | 'delivered';

export type Order = {
  id: string;
  createdAt: string;
  lines: (BagLine & { name: string; brand: string; unitPrice: number; payable: number; sizeLabel: string; shadeName?: string })[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  delivery: DeliveryMethod;
  storeId?: string;
  address?: string;
  recipient: string;
  phone: string;
  payment: 'card' | 'linepay' | 'cod';
  couponCode?: string;
  pointsUsed?: number;
  pointsDiscount?: number;
  pointsEarned?: number;
  savings?: number;
  status: OrderStatus;
};

type State = {
  hydrated: boolean;
  bag: BagLine[];
  wishlist: string[];
  recent: string[];
  profile: BeautyProfile | null;
  member: Member | null;
  couponCode: string | null;
  delivery: DeliveryMethod;
  pickupStoreId: string;
  orders: Order[];
  reminders: string[];
  reviews: Record<string, Review[]>;
  claimedCoupons: string[];
  usePoints: boolean;
  points: PointsEntry[];
  searchHistory: string[];
};

const initialState: State = {
  hydrated: false,
  bag: [],
  wishlist: [],
  recent: [],
  profile: null,
  member: null,
  couponCode: null,
  delivery: 'express',
  pickupStoreId: 'xinyi',
  orders: [],
  reminders: [],
  reviews: {},
  claimedCoupons: [],
  usePoints: false,
  points: [],
  searchHistory: [],
};

type Action =
  | { type: 'hydrate'; state: Partial<State> }
  | { type: 'bag/add'; productId: string; sizeId: string; shadeId?: string; qty?: number }
  | { type: 'bag/setQty'; key: string; qty: number }
  | { type: 'bag/remove'; key: string }
  | { type: 'bag/clear' }
  | { type: 'wishlist/toggle'; productId: string }
  | { type: 'recent/push'; productId: string }
  | { type: 'recent/clear' }
  | { type: 'profile/set'; profile: BeautyProfile | null }
  | { type: 'member/signIn'; member: Member }
  | { type: 'member/signOut' }
  | { type: 'coupon/apply'; code: string | null }
  | { type: 'delivery/set'; method: DeliveryMethod }
  | { type: 'pickup/set'; storeId: string }
  | { type: 'order/place'; order: Order }
  | { type: 'reminder/toggle'; id: string }
  | { type: 'review/add'; productId: string; review: Review }
  | { type: 'coupon/claim'; code: string }
  | { type: 'points/use'; on: boolean }
  | { type: 'search/remember'; q: string }
  | { type: 'search/clear' };

const lineKey = (productId: string, sizeId: string, shadeId?: string) => [productId, sizeId, shadeId ?? '-'].join('|');

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'hydrate':
      return { ...state, ...action.state, hydrated: true };
    case 'bag/add': {
      const key = lineKey(action.productId, action.sizeId, action.shadeId);
      const qty = action.qty ?? 1;
      const existing = state.bag.find((l) => l.key === key);
      const bag = existing
        ? state.bag.map((l) => (l.key === key ? { ...l, qty: Math.min(l.qty + qty, 10) } : l))
        : [...state.bag, { key, productId: action.productId, sizeId: action.sizeId, shadeId: action.shadeId, qty }];
      return { ...state, bag };
    }
    case 'bag/setQty':
      return {
        ...state,
        bag: action.qty <= 0 ? state.bag.filter((l) => l.key !== action.key) : state.bag.map((l) => (l.key === action.key ? { ...l, qty: Math.min(action.qty, 10) } : l)),
      };
    case 'bag/remove':
      return { ...state, bag: state.bag.filter((l) => l.key !== action.key) };
    case 'bag/clear':
      return { ...state, bag: [], couponCode: null };
    case 'wishlist/toggle':
      return {
        ...state,
        wishlist: state.wishlist.includes(action.productId)
          ? state.wishlist.filter((id) => id !== action.productId)
          : [action.productId, ...state.wishlist],
      };
    case 'recent/push':
      return { ...state, recent: [action.productId, ...state.recent.filter((id) => id !== action.productId)].slice(0, 12) };
    case 'recent/clear':
      return { ...state, recent: [] };
    case 'profile/set':
      return { ...state, profile: action.profile };
    case 'coupon/claim':
      return state.claimedCoupons.includes(action.code) ? state : { ...state, claimedCoupons: [...state.claimedCoupons, action.code] };
    case 'points/use':
      return { ...state, usePoints: action.on };
    case 'search/remember': {
      const q = action.q.trim();
      if (!q) return state;
      return { ...state, searchHistory: [q, ...state.searchHistory.filter((x) => x !== q)].slice(0, 10) };
    }
    case 'search/clear':
      return { ...state, searchHistory: [] };
    case 'member/signIn': {
      // Returning member (same phone) keeps their original "member since" date.
      const returning = state.member && state.member.phone === action.member.phone;
      const member = returning ? { ...action.member, since: state.member!.since } : action.member;
      const hasWelcome = state.points.some((p) => p.id === 'welcome');
      const points = hasWelcome
        ? state.points
        : [{ id: 'welcome', label: '新會員入會禮（示意）', delta: WELCOME_POINTS, date: action.member.since }, ...state.points];
      return { ...state, member, points };
    }
    case 'member/signOut':
      return { ...state, member: null };
    case 'coupon/apply':
      return { ...state, couponCode: action.code };
    case 'delivery/set':
      return { ...state, delivery: action.method };
    case 'pickup/set':
      return { ...state, pickupStoreId: action.storeId };
    case 'order/place': {
      const o = action.order;
      const entries: PointsEntry[] = [];
      if (o.pointsEarned) entries.push({ id: `earn-${o.id}`, label: `訂單 ${o.id} 消費累積`, delta: o.pointsEarned, date: o.createdAt });
      if (o.pointsUsed) entries.push({ id: `use-${o.id}`, label: `訂單 ${o.id} 點數折抵`, delta: -o.pointsUsed, date: o.createdAt });
      return { ...state, orders: [o, ...state.orders], bag: [], couponCode: null, usePoints: false, points: [...entries, ...state.points] };
    }
    case 'reminder/toggle':
      return {
        ...state,
        reminders: state.reminders.includes(action.id) ? state.reminders.filter((r) => r !== action.id) : [...state.reminders, action.id],
      };
    case 'review/add':
      return {
        ...state,
        reviews: { ...state.reviews, [action.productId]: [action.review, ...(state.reviews[action.productId] ?? [])] },
      };
    default:
      return state;
  }
}

// ——— Pricing ———————————————————————————————————————————————————————

export type PricedLine = BagLine & {
  product: Product;
  size: SizeOption;
  shadeName?: string;
  isBogo: boolean;
  isSecondHalf: boolean;
  /** Units actually charged — 買1送1 charges ⌈qty / 2⌉. */
  payableUnits: number;
  lineTotal: number;
  lineCompareAt: number;
};

export function priceLine(line: BagLine): PricedLine | null {
  const product = productById(line.productId);
  if (!product) return null;
  const size = product.sizes.find((s) => s.id === line.sizeId) ?? product.sizes[0];
  const isBogo = product.promos.includes('bogo');
  const isSecondHalf = !isBogo && product.promos.includes('second50');
  const payableUnits = isBogo ? Math.ceil(line.qty / 2) : line.qty;
  // 第2件5折: every second unit is half price.
  const halfUnits = isSecondHalf ? Math.floor(line.qty / 2) : 0;
  const lineTotal = Math.round(payableUnits * size.price - halfUnits * size.price * 0.5);
  return {
    ...line,
    product,
    size,
    shadeName: product.shades?.find((s) => s.id === line.shadeId)?.name,
    isBogo,
    isSecondHalf,
    payableUnits,
    lineTotal,
    lineCompareAt: line.qty * (size.compareAt ?? size.price),
  };
}

export function pointsBalance(points: PointsEntry[]) {
  return points.reduce((sum, p) => sum + p.delta, 0);
}

export function computeTotals(bag: BagLine[], couponCode: string | null, delivery: DeliveryMethod, opts?: { usePoints?: boolean; balance?: number; member?: boolean }) {
  const lines = bag.map(priceLine).filter((l): l is PricedLine => l !== null);
  const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const savings = lines.reduce((sum, l) => sum + (l.lineCompareAt - l.lineTotal), 0);
  const itemCount = lines.reduce((sum, l) => sum + l.qty, 0);

  // Offer intelligence: with no explicit choice the best eligible coupon is applied
  // automatically — shoppers never have to type a code. `couponCode` is a manual override.
  const allowed = (c: (typeof coupons)[number]) => (!c.expressOnly || delivery === 'express') && (!c.memberOnly || !!opts?.member);
  const eligible = (c: (typeof coupons)[number]) => subtotal >= c.minSpend && allowed(c);
  const manual = couponCode ? couponByCode(couponCode) : undefined;
  const best = lines.length ? [...coupons].filter(eligible).sort((a, b) => b.discount - a.discount)[0] : undefined;
  const coupon = manual ?? best;
  const couponAuto = !manual && !!best;
  let couponError: string | null = null;
  let discount = 0;
  if (coupon) {
    if (coupon.expressOnly && delivery !== 'express') couponError = '此券限閃電送 1 小時訂單';
    else if (coupon.memberOnly && !opts?.member) couponError = '此券限寵i會員使用';
    else if (subtotal < coupon.minSpend) couponError = `再買 NT$${formatNumber(coupon.minSpend - subtotal)} 即可使用`;
    else discount = coupon.discount;
  }
  // The next better coupon within reach — shown as a gentle nudge.
  const nextCoupon = lines.length
    ? [...coupons]
        .filter((c) => c.discount > discount && subtotal < c.minSpend && allowed(c))
        .sort((a, b) => a.minSpend - b.minSpend)
        .map((c) => ({ coupon: c, gap: c.minSpend - subtotal }))[0]
    : undefined;

  const option = deliveryOptions.find((d) => d.id === delivery)!;
  const shipping = lines.length === 0 ? 0 : option.freeOver > 0 && subtotal >= option.freeOver ? 0 : option.fee;
  const freeShippingGap = option.freeOver > 0 && subtotal < option.freeOver ? option.freeOver - subtotal : 0;

  const beforePoints = Math.max(0, subtotal - discount + shipping);
  const maxPointsDiscount = Math.floor((opts?.balance ?? 0) / POINTS_PER_NT);
  const pointsDiscount = opts?.usePoints ? Math.min(maxPointsDiscount, beforePoints) : 0;
  const pointsUsed = pointsDiscount * POINTS_PER_NT;
  const total = beforePoints - pointsDiscount;

  return {
    lines,
    subtotal,
    savings,
    itemCount,
    coupon,
    couponAuto,
    nextCoupon,
    couponError,
    discount,
    shipping,
    freeShippingGap,
    maxPointsDiscount,
    pointsDiscount,
    pointsUsed,
    pointsEarned: Math.floor(total * POINTS_PER_DOLLAR),
    total,
  };
}

export const formatNumber = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const formatPrice = (n: number) => `NT$${formatNumber(n)}`;

// ——— Provider ——————————————————————————————————————————————————————

const STORAGE_KEY = 'watsons.tw.v2';
const PERSISTED: (keyof State)[] = [
  'bag', 'wishlist', 'recent', 'profile', 'member', 'couponCode', 'delivery', 'pickupStoreId', 'orders',
  'reminders', 'reviews', 'claimedCoupons', 'usePoints', 'points', 'searchHistory',
];

type Ctx = { state: State; dispatch: React.Dispatch<Action> };
const StoreContext = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, baseDispatch] = useReducer(reducer, initialState);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Every action also goes to the usability-test hook (a no-op unless embedded in the testing kit).
  const dispatch = useCallback((action: Action) => {
    baseDispatch(action);
    reportAction(action);
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => dispatch({ type: 'hydrate', state: raw ? JSON.parse(raw) : {} }))
      .catch(() => dispatch({ type: 'hydrate', state: {} }));
  }, []);

  useEffect(() => {
    if (!state.hydrated) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      const snapshot = Object.fromEntries(PERSISTED.map((k) => [k, state[k]]));
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot)).catch(() => {});
    }, 250);
  }, [state]);

  const value = useMemo(() => ({ state, dispatch }), [state, dispatch]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside <StoreProvider>');
  return ctx;
}

export function useBag() {
  const { state, dispatch } = useStore();
  const balance = useMemo(() => pointsBalance(state.points), [state.points]);
  const totals = useMemo(
    () => computeTotals(state.bag, state.couponCode, state.delivery, { usePoints: state.usePoints, balance, member: !!state.member }),
    [state.bag, state.couponCode, state.delivery, state.usePoints, balance, state.member],
  );
  return { ...totals, couponCode: state.couponCode, delivery: state.delivery, usePoints: state.usePoints, pointsBalance: balance, dispatch };
}

export function useWishlist() {
  const { state, dispatch } = useStore();
  return {
    ids: state.wishlist,
    has: (id: string) => state.wishlist.includes(id),
    toggle: (id: string) => dispatch({ type: 'wishlist/toggle', productId: id }),
  };
}

/** Rank products against the saved beauty profile (skin type + concerns). */
export function scoreForProfile(product: Product, profile: BeautyProfile | null) {
  if (!profile) return 0;
  let score = 0;
  if (profile.skinType && product.skinTypes?.includes(profile.skinType)) score += 2;
  for (const c of profile.concerns) if (product.concerns?.includes(c)) score += 1;
  return score;
}

/** Membership tier from total spend (simulated rule). */
export function memberTier(orders: Order[]) {
  const spend = orders.reduce((sum, o) => sum + o.total, 0);
  const vip = spend >= VIP_THRESHOLD;
  return { spend, vip, name: vip ? '寵i VIP' : '寵i會員', toNext: Math.max(0, VIP_THRESHOLD - spend), progress: Math.min(1, spend / VIP_THRESHOLD) };
}

/** Unit price from a size label such as "453g" or "200ml" — the honest way to compare alternatives. */
export function unitPrice(price: number, label: string): { per: string; value: number } | null {
  const m = /(\d+(?:\.\d+)?)\s*(ml|g)/i.exec(label);
  if (!m) return null;
  const amount = parseFloat(m[1]);
  const unit = m[2].toLowerCase();
  if (!amount) return null;
  return amount >= 50 ? { per: `每 100${unit}`, value: Math.round((price / amount) * 100) } : { per: `每 1${unit}`, value: Math.round(price / amount) };
}

/** Plain-language explanation of a product's best mechanic, with the real arithmetic. */
export function offerFor(product: Product, price: number): { title: string; detail: string; qty: number } | null {
  if (product.promos.includes('bogo')) return { title: '買 1 送 1', detail: `放入 2 件只付 1 件，平均每件 $${formatNumber(price / 2)}`, qty: 2 };
  if (product.promos.includes('second50')) return { title: '第 2 件 5 折', detail: `買 2 件 $${formatNumber(price * 1.5)}，平均每件 $${formatNumber(price * 0.75)}`, qty: 2 };
  if (product.promos.includes('points')) return { title: '寵i 點數 5 倍', detail: `會員購買約得 ${formatNumber(price * 5)} 點（示意）`, qty: 1 };
  if (product.promos.includes('gift')) return { title: '滿額贈', detail: '指定商品滿 $1,500 送品牌好禮（示意）', qty: 1 };
  return null;
}
