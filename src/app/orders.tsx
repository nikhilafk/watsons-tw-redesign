import { router, type Href } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { buyArt } from '@/components/buy/art';
import { bucketOf, deliveryShort, etaCopy, formatDay, formatTime, orderSavings, trackOrder, type OrderBucket } from '@/components/buy/orderMeta';
import { StageThumb } from '@/components/buy/parts';
import { TopBar } from '@/components/chrome';
import { Icon } from '@/components/Icon';
import { EmptyState, Press } from '@/components/primitives';
import { T } from '@/components/T';
import { productById } from '@/data/products';
import type { Product } from '@/data/types';
import { formatNumber, useStore, type Order } from '@/store/store';
import { color, font, layout, motion, space } from '@/theme';

type Tab = 'all' | OrderBucket;
const TABS: { id: Tab; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'processing', label: '處理中' },
  { id: 'shipping', label: '配送中' },
  { id: 'done', label: '已完成' },
];

/** 訂單 — the history as a ruled ledger: the date leads, the status reads as a headline. */
export default function OrdersScreen() {
  const insets = useSafeAreaInsets();
  const { state } = useStore();
  const [tab, setTab] = useState<Tab>('all');
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  const rows = useMemo(
    () =>
      state.orders.map((o) => {
        const t = trackOrder(o, now);
        return { order: o, track: t, bucket: bucketOf(t.status) };
      }),
    [state.orders, now],
  );
  const counts = useMemo(() => {
    const c: Record<Tab, number> = { all: rows.length, processing: 0, shipping: 0, done: 0 };
    rows.forEach((r) => (c[r.bucket] += 1));
    return c;
  }, [rows]);
  const list = tab === 'all' ? rows : rows.filter((r) => r.bucket === tab);
  const active = counts.processing + counts.shipping;
  const savedAll = state.orders.reduce((s, o) => s + orderSavings(o) + (o.pointsDiscount ?? 0), 0);

  return (
    <View style={styles.screen}>
      <TopBar title="訂單" />
      {!state.hydrated ? null : rows.length === 0 ? (
        <EmptyState
          illustration={buyArt.noOrders}
          title="還沒有訂單"
          body="下單之後，配送進度和明細都會留在這裡。"
          action="去逛逛"
          onAction={() => router.replace('/')}
          style={{ marginTop: insets.top + layout.appBarHeight + 24 }}
        />
      ) : (
        <ScrollView style={{ marginTop: insets.top + layout.appBarHeight }} showsVerticalScrollIndicator={false} stickyHeaderIndices={[1]} contentContainerStyle={{ paddingBottom: insets.bottom + space.xxxl }}>
          <View style={styles.intro}>
            <T variant="eyebrow">訂單</T>
            <T variant="hero" style={{ marginTop: 8 }} accessibilityRole="header">
              {active ? `${active} 筆正在路上。` : '買過的，都在這裡。'}
            </T>
            <View style={styles.sums}>
              <View style={styles.sum}>
                <T variant="numL">{rows.length}</T>
                <T variant="caption">筆訂單</T>
              </View>
              <View style={[styles.sum, styles.sumRule]}>
                <T variant="numL">${formatNumber(savedAll)}</T>
                <T variant="caption">累計省下</T>
              </View>
            </View>
          </View>

          <View style={styles.tabsWrap}>
            <View style={styles.tabs} accessibilityRole="tablist">
              {TABS.map((t) => {
                const on = t.id === tab;
                return (
                  <Press key={t.id} onPress={() => setTab(t.id)} haptics scaleTo={0.96} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={`${t.label} ${counts[t.id]} 筆`} style={[styles.tab, on && styles.tabOn]}>
                    <T variant="label" color={on ? color.ink : color.ink2}>
                      {t.label}
                    </T>
                    <T style={[styles.tabCount, on && { color: color.ink }]}>{counts[t.id]}</T>
                  </Press>
                );
              })}
            </View>
          </View>

          {list.length === 0 ? (
            <View style={styles.none}>
              <T variant="h3">沒有{TABS.find((t) => t.id === tab)!.label}的訂單</T>
              <Press onPress={() => setTab('all')} style={{ minHeight: 40, justifyContent: 'center' }} accessibilityLabel="看全部訂單">
                <T variant="labelS" color={color.tealDeep}>
                  看全部訂單
                </T>
              </Press>
            </View>
          ) : (
            <View style={styles.list}>
              {list.map((r, i) => (
                <Animated.View key={r.order.id} entering={FadeIn.duration(motion.base).delay(Math.min(i, 6) * 40)} layout={LinearTransition.duration(motion.base)}>
                  <OrderRow order={r.order} label={r.track.label} complete={r.track.complete} now={now} first={i === 0} />
                </Animated.View>
              ))}
            </View>
          )}
          <T variant="caption" style={styles.foot}>
            訂單狀態依下單時間模擬推進（示意）
          </T>
        </ScrollView>
      )}
    </View>
  );
}

