import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInDown, useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { buyArt } from '@/components/buy/art';
import {
  asBuyOrder,
  deliveryIcon,
  deliveryLabel,
  etaCopy,
  formatDate,
  formatPhone,
  formatTime,
  invoiceLabel,
  orderSavings,
  paymentLabel,
  storeById,
  trackOrder,
} from '@/components/buy/orderMeta';
import { LedgerRow, LedgerTotal, StageThumb, Timeline } from '@/components/buy/parts';
import { TopBar } from '@/components/chrome';
import { Icon } from '@/components/Icon';
import { EmptyState, Photo, Press } from '@/components/primitives';
import { useProductSheet } from '@/components/product/ProductSheet';
import { Head, useHeroBar } from '@/components/promo/editorial';
import { T } from '@/components/T';
import { brandById } from '@/data/brands';
import { couponByCode } from '@/data/catalog';
import { productById } from '@/data/products';
import type { DeliveryMethod } from '@/data/types';
import { formatNumber, useStore, type Order, type OrderStatus } from '@/store/store';
import { color, font, layout, motion, space, windowShape } from '@/theme';

/** The confirmation headline follows the parcel: two short lines, never a generic "success". */
const HEADLINE: Record<OrderStatus, Record<DeliveryMethod, [string, string]>> = {
  placed: { express: ['謝謝你，', '訂單成立了。'], pickup: ['謝謝你，', '訂單成立了。'], home: ['謝謝你，', '訂單成立了。'] },
  packed: { express: ['門市正在', '為你包裝。'], pickup: ['門市正在', '為你包裝。'], home: ['正在為你', '揀貨包裝。'] },
  out: { express: ['外送夥伴', '正在路上。'], pickup: ['可以來', '取貨了。'], home: ['包裹正在', '配送途中。'] },
  delivered: { express: ['送到了，', '祝你用得愉快。'], pickup: ['已取貨，', '謝謝你。'], home: ['送到了，', '祝你用得愉快。'] },
};

export default function OrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { state } = useStore();
  const order = state.orders.find((o) => o.id === String(id ?? ''));

  // Re-derive the simulated tracking step every 30 s.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  const close = () => router.replace('/');

  if (!state.hydrated) return <View style={styles.screen} />;
  if (!order) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + layout.appBarHeight }]}>
        <TopBar title="訂單" closeIcon onBack={close} />
        <EmptyState illustration={buyArt.notFound} title="找不到這筆訂單" body="訂單可能已被清除，或編號有誤。" action="看全部訂單" onAction={() => router.replace('/orders' as Href)} style={{ marginTop: 24 }} />
      </View>
    );
  }
  return <OrderView order={order} now={now} onClose={close} />;
}

