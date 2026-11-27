"""One-off migration of src/store/store.tsx to the Watsons TW redesign (points, coupons, 第2件5折)."""
p = 'src/store/store.tsx'
s = open(p, encoding='utf-8').read()


def rep(a, b, count=1):
    global s
    assert a in s, a[:80]
    s = s.replace(a, b, count)


rep("""export type Member = { name: string; phone: string; since: string };""", """export type Member = { name: string; phone: string; since: string };

/** 寵i點數 ledger entry (simulated). */
export type PointsEntry = { id: string; label: string; delta: number; date: string };

/** Simulated 寵i rules for the prototype: earn 1 點 per NT$1; 300 點 = NT$1 折抵. */
export const POINTS_PER_DOLLAR = 1;
export const POINTS_PER_NT = 300;
export const VIP_THRESHOLD = 5000;
export const WELCOME_POINTS = 3000;""")

rep("""  payment: 'card' | 'linepay' | 'cod';
  couponCode?: string;
  status: OrderStatus;
};""", """  payment: 'card' | 'linepay' | 'cod';
  couponCode?: string;
  pointsUsed?: number;
  pointsDiscount?: number;
  pointsEarned?: number;
  savings?: number;
  status: OrderStatus;
};""")

rep("""  reminders: string[];
  reviews: Record<string, Review[]>;
};

const initialState""", """  reminders: string[];
  reviews: Record<string, Review[]>;
  claimedCoupons: string[];
  usePoints: boolean;
  points: PointsEntry[];
  searchHistory: string[];
};

const initialState""")

rep("""  reminders: [],
  reviews: {},
};""", """  reminders: [],
  reviews: {},
  claimedCoupons: [],
  usePoints: false,
  points: [],
  searchHistory: [],
};""")

rep("""  | { type: 'review/add'; productId: string; review: Review };""", """  | { type: 'review/add'; productId: string; review: Review }
  | { type: 'coupon/claim'; code: string }
  | { type: 'points/use'; on: boolean }
  | { type: 'search/remember'; q: string }
  | { type: 'search/clear' };""")

# sign-in: replace whole case
i = s.index("    case 'member/signIn':")
j = s.index("    case 'member/signOut':")
s = s[:i] + """    case 'coupon/claim':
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
""" + s[j:]

i = s.index("    case 'order/place':")
j = s.index("    case 'reminder/toggle':")
s = s[:i] + """    case 'order/place': {
      const o = action.order;
      const entries: PointsEntry[] = [];
      if (o.pointsEarned) entries.push({ id: `earn-${o.id}`, label: `訂單 ${o.id} 消費累積`, delta: o.pointsEarned, date: o.createdAt });
      if (o.pointsUsed) entries.push({ id: `use-${o.id}`, label: `訂單 ${o.id} 點數折抵`, delta: -o.pointsUsed, date: o.createdAt });
      return { ...state, orders: [o, ...state.orders], bag: [], couponCode: null, usePoints: false, points: [...entries, ...state.points] };
    }
""" + s[j:]

i = s.index("export function priceLine")
j = s.index("export function computeTotals")
s = s[:i] + """export function priceLine(line: BagLine): PricedLine | null {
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

""" + s[j:]

rep("""  isBogo: boolean;
  /** Units actually charged""", """  isBogo: boolean;
  isSecondHalf: boolean;
  /** Units actually charged""")

rep("""export function computeTotals(bag: BagLine[], couponCode: string | null, delivery: DeliveryMethod) {""",
    """export function computeTotals(bag: BagLine[], couponCode: string | null, delivery: DeliveryMethod, opts?: { usePoints?: boolean; balance?: number }) {""")

rep("""    freeShippingGap,
    total: Math.max(0, subtotal - discount + shipping),
  };""", """    freeShippingGap,
    maxPointsDiscount,
    pointsDiscount,
    pointsUsed,
    pointsEarned: Math.floor(total * POINTS_PER_DOLLAR),
    total,
  };""")
rep("""  return {
    lines,
    subtotal,""", """  const beforePoints = Math.max(0, subtotal - discount + shipping);
  const maxPointsDiscount = Math.floor((opts?.balance ?? 0) / POINTS_PER_NT);
  const pointsDiscount = opts?.usePoints ? Math.min(maxPointsDiscount, beforePoints) : 0;
  const pointsUsed = pointsDiscount * POINTS_PER_NT;
  const total = beforePoints - pointsDiscount;

  return {
    lines,
    subtotal,""")

rep("""  const totals = useMemo(() => computeTotals(state.bag, state.couponCode, state.delivery), [state.bag, state.couponCode, state.delivery]);
  return { ...totals, couponCode: state.couponCode, delivery: state.delivery, dispatch };""",
    """  const balance = useMemo(() => pointsBalance(state.points), [state.points]);
  const totals = useMemo(
    () => computeTotals(state.bag, state.couponCode, state.delivery, { usePoints: state.usePoints, balance }),
    [state.bag, state.couponCode, state.delivery, state.usePoints, balance],
  );
  return { ...totals, couponCode: state.couponCode, delivery: state.delivery, usePoints: state.usePoints, pointsBalance: balance, dispatch };""")

i = s.index("const STORAGE_KEY")
j = s.index("type Ctx = ")
s = s[:i] + """const STORAGE_KEY = 'watsons.tw.v2';
const PERSISTED: (keyof State)[] = [
  'bag', 'wishlist', 'recent', 'profile', 'member', 'couponCode', 'delivery', 'pickupStoreId', 'orders',
  'reminders', 'reviews', 'claimedCoupons', 'usePoints', 'points', 'searchHistory',
];

""" + s[j:]

i = s.index("/** Rank products against the saved beauty profile")
s = s[:i] + """/** Rank products against the saved beauty profile (skin type + concerns). */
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
"""

rep("""  undertone?: 'cool' | 'neutral' | 'warm';
  scentFamily?: 'musk' | 'floral' | 'woody';
};""", """  undertone?: 'cool' | 'neutral' | 'warm';
};""")

open(p, 'w', encoding='utf-8').write(s)
print('store patched')
