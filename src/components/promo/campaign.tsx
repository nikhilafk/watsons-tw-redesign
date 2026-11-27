/**
 * 活動頁 building blocks: the headline lockup, and the mechanic explained with real
 * arithmetic from a real product — priced by the same engine the bag uses, so the
 * numbers here are the numbers at checkout.
 */
import { StyleSheet, View } from 'react-native';

import { LedgerRow, LedgerTotal } from '@/components/buy/parts';
import { useToast } from '@/components/chrome';
import { ContactShadow, Press, ProductImage } from '@/components/primitives';
import { useProductSheet } from '@/components/product/ProductSheet';
import { T } from '@/components/T';
import { deliveryOptions, productsByIds } from '@/data/catalog';
import type { Campaign, Product } from '@/data/types';
import { haptic } from '@/lib/haptics';
import { POINTS_PER_NT, computeTotals, formatNumber, priceLine, unitPrice, useStore, type BagLine } from '@/store/store';
import { color, font, space, windowShape } from '@/theme';

import { mechanicOf, thresholdOf } from './schedule';

// ——— Copy ————————————————————————————————————————————————————————————
/** Coupons apply by themselves now — drop any sentence that still asks for a typed code. */
export const cleanCopy = (text: string) =>
  text
    .split('。')
    .filter((s) => s.trim() && !/代碼|輸入/.test(s))
    .map((s) => `${s}。`)
    .join('');

export const cleanRules = (c: Campaign) => {
  const kept = c.rules.filter((r) => !/代碼|輸入/.test(r));
  return kept.length < c.rules.length ? [...kept, '符合條件時，結帳自動套用折價券'] : kept;
};

// ——— Headline lockup ——————————————————————————————————————————————————
/** 「第2件5折」 set as 明體 words around Outfit Light numerals, like the 今日 hero. */
export function Lockup({ text, tone = color.onDark }: { text: string; tone?: string }) {
  const parts = text.split(/(\$?[\d,]+)/).filter((p) => p.trim());
  return (
    <View style={styles.lockup} accessibilityLabel={text} accessibilityRole="text">
      {parts.map((p, i) =>
        /\d/.test(p) ? (
          <T key={i} style={[styles.lockupNum, { color: tone }]}>
            {p}
          </T>
        ) : (
          <T key={i} variant="h1" color={tone}>
            {p.trim()}
          </T>
        ),
      )}
    </View>
  );
}

// ——— Mechanic, worked out ————————————————————————————————————————————————
type Row = { label: string; note?: string; value: string; strike?: string; tone?: string };
type Worked = {
  product: Product;
  title: string;
  rows: Row[];
  total: { label: string; value: number };
  foot: string;
  /** "帶 2 件" — puts exactly the worked example in the bag. */
  take?: { qty: number; label: string };
};

const single = (p: Product) => p.sizes.length === 1 && (p.shades?.length ?? 0) <= 1;
const line = (p: Product, qty: number): BagLine => ({ key: `${p.id}|${p.sizes[0].id}|-`, productId: p.id, sizeId: p.sizes[0].id, qty });
const $ = (n: number) => `$${formatNumber(n)}`;


function work(campaign: Campaign): Worked | null {
  const items = productsByIds(campaign.productIds);
  if (!items.length) return null;
  const mech = mechanicOf(campaign);

  if (mech === 'second50' || mech === 'bogo') {
    const pool = mech === 'second50' ? items.filter((p) => !p.promos.includes('bogo')) : items;
    const p = pool.find(single) ?? pool[0];
    const priced = p ? priceLine(line(p, 2)) : null;
    if (!p || !priced) return null;
    const price = p.sizes[0].price;
    const total = priced.lineTotal;
    const bogo = mech === 'bogo';
    return {
      product: p,
      title: bogo ? '買 1 送 1，怎麼算' : '第 2 件 5 折，怎麼算',
      rows: [
        { label: '第 1 件', value: $(price) },
        { label: '第 2 件', note: bogo ? '送你' : '5 折', value: $(total - price), strike: $(price), tone: color.red },
      ],
      total: { label: '2 件合計', value: total },
      foot: `平均每件 ${$(bogo ? price / 2 : price * 0.75)}，比分開買省 ${$(price * 2 - total)}。放進 2 件，結帳自動算好。`,
      take: { qty: 2, label: '帶 2 件' },
    };
  }

  if (mech === 'points') {
    const p = items.find(single) ?? items[0];
    const price = p.sizes[0].price;
    return {
      product: p,
      title: '點數 5 倍，值多少',
      rows: [
        { label: '平常', note: '消費 $1 得 1 點', value: `${formatNumber(price)} 點` },
        { label: '會員日', note: '5 倍', value: `${formatNumber(price * 5)} 點` },
      ],
      total: { label: '下次約可折', value: Math.floor((price * 5) / POINTS_PER_NT) },
      foot: `每 ${POINTS_PER_NT} 點折 $1（示意）。點數在訂單完成後入帳，結帳時一鍵折抵。`,
      take: { qty: 1, label: '放入購物袋' },
    };
  }

  if (mech === 'gift') {
    const threshold = thresholdOf(campaign) || 1500;
    const p = items.find(single) ?? items[0];
    const price = p.sizes[0].price;
    const qty = Math.max(1, Math.ceil(threshold / price));
    const rows: Row[] = Array.from({ length: Math.min(qty, 3) }, (_, i) => ({
      label: `第 ${i + 1} 件`,
      note: price * (i + 1) >= threshold ? '達標' : `還差 ${$(threshold - price * (i + 1))}`,
      value: $(price),
    }));
    return {
      product: p,
      title: `滿 ${$(threshold)}，要買幾件`,
      rows,
      total: { label: `${qty} 件合計`, value: price * qty },
      foot: `指定商品累計滿 ${$(threshold)}，品牌好禮隨訂單出貨（贈品為示意）。`,
      take: { qty, label: `帶 ${qty} 件` },
    };
  }

  // 閃電送 / 新品 / 網路限定: nothing to stack by hand — show what the bag applies by itself.
  const express = mech === 'code';
  const delivery = express ? ('express' as const) : ('pickup' as const);
  const sorted = express ? items.filter(single) : [...items.filter(single)].sort((a, b) => b.sizes[0].price - a.sizes[0].price);
  const picked: Product[] = [];
  for (const p of sorted) {
    picked.push(p);
    if (!express || picked.reduce((s, x) => s + x.sizes[0].price, 0) >= 1000 || picked.length === 2) break;
  }
  if (!picked.length) return null;
  const totals = computeTotals(
    picked.map((p) => line(p, 1)),
    null,
    delivery,
  );
  const option = deliveryOptions.find((d) => d.id === delivery)!;
  const rows: Row[] = picked.map((p) => ({ label: p.name, value: $(p.sizes[0].price) }));
  if (totals.discount > 0 && totals.coupon) rows.push({ label: `折價券「${totals.coupon.title}」`, note: '自動套用', value: `−${$(totals.discount)}`, tone: color.red });
  if (express) rows.push({ label: '閃電送運費', note: totals.shipping ? `滿 ${$(option.freeOver)} 免運` : '已達免運', value: totals.shipping ? $(totals.shipping) : '免運', strike: totals.shipping ? undefined : $(option.fee) });
  return {
    product: picked[0],
    title: express ? '一小時到，還自動折' : mech === 'new' ? '新品也能折' : '線上價，再自動折',
    rows,
    total: { label: express ? '送到家合計' : '門市取貨合計', value: totals.total },
    foot: totals.coupon
      ? `不用輸入代碼：符合「${totals.coupon.title}」，結帳時自動套用最划算的一張。`
      : '這個組合還沒到折價券門檻；再多帶一點，結帳時會自動套用最划算的一張。',
  };
}