function OrderRow({ order, label, complete, now, first }: { order: Order; label: string; complete: boolean; now: Date; first: boolean }) {
  const created = new Date(order.createdAt);
  const products = order.lines.map((l) => productById(l.productId)).filter((p): p is Product => !!p);
  const shown = products.slice(0, 4);
  const more = products.length - shown.length;
  const count = order.lines.reduce((s, l) => s + l.qty, 0);
  const eta = complete ? null : etaCopy(order, now);
  return (
    <Press onPress={() => router.push(`/order/${order.id}` as Href)} scaleTo={0.985} style={[styles.row, !first && styles.rule]} accessibilityLabel={`${formatDay(created)} 的訂單，${label}，${count} 件，${order.total} 元`}>
      <View style={styles.date}>
        <T variant="latin" style={styles.day}>
          {formatDay(created)}
        </T>
        <T variant="caption" style={{ fontFamily: font.num }}>
          {formatTime(created)}
        </T>
      </View>
      <View style={{ flex: 1 }}>
        <View style={styles.status}>
          {complete ? null : <View style={styles.live} />}
          <T variant="h3" color={complete ? color.ink2 : color.ink}>
            {label}
          </T>
        </View>
        <T variant="caption" numberOfLines={1} style={{ marginTop: 1 }}>
          {eta ? eta.title : `${deliveryShort[order.delivery]}・${count} 件`}
        </T>
        <View style={styles.thumbs}>
          {shown.map((p, i) => (
            <StageThumb key={`${p.id}-${i}`} product={p} size={40} />
          ))}
          {more > 0 ? (
            <T variant="latin" color={color.ink2} style={{ fontSize: 16, marginLeft: 2 }}>
              +{more}
            </T>
          ) : null}
        </View>
      </View>
      <View style={styles.amount}>
        <T variant="price">${formatNumber(order.total)}</T>
        <Icon name="chevronRight" size={15} color={color.muted} />
      </View>
    </Press>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.canvas },
  intro: { paddingHorizontal: space.gutter, paddingTop: space.xxl, paddingBottom: space.xl },
  sums: { flexDirection: 'row', marginTop: space.xl },
  sum: { paddingRight: 28 },
  sumRule: { borderLeftWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong, paddingLeft: 20 },
  tabsWrap: { backgroundColor: color.canvas, paddingHorizontal: space.gutter },
  tabs: { flexDirection: 'row', gap: 22, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  tab: { height: 46, flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: -1, borderBottomWidth: 1.5, borderColor: 'transparent' },
  tabOn: { borderColor: color.ink },
  tabCount: { fontFamily: font.numLight, fontSize: 15, lineHeight: 20, color: color.muted },
  list: { paddingHorizontal: space.gutter },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, paddingVertical: 18 },
  date: { width: 70 },
  day: { fontSize: 21, lineHeight: 26 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  live: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.teal },
  thumbs: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  amount: { alignItems: 'flex-end', gap: 18 },
  none: { paddingHorizontal: space.gutter, paddingTop: space.xxl, gap: 4 },
  foot: { paddingHorizontal: space.gutter, marginTop: space.xl },
});