function OrderView({ order: raw, now, onClose }: { order: Order; now: Date; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const sheet = useProductSheet();
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  const [heroH, setHeroH] = useState(520);
  useHeroBar(scrollY, heroH - insets.top - layout.appBarHeight);

  const order = asBuyOrder(raw);
  const track = trackOrder(order, now);
  const eta = etaCopy(order, now);
  const created = new Date(order.createdAt);
  const store = storeById(order.storeId);
  const ids = order.lines.map((l) => l.productId);
  const itemCount = order.lines.reduce((s, l) => s + l.qty, 0);
  const gross = order.lines.reduce((s, l) => s + l.qty * l.unitPrice, 0);
  const promoOff = Math.max(0, gross - order.subtotal);
  const saved = orderSavings(raw) + (order.pointsDiscount ?? 0);
  const coupon = order.couponCode ? couponByCode(order.couponCode) : undefined;
  const [line1, line2] = HEADLINE[track.status][order.delivery];
  const winW = Math.round(Math.min(150, width * 0.38));
  const earned = order.pointsEarned ?? 0;

  return (
    <View style={styles.screen}>
      <TopBar title="訂單" closeIcon onBack={onClose} overlay scrollY={scrollY} threshold={heroH - insets.top - layout.appBarHeight} />
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 + insets.bottom }}>
        {/* ——— The moment ——— */}
        <View style={[styles.hero, { paddingTop: insets.top + layout.appBarHeight + 6 }]} onLayout={(e) => setHeroH(e.nativeEvent.layout.height)}>
          <View style={styles.heroTop}>
            <View style={{ flex: 1, paddingTop: 10 }}>
              <T variant="eyebrow" color={color.gold}>
                {track.status === 'placed' ? '訂單成立' : track.label}
              </T>
              <T style={styles.orderNo} selectable accessibilityLabel={`訂單編號 ${order.id}`}>
                {order.id}
              </T>
              <T variant="caption" color={color.onDark2}>
                {formatDate(created)} {formatTime(created)}
              </T>
            </View>
            <Animated.View entering={FadeIn.duration(motion.slow)} style={[{ width: winW, height: Math.round(winW * 1.22), overflow: 'hidden', backgroundColor: color.botanical }, windowShape(winW, 0.4)]}>
              <Photo photo={order.delivery === 'pickup' ? 'skHandsJar' : 'frHandsPass'} style={StyleSheet.absoluteFill} priority="high" />
            </Animated.View>
          </View>
          <Animated.View entering={FadeInDown.duration(motion.slow).delay(80)}>
            <T variant="display" color={color.onDark} style={styles.headline} accessibilityRole="header">
              {line1}
              {'\n'}
              {line2}
            </T>
          </Animated.View>

          <View style={styles.eta}>
            <Icon name={deliveryIcon[order.delivery]} size={20} color={color.onDark} strokeWidth={1.5} />
            <View style={{ flex: 1 }}>
              <T variant="h3" color={color.onDark}>
                {eta.title}
              </T>
              <T variant="caption" color={color.onDark2} numberOfLines={2}>
                {eta.detail}
              </T>
            </View>
          </View>

          <View style={styles.stats}>
            <View style={{ flex: 1 }}>
              {earned ? (
                <>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                    <T variant="figure" color={color.gold} style={styles.earned}>
                      +{formatNumber(earned)}
                    </T>
                    <T variant="labelS" color={color.onDark2}>
                      點
                    </T>
                  </View>
                  <T variant="caption" color={color.onDark2}>
                    寵i 點數・完成後入帳（示意）
                  </T>
                </>
              ) : (
                <>
                  <T variant="figure" color={color.onDark} style={styles.earned}>
                    ${formatNumber(order.total)}
                  </T>
                  <T variant="caption" color={color.onDark2}>
                    實付金額・登入寵i會員可累積點數
                  </T>
                </>
              )}
            </View>
            <View style={styles.statSide}>
              {earned ? <Stat label="實付" value={`$${formatNumber(order.total)}`} /> : null}
              {saved > 0 ? <Stat label="省下" value={`$${formatNumber(saved)}`} /> : null}
            </View>
          </View>
        </View>

        {/* ——— Tracking ——— */}
        <Head title="訂單進度" note="狀態依下單時間模擬" style={{ marginTop: space.xxxl, marginBottom: space.xl }} />
        <View style={styles.block}>
          <Timeline steps={track.steps} now={now} />
        </View>

        {/* ——— Items ——— */}
        <Head title="買了什麼" note={`${itemCount} 件`} style={{ marginTop: space.xxxl, marginBottom: 2 }} />
        <View style={styles.block}>
          {order.lines.map((l, i) => {
            const p = productById(l.productId);
            return (
              <Press key={l.key} onPress={p ? () => sheet.open(l.productId, ids) : undefined} scaleTo={0.985} style={[styles.item, i > 0 && styles.rule]} accessibilityLabel={`${l.name}，${l.qty} 件，${l.payable} 元`}>
                {p ? <StageThumb product={p} size={56} /> : <View style={[styles.noThumb, windowShape(56, 0.34)]} />}
                <View style={{ flex: 1 }}>
                  <T variant="caption" color={color.ink2} numberOfLines={1} style={styles.brand}>
                    {(p && brandById(p.brandId)?.nameEn) || l.brand}
                  </T>
                  <T variant="name" numberOfLines={2}>
                    {l.name}
                  </T>
                  <T variant="caption" numberOfLines={1} style={{ marginTop: 1 }}>
                    {[l.sizeLabel, l.shadeName].filter(Boolean).join('・')}　× {l.qty}
                  </T>
                </View>
                <T variant="price">${formatNumber(l.payable)}</T>
              </Press>
            );
          })}
        </View>

        {/* ——— Arithmetic ——— */}
        <Head title="付款明細" style={{ marginTop: space.xxxl, marginBottom: 4 }} />
        <View style={styles.block}>
          <LedgerRow label="商品金額" note={`${itemCount} 件`} value={`$${formatNumber(gross)}`} />
          {promoOff ? <LedgerRow label="活動折抵" note="買 1 送 1・第 2 件 5 折" value={`−$${formatNumber(promoOff)}`} tone={color.red} /> : null}
          {order.discount ? <LedgerRow label={coupon ? `折價券「${coupon.title}」` : '折價券'} note="自動套用" value={`−$${formatNumber(order.discount)}`} tone={color.red} /> : null}
          {order.pointsDiscount ? <LedgerRow label="寵i 點數折抵" note={`${formatNumber(order.pointsUsed ?? 0)} 點`} value={`−$${formatNumber(order.pointsDiscount)}`} tone={color.red} /> : null}
          <LedgerRow label="運費" note={deliveryLabel(order.delivery)} value={order.shipping ? `$${formatNumber(order.shipping)}` : '免運'} />
          <LedgerTotal label="實付金額" value={order.total}>
            <T variant="caption" color={color.ink2} style={{ marginTop: 10 }}>
              {paymentLabel(order.payment, order.delivery)}（模擬，未實際扣款）
            </T>
          </LedgerTotal>
        </View>

        {/* ——— Where & how ——— */}
        <Head title="配送與發票" style={{ marginTop: space.xxxl, marginBottom: 2 }} />
        <View style={styles.block}>
          <Info first label="配送" value={deliveryLabel(order.delivery)} />
          {order.delivery === 'pickup' ? <Info label="取貨門市" value={store ? `${store.name}・${store.district}` : '—'} /> : <Info label="地址" value={order.address ?? '—'} />}
          {order.delivery === 'express' && store ? <Info label="出貨門市" value={store.name} /> : null}
          <Info label={order.delivery === 'pickup' ? '取件人' : '收件人'} value={`${order.recipient}　${formatPhone(order.phone)}`} />
          <Info label="發票" value={invoiceLabel(order.invoice)} />
        </View>
      </Animated.ScrollView>

      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        <Press onPress={() => router.push('/orders' as Href)} scaleTo={0.97} haptics style={[styles.btn, styles.btnQuiet]} accessibilityLabel="全部訂單">
          <T variant="button" color={color.ink}>
            全部訂單
          </T>
        </Press>
        <Press onPress={onClose} scaleTo={0.97} haptics style={[styles.btn, styles.btnSolid]} accessibilityLabel="繼續逛逛">
          <T variant="button" color={color.onDark}>
            繼續逛逛
          </T>
          <Icon name="arrowRight" size={17} color={color.onDark} />
        </Press>
      </View>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <T variant="caption" color={color.onDark2}>
        {label}
      </T>
      <T variant="latin" color={color.onDark}>
        {value}
      </T>
    </View>
  );
}

