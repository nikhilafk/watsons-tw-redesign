import { router, type Href } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/Icon';
import { EmptyState, Press, ProductImage, Stepper } from '@/components/primitives';
import { useProductSheet } from '@/components/product/ProductSheet';
import { T } from '@/components/T';
import { brandById } from '@/data/brands';
import { deliveryOptions, stores } from '@/data/catalog';
import { illustrations } from '@/data/illustrations';
import { products } from '@/data/products';
import type { DeliveryMethod } from '@/data/types';
import { haptic } from '@/lib/haptics';
import { POINTS_PER_NT, formatNumber, useBag, useStore, type BagLine } from '@/store/store';
import { color, font, motion, radius, space, windowShape } from '@/theme';

const DELIVERY_ICON: Record<DeliveryMethod, IconName> = { express: 'bolt', pickup: 'store', home: 'truck' };
const DELIVERY_SHORT: Record<DeliveryMethod, string> = { express: '閃電送', pickup: '門市取貨', home: '宅配' };

/**
 * 購物袋 — opens as a sheet from anywhere. Its first statement is what the app already did
 * for the shopper: which offers were applied, what they saved, and the next step worth taking.
 */
export default function Bag() {
  const insets = useSafeAreaInsets();
  const bag = useBag();
  const { state, dispatch } = useStore();
  const sheet = useProductSheet();
  const [undo, setUndo] = useState<BagLine | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const store = stores.find((s) => s.id === state.pickupStoreId);
  const saved = bag.savings + bag.discount + bag.pointsDiscount;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/' as Href));

  const remove = (line: BagLine) => {
    dispatch({ type: 'bag/remove', key: line.key });
    haptic.select();
    setUndo(line);
    if (undoTimer.current) clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setUndo(null), 5000);
  };

  // Everything the engine applied, in plain words.
  const applied: string[] = [];
  bag.lines.forEach((l) => {
    if (l.isBogo && l.qty >= 2) applied.push(`${brandById(l.product.brandId)?.nameEn ?? ''} 買 1 送 1，${Math.floor(l.qty / 2)} 件免費`);
    if (l.isSecondHalf && l.qty >= 2) applied.push(`${brandById(l.product.brandId)?.nameEn ?? ''} 第 2 件 5 折`);
  });
  if (bag.discount > 0 && bag.coupon) applied.push(`折價券「${bag.coupon.title}」${bag.couponAuto ? '（自動挑選）' : ''}`);
  if (bag.shipping === 0 && bag.itemCount > 0) applied.push(`${DELIVERY_SHORT[bag.delivery]}免運`);

  // The single most useful next step.
  const hint = bag.lines.find((l) => (l.isBogo || l.isSecondHalf) && l.qty % 2 === 1);
  const nudge = hint
    ? { text: `${hint.product.name} 再加 1 件，${hint.isBogo ? '第 2 件免費' : '第 2 件 5 折'}`, action: () => dispatch({ type: 'bag/setQty', key: hint.key, qty: hint.qty + 1 }), label: '加 1 件' }
    : bag.nextCoupon
      ? { text: `再買 $${formatNumber(bag.nextCoupon.gap)}，可改用「${bag.nextCoupon.coupon.title}」`, action: close, label: '去逛逛' }
      : bag.freeShippingGap > 0
        ? { text: `再買 $${formatNumber(bag.freeShippingGap)} 享${DELIVERY_SHORT[bag.delivery]}免運`, action: close, label: '去逛逛' }
        : null;

  const fillers = products.filter((p) => !bag.lines.some((l) => l.productId === p.id) && p.sizes[0].price <= 260 && p.sizes.length === 1 && !p.shades).slice(0, 6);

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 10) + 6 }]}>
        <View style={styles.grabber} />
        <View style={styles.headerRow}>
          <T variant="h1">購物袋</T>
          {bag.itemCount ? (
            <T variant="latin" color={color.ink2} style={{ marginLeft: 8 }}>
              {bag.itemCount}
            </T>
          ) : null}
          <View style={{ flex: 1 }} />
          <Press onPress={close} style={styles.close} accessibilityLabel="關閉購物袋">
            <Icon name="close" size={22} />
          </Press>
        </View>
      </View>

      {bag.itemCount === 0 && !undo ? (
        <EmptyState illustration={illustrations.emptyCart} title="購物袋是空的" body="從一個課題開始，我們把步驟和商品排好。" action="看看課題" onAction={() => router.replace('/needs' as Href)} style={{ marginTop: 40 }} />
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 150 + insets.bottom }}>
          {/* What we already did for you */}
          {bag.itemCount > 0 ? (
            <View style={styles.statement}>
              <T variant="eyebrow" color={color.onDark2}>
                這樣買最划算
              </T>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 6 }}>
                <T variant="labelS" color={color.onDark2}>
                  已為你省下
                </T>
                <T variant="figure" color={color.onDark} style={{ fontSize: 46, lineHeight: 50 }}>
                  ${formatNumber(saved)}
                </T>
              </View>
              {applied.length ? (
                <View style={{ marginTop: 8, gap: 5 }}>
                  {applied.map((a) => (
                    <View key={a} style={styles.appliedRow}>
                      <Icon name="check" size={13} color={color.gold} strokeWidth={2.2} />
                      <T variant="bodyS" color={color.onDark} style={{ flex: 1 }}>
                        {a}
                      </T>
                    </View>
                  ))}
                </View>
              ) : (
                <T variant="bodyS" color={color.onDark2} style={{ marginTop: 6 }}>
                  目前沒有可套用的優惠，下面有一個建議。
                </T>
              )}
              {nudge ? (
                <View style={styles.nudge}>
                  <T variant="bodyS" color={color.onDark} style={{ flex: 1 }}>
                    {nudge.text}
                  </T>
                  <Press onPress={nudge.action} haptics scaleTo={0.94} style={styles.nudgeBtn} accessibilityLabel={nudge.label}>
                    <T variant="labelS" color={color.tealInk}>
                      {nudge.label}
                    </T>
                  </Press>
                </View>
              ) : null}
            </View>
          ) : null}

          {/* Lines */}
          <View style={{ paddingHorizontal: space.gutter, marginTop: space.lg }}>
            {bag.lines.map((l, i) => (
              <Animated.View key={l.key} layout={LinearTransition.duration(motion.base)} exiting={FadeOut.duration(motion.fast)} style={[styles.line, i > 0 && styles.rule]}>
                <Press onPress={() => sheet.open(l.productId, bag.lines.map((x) => x.productId))} scaleTo={0.97} accessibilityLabel={`查看 ${l.product.name}`}>
                  <View style={[styles.lineStage, windowShape(78, 0.34)]}>
                    <ProductImage image={l.product.image} style={{ width: 52, height: 66 }} />
                  </View>
                </Press>
                <View style={{ flex: 1 }}>
                  <T variant="caption" color={color.ink2} style={styles.brand}>
                    {brandById(l.product.brandId)?.nameEn}
                  </T>
                  <T variant="name" numberOfLines={2}>
                    {l.product.name}
                  </T>
                  <T variant="caption" style={{ marginTop: 1 }}>
                    {l.size.label}
                    {l.shadeName ? `・${l.shadeName}` : ''}
                  </T>
                  <View style={styles.lineFoot}>
                    <Stepper value={l.qty} onChange={(v) => (v <= 0 ? remove(l) : dispatch({ type: 'bag/setQty', key: l.key, qty: v }))} compact />
                    <View style={{ flex: 1 }} />
                    <View style={{ alignItems: 'flex-end' }}>
                      {l.lineCompareAt > l.lineTotal ? (
                        <T variant="caption" style={{ textDecorationLine: 'line-through', fontFamily: font.num }}>
                          ${formatNumber(l.lineCompareAt)}
                        </T>
                      ) : null}
                      <T variant="price" color={l.lineCompareAt > l.lineTotal ? color.red : color.ink}>
                        ${formatNumber(l.lineTotal)}
                      </T>
                    </View>
                  </View>
                </View>
                <Press onPress={() => remove(l)} style={styles.remove} accessibilityLabel={`移除 ${l.product.name}`}>
                  <Icon name="close" size={15} color={color.muted} />
                </Press>
              </Animated.View>
            ))}
            {undo ? (
              <Animated.View entering={FadeIn.duration(motion.base)} exiting={FadeOut.duration(motion.fast)} style={styles.undo}>
                <T variant="bodyS" style={{ flex: 1 }}>
                  已移除一件商品
                </T>
                <Press
                  onPress={() => {
                    dispatch({ type: 'bag/add', productId: undo.productId, sizeId: undo.sizeId, shadeId: undo.shadeId, qty: undo.qty });
                    setUndo(null);
                  }}
                  style={{ minHeight: 32, justifyContent: 'center' }}
                  accessibilityLabel="復原">
                  <T variant="labelS" color={color.tealDeep}>
                    復原
                  </T>
                </Press>
              </Animated.View>
            ) : null}
          </View>

          {bag.itemCount > 0 ? (
            <>
              {/* How it gets to you */}
              <View style={styles.section}>
                <T variant="eyebrow">怎麼拿</T>
                <View style={styles.delivery} accessibilityRole="radiogroup">
                  {deliveryOptions.map((d) => {
                    const on = bag.delivery === d.id;
                    const free = d.fee === 0 || (d.freeOver > 0 && bag.subtotal >= d.freeOver);
                    return (
                      <Press key={d.id} onPress={() => dispatch({ type: 'delivery/set', method: d.id })} haptics scaleTo={0.96} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={`${d.title}，${free ? '免運' : `運費 ${d.fee} 元`}`} style={[styles.deliveryItem, on && styles.deliveryOn]}>
                        <Icon name={DELIVERY_ICON[d.id]} size={18} color={on ? color.onDark : color.ink} strokeWidth={1.6} />
                        <T variant="labelS" color={on ? color.onDark : color.ink} style={{ marginTop: 6 }}>
                          {DELIVERY_SHORT[d.id]}
                        </T>
                        <T variant="caption" color={on ? color.onDark2 : color.muted}>
                          {free ? '免運' : `$${d.fee}`}
                        </T>
                      </Press>
                    );
                  })}
                </View>
                <T variant="caption" style={{ marginTop: 8 }}>
                  {bag.delivery === 'pickup' ? `取貨門市：${store?.name ?? ''}・1 小時後可取` : deliveryOptions.find((d) => d.id === bag.delivery)?.detail}
                </T>
              </View>

              {/* Points */}
              <View style={[styles.section, styles.points]}>
                <View style={{ flex: 1 }}>
                  <T variant="label">用寵i 點數折抵</T>
                  <T variant="caption">
                    {state.member ? `${formatNumber(bag.pointsBalance)} 點・最多折 $${bag.maxPointsDiscount}（每 ${POINTS_PER_NT} 點折 $1，示意）` : '登入寵i會員後可使用'}
                  </T>
                </View>
                {state.member ? (
                  <Switch
                    value={bag.usePoints}
                    onValueChange={(v) => {
                      haptic.select();
                      dispatch({ type: 'points/use', on: v });
                    }}
                    disabled={bag.maxPointsDiscount === 0}
                    trackColor={{ true: color.tealDeep, false: color.lineStrong }}
                    thumbColor={color.white}
                    accessibilityLabel="使用寵i點數折抵"
                  />
                ) : (
                  <Press onPress={() => router.push('/pass' as Href)} style={styles.signIn} accessibilityLabel="登入寵i會員">
                    <T variant="labelS" color={color.tealDeep}>
                      登入
                    </T>
                  </Press>
                )}
              </View>

              {/* Summary */}
              <View style={styles.section}>
                {(
                  [
                    ['商品小計', `$${formatNumber(bag.subtotal + bag.savings)}`],
                    bag.savings > 0 ? ['活動折抵', `−$${formatNumber(bag.savings)}`] : null,
                    bag.discount > 0 ? [`折價券 ${bag.coupon?.code ?? ''}`, `−$${formatNumber(bag.discount)}`] : null,
                    bag.pointsDiscount > 0 ? ['點數折抵', `−$${formatNumber(bag.pointsDiscount)}`] : null,
                    ['運費', bag.shipping === 0 ? '免運' : `$${bag.shipping}`],
                  ].filter(Boolean) as [string, string][]
                ).map(([k, v]) => (
                  <View key={k} style={styles.sumRow}>
                    <T variant="body">{k}</T>
                    <T variant="num" color={v.startsWith('−') ? color.red : color.ink} style={{ fontFamily: font.num }}>
                      {v}
                    </T>
                  </View>
                ))}
                {state.member ? (
                  <T variant="caption" color={color.tealDeep} style={{ marginTop: 6 }}>
                    這筆訂單約可累積 {formatNumber(bag.pointsEarned)} 點（示意）
                  </T>
                ) : null}
              </View>

              {/* Small things that fit */}
              {fillers.length ? (
                <View style={{ marginTop: space.xxl }}>
                  <T variant="eyebrow" style={{ paddingHorizontal: space.gutter }}>
                    順手帶
                  </T>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.gutter, gap: 10, paddingTop: 12 }}>
                    {fillers.map((p) => (
                      <Press
                        key={p.id}
                        onPress={() => {
                          haptic.success();
                          dispatch({ type: 'bag/add', productId: p.id, sizeId: p.sizes[0].id });
                        }}
                        scaleTo={0.95}
                        style={styles.filler}
                        accessibilityLabel={`加入 ${p.name}，${p.sizes[0].price} 元`}>
                        <ProductImage image={p.image} style={{ width: 34, height: 44 }} />
                        <View style={{ flex: 1 }}>
                          <T variant="caption" color={color.ink} numberOfLines={1}>
                            {p.name}
                          </T>
                          <T variant="priceS">${formatNumber(p.sizes[0].price)}</T>
                        </View>
                        <Icon name="plus" size={15} color={color.tealDeep} strokeWidth={1.9} />
                      </Press>
                    ))}
                  </ScrollView>
                </View>
              ) : null}
            </>
          ) : null}
        </ScrollView>
      )}

      {bag.itemCount > 0 ? (
        <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 14) }]}>
          <View>
            <T variant="caption">應付金額</T>
            <T variant="priceL">${formatNumber(bag.total)}</T>
          </View>
          <Press onPress={() => router.push('/checkout' as Href)} scaleTo={0.97} style={styles.checkout} accessibilityLabel={`前往結帳，應付 ${bag.total} 元`}>
            <T variant="button" color={color.onDark}>
              結帳
            </T>
            <Icon name="arrowRight" size={17} color={color.onDark} />
          </Press>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.canvas },
  header: { paddingHorizontal: space.gutter, paddingBottom: 6 },
  grabber: { alignSelf: 'center', width: 38, height: 4, borderRadius: 2, backgroundColor: color.lineStrong, marginBottom: 10 },
  headerRow: { flexDirection: 'row', alignItems: 'baseline' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  statement: { marginHorizontal: space.gutter, marginTop: 6, backgroundColor: color.tealInk, padding: space.xl, borderRadius: radius.lg, borderBottomRightRadius: 44 },
  appliedRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nudge: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineDark },
  nudgeBtn: { height: 34, paddingHorizontal: 14, borderRadius: 17, backgroundColor: color.onDark, justifyContent: 'center' },
  line: { flexDirection: 'row', gap: 14, paddingVertical: 14 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  lineStage: { width: 78, height: 92, backgroundColor: color.stage, alignItems: 'center', justifyContent: 'center' },
  brand: { fontFamily: font.sansMedium, letterSpacing: 1.2, textTransform: 'uppercase', fontSize: 10, marginBottom: 2 },
  lineFoot: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 8 },
  remove: { width: 32, height: 32, alignItems: 'center', justifyContent: 'flex-start', marginRight: -8 },
  undo: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 14, backgroundColor: color.mint, borderRadius: radius.sm, marginTop: 6 },
  section: { marginHorizontal: space.gutter, marginTop: space.xxl, paddingTop: space.xl, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  delivery: { flexDirection: 'row', gap: 10, marginTop: 12 },
  deliveryItem: { flex: 1, paddingVertical: 12, alignItems: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: color.lineStrong },
  deliveryOn: { backgroundColor: color.tealInk, borderColor: color.tealInk },
  points: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  signIn: { height: 36, paddingHorizontal: 16, borderRadius: 18, borderWidth: 1, borderColor: color.tealDeep, justifyContent: 'center' },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  filler: { width: 196, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: radius.md, backgroundColor: color.porcelain },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 20, paddingHorizontal: space.gutter, paddingTop: 12, backgroundColor: color.porcelain, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.line },
  checkout: { flex: 1, height: 54, borderRadius: 27, backgroundColor: color.tealInk, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
});
