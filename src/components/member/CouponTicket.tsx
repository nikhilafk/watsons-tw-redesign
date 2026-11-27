import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { T } from '@/components/T';
import { formatNumber } from '@/store/store';
import { color, font, radius } from '@/theme';

import { TextLink } from './parts';
import { daysLeft, type CouponLive } from './util';

const STUB = 104;

/**
 * 折價券 — a porcelain ticket: Outfit Light amount on the stub, a dashed perforation
 * with punched notches, and one line saying where it stands against the bag right now.
 * There is nothing to claim or type; the bag applies the best one by itself.
 */
export function CouponTicket({ live, ground = color.canvas, onExpress }: { live: CouponLive; ground?: string; onExpress?: () => void }) {
  const c = live.coupon;
  const applied = live.kind === 'applied';
  const left = daysLeft(c.expires);
  const soon = left !== null && left >= 0 && left <= 7;
  const edge = applied ? color.tealDeep : color.lineStrong;
  const status = live.kind === 'gap' && live.needsExpress ? `${live.label}・需選閃電送` : applied ? '已套用在購物袋' : live.label;

  return (
    <View style={[styles.ticket, applied && styles.ticketOn]} accessibilityLabel={`${c.title}，${c.note}，${status}`}>
      <View style={styles.stub}>
        <T style={styles.cur}>NT$</T>
        <T style={styles.amount}>{formatNumber(c.discount)}</T>
      </View>
      <View style={styles.perf} />
      <View style={styles.body}>
        <T variant="label" numberOfLines={2}>
          {c.title}
        </T>
        <T variant="caption" numberOfLines={1} style={{ marginTop: 2 }}>
          {c.note}・至 {c.expires.slice(5)}
          {soon ? `・剩 ${left} 天` : ''}
        </T>
        <View style={styles.status}>
          {applied ? <Icon name="check" size={13} color={color.tealDeep} strokeWidth={2.2} /> : null}
          <T variant="labelS" color={applied ? color.tealDeep : live.kind === 'idle' ? color.ink2 : color.ink} style={{ flexShrink: 1 }}>
            {status}
          </T>
          {live.kind === 'express' && onExpress ? <TextLink label="改用閃電送" icon="arrowRight" onPress={onExpress} style={styles.express} /> : null}
        </View>
        {live.kind === 'gap' ? (
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.max(3, live.progress * 100)}%` }]} />
          </View>
        ) : null}
      </View>
      <View style={[styles.notch, { top: -8, backgroundColor: ground, borderColor: edge }]} />
      <View style={[styles.notch, { bottom: -8, backgroundColor: ground, borderColor: edge }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  ticket: { flexDirection: 'row', minHeight: 108, backgroundColor: color.porcelain, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong, overflow: 'hidden' },
  ticketOn: { borderColor: color.tealDeep, borderWidth: 1 },
  stub: { width: STUB, alignItems: 'center', justifyContent: 'center' },
  cur: { fontFamily: font.num, fontSize: 10, lineHeight: 13, letterSpacing: 1.4, color: color.ink2 },
  amount: { fontFamily: font.numLight, fontSize: 44, lineHeight: 48, letterSpacing: -0.5, color: color.ink },
  perf: { width: 0, borderLeftWidth: 1, borderStyle: 'dashed', borderColor: color.lineStrong, marginVertical: 16 },
  body: { flex: 1, paddingLeft: 16, paddingRight: 16, paddingVertical: 14, justifyContent: 'center' },
  status: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8, minHeight: 20 },
  express: { minHeight: 28, marginLeft: 6 },
  track: { height: 2, backgroundColor: color.line, marginTop: 8 },
  fill: { height: 2, backgroundColor: color.teal },
  notch: { position: 'absolute', left: STUB - 8, width: 16, height: 16, borderRadius: 8, borderWidth: StyleSheet.hairlineWidth },
});