function Info({ label, value, first }: { label: string; value: string; first?: boolean }) {
  return (
    <View style={[styles.info, !first && styles.rule]}>
      <T variant="bodyS" style={{ width: 72 }}>
        {label}
      </T>
      <T variant="label" style={{ flex: 1 }} selectable>
        {value}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.canvas },
  hero: { backgroundColor: color.tealInk, paddingHorizontal: space.gutter, paddingBottom: space.xxl, borderBottomRightRadius: 64 },
  heroTop: { flexDirection: 'row', alignItems: 'flex-start', gap: space.lg },
  orderNo: { fontFamily: font.numLight, fontSize: 19, lineHeight: 26, letterSpacing: 0.6, color: color.onDark, marginTop: 8, fontVariant: ['tabular-nums', 'lining-nums'] },
  headline: { marginTop: -44 },
  eta: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: space.xxl, paddingTop: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineDark },
  stats: { flexDirection: 'row', alignItems: 'flex-end', gap: space.lg, marginTop: space.lg, paddingTop: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineDark },
  earned: { fontSize: 46, lineHeight: 50 },
  statSide: { gap: 6, paddingRight: 28 },
  stat: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'flex-end', gap: 8 },
  block: { paddingHorizontal: space.gutter },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  noThumb: { width: 56, height: 66, backgroundColor: color.stage },
  brand: { fontFamily: font.sansMedium, letterSpacing: 1.2, textTransform: 'uppercase', fontSize: 10, marginBottom: 2 },
  info: { flexDirection: 'row', alignItems: 'baseline', gap: space.md, paddingVertical: 13 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 12, paddingHorizontal: space.gutter, paddingTop: 12, backgroundColor: color.porcelain, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.line },
  btn: { height: 54, borderRadius: 27, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  btnQuiet: { flex: 1, borderWidth: 1, borderColor: color.ink },
  btnSolid: { flex: 1.3, backgroundColor: color.tealInk },
});