/** The mechanic as a short ledger: a real product on its stage, each step priced, one total. */
export function MechanicLedger({ campaign }: { campaign: Campaign }) {
  const sheet = useProductSheet();
  const { dispatch } = useStore();
  const toast = useToast();
  const w = work(campaign);
  if (!w) return null;
  const p = w.product;
  const size = p.sizes[0];
  const unit = unitPrice(size.price, size.label);

  const take = () => {
    if (!w.take) return;
    if (!single(p)) return sheet.open(p.id, campaign.productIds);
    haptic.success();
    dispatch({ type: 'bag/add', productId: p.id, sizeId: size.id, qty: w.take.qty });
    toast.show({ title: `已放入 ${w.take.qty} 件`, body: p.name, image: p.image, action: { label: '看購物袋', href: '/bag' } });
  };

  return (
    <View>
      <T variant="h2" accessibilityRole="header">
        {w.title}
      </T>
      <Press onPress={() => sheet.open(p.id, campaign.productIds)} scaleTo={0.985} style={styles.example} accessibilityLabel={`以 ${p.name} 為例，${size.price} 元，查看商品`}>
        <View style={[styles.stage, windowShape(96, 0.36)]}>
          <ProductImage image={p.image} style={{ width: 66, height: 84 }} />
          <ContactShadow width={44} opacity={0.12} style={{ marginTop: -3 }} />
        </View>
        <View style={{ flex: 1 }}>
          <T variant="eyebrow">以這件為例</T>
          <T variant="label" numberOfLines={2} style={{ marginTop: 5 }}>
            {p.name}
          </T>
          <T variant="caption" style={{ marginTop: 2 }}>
            {size.label}・單件 {$(size.price)}
            {unit ? `・${unit.per} ${$(unit.value)}` : ''}
          </T>
        </View>
      </Press>

      <View style={styles.rows}>
        {w.rows.map((r) => (
          <LedgerRow key={r.label} label={r.label} note={r.note} value={r.value} strike={r.strike} tone={r.tone} />
        ))}
        <LedgerTotal label={w.total.label} value={w.total.value} />
      </View>

      <View style={styles.foot}>
        <T variant="bodyS" color={color.ink} style={{ flex: 1 }}>
          {w.foot}
        </T>
        {w.take ? (
          <Press onPress={take} scaleTo={0.94} style={styles.take} accessibilityLabel={`${w.take.label}：${p.name}`}>
            <T variant="labelS" color={color.onDark}>
              {w.take.label}
            </T>
          </Press>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  lockup: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 6 },
  lockupNum: { fontFamily: font.numLight, fontSize: 50, lineHeight: 54, letterSpacing: -0.5, fontVariant: ['tabular-nums', 'lining-nums'] },
  example: { flexDirection: 'row', alignItems: 'center', gap: space.lg, marginTop: space.lg },
  stage: { width: 96, height: 114, backgroundColor: color.stage, alignItems: 'center', justifyContent: 'center' },
  rows: { marginTop: space.lg, paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  foot: { flexDirection: 'row', alignItems: 'center', gap: space.lg, marginTop: space.lg },
  take: { height: 40, paddingHorizontal: 18, borderRadius: 20, backgroundColor: color.tealInk, justifyContent: 'center' },
});
