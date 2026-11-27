import { router, type Href } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { CouponTicket } from '@/components/member/CouponTicket';
import { Intro, MemberScreen, SectionHead, TextLink } from '@/components/member/parts';
import { couponLive, md, sortCouponLive, usedCoupons } from '@/components/member/util';
import { Press } from '@/components/primitives';
import { T } from '@/components/T';
import { coupons } from '@/data/catalog';
import { haptic } from '@/lib/haptics';
import { formatNumber, useBag, useStore } from '@/store/store';
import { color, font, space } from '@/theme';

const DELIVERY = { express: '閃電送', pickup: '門市取貨', home: '宅配' } as const;
const RULES = ['每筆訂單用一張，需達到該券的滿額門檻。', '閃電送專屬券只在選擇「閃電送 1 小時」時生效。', '寵i 點數折抵可以和折價券一起用（示意）。', '券的內容與期限為示範資料，非屈臣氏官方活動。'];

/**
 * 折價券 — nothing to claim and nothing to type. The bag applies the best coupon by
 * itself; this screen shows where every coupon stands against the bag right now.
 */
export default function CouponsScreen() {
  const { state, dispatch } = useStore();
  const bag = useBag();
  const lives = useMemo(() => sortCouponLive(coupons.map((c) => couponLive(c, bag))), [bag]);
  const used = useMemo(() => usedCoupons(state.orders), [state.orders]);
  const usedTotal = used.reduce((s, u) => s + u.saved, 0);
  const applied = bag.discount > 0 ? bag.coupon : undefined;
  const empty = bag.itemCount === 0;

  const sentence = empty
    ? '購物袋還是空的。放入商品後，這裡會即時告訴你每張券還差多少。'
    : applied
      ? `已${bag.couponAuto ? '自動' : ''}套用「${applied.title}」${bag.couponAuto ? '，是目前折最多的一張。' : '。'}`
      : '還沒達到任何一張的門檻，下面看得到各差多少。';

  return (
    <MemberScreen title="折價券">
      <Intro eyebrow="折價券" title={'不用領，不用輸入，\n購物袋自己會選。'} body="每筆訂單用一張。我們比過門檻和配送方式，直接套用折最多的那張。" />

      {/* The bag, right now */}
      <Press onPress={() => router.push('/bag' as Href)} scaleTo={0.985} style={styles.now} accessibilityLabel={`購物袋現況：${sentence}，查看購物袋`}>
        <View style={styles.nowHead}>
          <T variant="eyebrow">購物袋現在</T>
          <View style={styles.nowLink}>
            <T variant="labelS" color={color.tealDeep}>
              看購物袋
            </T>
            <Icon name="arrowRight" size={13} color={color.tealDeep} />
          </View>
        </View>
        <View style={styles.cells}>
          <View style={styles.cell}>
            <T style={styles.num}>${formatNumber(bag.subtotal)}</T>
            <T variant="caption">商品小計</T>
          </View>
          <View style={[styles.cell, styles.cellRule]}>
            <T variant="h2" style={styles.word}>
              {DELIVERY[bag.delivery]}
            </T>
            <T variant="caption">配送方式</T>
          </View>
          <View style={[styles.cell, styles.cellRule]}>
            <View style={bag.discount > 0 ? styles.key : undefined}>
              <T style={styles.num}>{bag.discount > 0 ? `−$${formatNumber(bag.discount)}` : '$0'}</T>
            </View>
            <T variant="caption">折價券已折</T>
          </View>
        </View>
        <View style={styles.sentence}>
          {applied ? <Icon name="check" size={14} color={color.tealDeep} strokeWidth={2.2} /> : null}
          <T variant="bodyS" color={color.ink} style={{ flex: 1 }}>
            {sentence}
          </T>
        </View>
        {bag.nextCoupon ? (
          <T variant="bodyS" style={{ marginTop: 4 }}>
            再買 ${formatNumber(bag.nextCoupon.gap)}，就會改用「{bag.nextCoupon.coupon.title}」，多省 ${formatNumber(bag.nextCoupon.coupon.discount - bag.discount)}。
          </T>
        ) : null}
      </Press>
      {bag.couponCode ? (
        <View style={styles.manual}>
          <T variant="caption" style={{ flex: 1 }}>
            目前是先前手動指定的券。
          </T>
          <TextLink label="改回自動挑選" onPress={() => dispatch({ type: 'coupon/apply', code: null })} />
        </View>
      ) : null}

      {/* Tickets */}
      <SectionHead title={`${coupons.length} 張折價券`} note="狀態跟著購物袋即時更新" />
      <View style={styles.tickets}>
        {lives.map((l) => (
          <CouponTicket
            key={l.coupon.code}
            live={l}
            onExpress={() => {
              haptic.select();
              dispatch({ type: 'delivery/set', method: 'express' });
            }}
          />
        ))}
      </View>

      {/* Used on past orders */}
      <SectionHead title="用過的" note={used.length ? `${used.length} 次・共省 $${formatNumber(usedTotal)}` : undefined} />
      <View style={styles.list}>
        {used.length === 0 ? (
          <T variant="body" style={[styles.rule, { paddingVertical: space.lg }]}>
            還沒有使用紀錄。結帳時套用過的券，會依訂單列在這裡。
          </T>
        ) : (
          used.map((u) => (
            <Press key={u.order.id} onPress={() => router.push(`/order/${u.order.id}` as Href)} scaleTo={0.985} style={[styles.used, styles.rule]} accessibilityLabel={`${u.coupon?.title ?? u.order.couponCode}，折 ${u.saved} 元，查看訂單 ${u.order.id}`}>
              <T style={styles.usedAmount}>−${formatNumber(u.saved)}</T>
              <View style={{ flex: 1 }}>
                <T variant="label" numberOfLines={1}>
                  {u.coupon?.title ?? u.order.couponCode}
                </T>
                <T variant="caption" style={{ marginTop: 1 }}>
                  {md(u.order.createdAt)}・訂單 {u.order.id}
                </T>
              </View>
              <Icon name="chevronRight" size={15} color={color.muted} />
            </Press>
          ))
        )}
      </View>

      {/* Rules */}
      <View style={styles.rules}>
        <T variant="eyebrow">使用規則</T>
        {RULES.map((r) => (
          <T key={r} variant="bodyS" style={{ marginTop: 8 }}>
            {r}
          </T>
        ))}
      </View>
    </MemberScreen>
  );
}

const styles = StyleSheet.create({
  now: { marginHorizontal: space.gutter, marginTop: space.xxl, paddingTop: space.lg, paddingBottom: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  nowHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nowLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cells: { flexDirection: 'row', marginTop: space.lg },
  cell: { flex: 1, gap: 4, alignItems: 'flex-start' },
  cellRule: { borderLeftWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong, paddingLeft: 14 },
  num: { fontFamily: font.numLight, fontSize: 28, lineHeight: 34, color: color.ink, fontVariant: ['tabular-nums', 'lining-nums'] },
  word: { fontSize: 19, lineHeight: 34 },
  key: { borderBottomWidth: 2, borderBottomColor: color.logoRed },
  sentence: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: space.lg },
  manual: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: space.gutter },
  tickets: { paddingHorizontal: space.gutter, gap: 14 },
  list: { paddingHorizontal: space.gutter },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  used: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, minHeight: 64 },
  usedAmount: { fontFamily: font.numLight, fontSize: 24, lineHeight: 28, color: color.ink2, width: 78, fontVariant: ['tabular-nums', 'lining-nums'] },
  rules: { marginHorizontal: space.gutter, marginTop: space.xxxl, paddingTop: space.xl, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
});
