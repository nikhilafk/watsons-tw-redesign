import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { ContactShadow, Press, ProductImage } from '@/components/primitives';
import { Sheet } from '@/components/Sheet';
import { T } from '@/components/T';
import { coupons, stores } from '@/data/catalog';
import type { Product } from '@/data/types';
import { formatNumber, useBag, useStore } from '@/store/store';
import { color, font, space, windowShape } from '@/theme';

import { couponStatus, formatDay, formatTime, type TrackStep } from './orderMeta';

// ——— Section heading ————————————————————————————————————————————————————
/** "01 怎麼拿" — an Outfit Light numeral beside a 源雲明體 title, under a hairline rule. */
export function StepHead({ n, title, note, right }: { n: number; title: string; note?: string; right?: ReactNode }) {
  return (
    <View style={styles.stepHead}>
      <T style={styles.stepNum} accessibilityElementsHidden>
        {String(n).padStart(2, '0')}
      </T>
      <View style={{ flex: 1 }}>
        <T variant="h2" accessibilityRole="header">
          {title}
        </T>
        {note ? (
          <T variant="caption" style={{ marginTop: 1 }}>
            {note}
          </T>
        ) : null}
      </View>
      {right}
    </View>
  );
}

// ——— Selection ——————————————————————————————————————————————————————————
/** The selection mark: an empty ring, or a charcoal ring holding a check. Never a coloured fill. */
export function Mark({ on }: { on: boolean }) {
  return <View style={[styles.mark, on && styles.markOn]}>{on ? <Icon name="check" size={12} color={color.ink} strokeWidth={2.2} /> : null}</View>;
}

/** A ruled option row. Selected = charcoal hairlines above and below, plus the mark. */
export function SelectRow({
  on,
  onPress,
  icon,
  lead,
  title,
  detail,
  right,
  dimmed,
  label,
}: {
  on: boolean;
  onPress?: () => void;
  icon?: IconName;
  lead?: ReactNode;
  title: string;
  detail?: string;
  right?: ReactNode;
  dimmed?: boolean;
  label?: string;
}) {
  return (
    <Press
      onPress={dimmed ? undefined : onPress}
      haptics={!dimmed}
      scaleTo={dimmed ? 1 : 0.99}
      accessibilityRole="radio"
      accessibilityState={{ selected: on, disabled: dimmed }}
      accessibilityLabel={label ?? `${title}${detail ? `，${detail}` : ''}`}
      style={[styles.select, on && styles.selectOn]}>
      {lead}
      {icon ? <Icon name={icon} size={20} color={on ? color.ink : color.ink2} strokeWidth={1.5} /> : null}
      <View style={{ flex: 1 }}>
        <T variant="label" color={dimmed ? color.muted : color.ink}>
          {title}
        </T>
        {detail ? (
          <T variant="caption" color={on ? color.ink2 : color.muted} style={{ marginTop: 1 }}>
            {detail}
          </T>
        ) : null}
      </View>
      {right}
      {dimmed ? null : <Mark on={on} />}
    </Press>
  );
}

/** Compact option for a row of two or three choices (發票載具). Same language: hairline + check. */
export function SelectCell({ on, onPress, title, first }: { on: boolean; onPress: () => void; title: string; first?: boolean }) {
  return (
    <Press
      onPress={onPress}
      haptics
      scaleTo={0.97}
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      accessibilityLabel={title}
      style={[styles.cell, !first && { marginLeft: -1 }, on && styles.cellOn]}>
      {on ? <Icon name="check" size={13} color={color.ink} strokeWidth={2.2} /> : null}
      <T variant="labelS" color={on ? color.ink : color.ink2}>
        {title}
      </T>
    </Press>
  );
}

// ——— Product thumbnail ——————————————————————————————————————————————————
/** Real cut-out standing in a small rice-paper window. */
export function StageThumb({ product, size = 64, style }: { product: Product; size?: number; style?: StyleProp<ViewStyle> }) {
  const h = Math.round(size * 1.18);
  return (
    <View style={[{ width: size, height: h, backgroundColor: color.stage, alignItems: 'center', justifyContent: 'center' }, windowShape(size, 0.34), style]}>
      <ProductImage image={product.image} style={{ width: size * 0.64, height: h * 0.68 }} />
      <ContactShadow width={size * 0.4} opacity={0.12} style={{ marginTop: -2 }} />
    </View>
  );
}

// ——— Ledger —————————————————————————————————————————————————————————————
/** One line of arithmetic: what it is, a quiet note, and the amount in Outfit. */
export function LedgerRow({ label, note, value, tone, strike, children }: { label: string; note?: string; value?: string; tone?: string; strike?: string; children?: ReactNode }) {
  return (
    <View style={styles.ledger}>
      <View style={styles.ledgerMain}>
        <View style={styles.ledgerText}>
          <T variant="body" color={color.ink}>
            {label}
          </T>
          {note ? <T variant="caption">{note}</T> : null}
        </View>
        {strike ? (
          <T variant="caption" style={styles.strike}>
            {strike}
          </T>
        ) : null}
        {value ? (
          <T variant="num" color={tone ?? color.ink} style={styles.ledgerValue}>
            {value}
          </T>
        ) : null}
      </View>
      {children}
    </View>
  );
}

/** Small tracked sub-heading inside a ledger, led by the 2px teal signal. */
export function LedgerLabel({ children }: { children: string }) {
  return (
    <View style={styles.ledgerLabel}>
      <View style={styles.signal} />
      <T variant="eyebrow">{children}</T>
    </View>
  );
}

/** The amount that matters: Outfit Light figure with the logo's red as a thin underline. */
export function LedgerTotal({ label, value, children }: { label: string; value: number; children?: ReactNode }) {
  return (
    <View style={styles.total}>
      <View style={styles.totalRow}>
        <T variant="h3">{label}</T>
        <View style={styles.totalFigure}>
          <T variant="numL" accessibilityLabel={`${value} 元`}>
            ${formatNumber(value)}
          </T>
        </View>
      </View>
      {children}
    </View>
  );
}

// ——— Tracking timeline ——————————————————————————————————————————————————
/** An itinerary, not a progress bar: time in Outfit, a hairline rail, the stage in 明體. */
export function Timeline({ steps, now }: { steps: TrackStep[]; now: Date }) {
  return (
    <View>
      {steps.map((s, i) => {
        const done = s.state === 'done';
        const current = s.state === 'current';
        const last = i === steps.length - 1;
        const today = s.time.toDateString() === now.toDateString();
        return (
          <View key={s.status} style={styles.trackRow} accessibilityLabel={`${s.label}，${done ? '已完成' : current ? '進行中' : '尚未開始'}`}>
            <View style={styles.trackTime}>
              <T variant="latin" color={done || current ? color.ink : color.muted} style={styles.trackClock}>
                {formatTime(s.time)}
              </T>
              <T variant="caption" color={current ? color.tealDeep : color.muted}>
                {current ? '現在' : done ? (today ? '今天' : formatDay(s.time)) : today ? '預計' : `預計 ${formatDay(s.time)}`}
              </T>
            </View>
            <View style={styles.trackRail}>
              <View style={[styles.node, done && styles.nodeDone, current && styles.nodeCurrent]}>{current ? <View style={styles.nodeCore} /> : null}</View>
              {!last ? <View style={[styles.railLine, done && { backgroundColor: color.ink }]} /> : null}
            </View>
            <View style={[styles.trackBody, last && { paddingBottom: 0 }]}>
              <T variant="h3" color={done || current ? color.ink : color.muted}>
                {s.label}
              </T>
              <T variant="caption" color={done || current ? color.ink2 : color.muted} style={{ marginTop: 1 }}>
                {s.detail}
              </T>
            </View>
          </View>
        );
      })}
    </View>
  );
}

// ——— Pickup store sheet ——————————————————————————————————————————————————
export function StoreSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { state, dispatch } = useStore();
  return (
    <Sheet visible={visible} onClose={onClose} eyebrow="門市取貨・免運費" title="在哪一間取貨？">
      <ScrollView contentContainerStyle={styles.sheetBody} accessibilityRole="radiogroup">
        {stores.map((s) => (
          <SelectRow
            key={s.id}
            on={s.id === state.pickupStoreId}
            title={s.name}
            detail={`${s.district}・${s.hours}・${s.expressReady ? '約 1 小時可取' : '需調貨，約 1 個工作天'}`}
            onPress={() => {
              dispatch({ type: 'pickup/set', storeId: s.id });
              onClose();
            }}
          />
        ))}
      </ScrollView>
    </Sheet>
  );
}

// ——— 更換折價券 ——————————————————————————————————————————————————————————
/**
 * Coupons are automatic: this sheet only lets the shopper overrule the pick. No typed
 * codes — it lists what this bag can use, and says honestly why the rest can't yet.
 */
export function CouponSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const bag = useBag();
  const ctx = { subtotal: bag.subtotal, delivery: bag.delivery };
  const rows = coupons.map((c) => ({ c, st: couponStatus(c, ctx) }));
  const usable = rows.filter((r) => r.st.ok).sort((a, b) => b.c.discount - a.c.discount);
  const waiting = rows.filter((r) => !r.st.ok);
  const best = usable[0]?.c;
  const pick = (code: string | null) => {
    bag.dispatch({ type: 'coupon/apply', code });
    onClose();
  };
  const amount = (n: number, dim?: boolean) => (
    <T style={[styles.couponAmount, dim && { color: color.muted }]} accessibilityElementsHidden>
      ${n}
    </T>
  );

  return (
    <Sheet visible={visible} onClose={onClose} eyebrow={`小計 $${formatNumber(bag.subtotal)}・每筆限用 1 張`} title="更換折價券">
      <ScrollView contentContainerStyle={styles.sheetBody} accessibilityRole="radiogroup">
        <SelectRow
          on={!bag.couponCode}
          title="自動挑最划算的"
          detail={best ? `現在會用「${best.title}」` : '目前沒有符合的折價券'}
          lead={<View style={styles.couponLead}>{<Icon name="sparkles" size={20} color={color.ink} strokeWidth={1.4} />}</View>}
          onPress={() => pick(null)}
        />
        {usable.map(({ c, st }) => (
          <SelectRow
            key={c.code}
            on={bag.couponCode === c.code}
            title={c.title}
            detail={`${c.note}・至 ${c.expires.slice(5)}・${st.reason}`}
            lead={<View style={styles.couponLead}>{amount(c.discount)}</View>}
            onPress={() => pick(c.code)}
          />
        ))}
        {waiting.length ? (
          <T variant="eyebrow" style={{ marginTop: space.xl, marginBottom: space.sm }}>
            還不能用
          </T>
        ) : null}
        {waiting.map(({ c, st }) => (
          <SelectRow key={c.code} on={false} dimmed title={c.title} detail={`${c.note}・${st.reason}`} lead={<View style={styles.couponLead}>{amount(c.discount, true)}</View>} />
        ))}
        <T variant="caption" style={{ marginTop: space.lg }}>
          不需要輸入代碼。折價券與規則皆為示意。
        </T>
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: space.lg },
  stepNum: { fontFamily: font.numLight, fontSize: 40, lineHeight: 44, color: color.tealDeep, width: 54, fontVariant: ['tabular-nums', 'lining-nums'] },

  mark: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: color.lineStrong, alignItems: 'center', justifyContent: 'center' },
  markOn: { borderColor: color.ink },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 64,
    paddingVertical: 13,
    marginTop: -1,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: color.line,
  },
  selectOn: { borderColor: color.ink, zIndex: 1 },
  cell: { flex: 1, height: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderWidth: 1, borderColor: color.line },
  cellOn: { borderColor: color.ink, zIndex: 1 },

  ledger: { paddingVertical: 7 },
  ledgerMain: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  ledgerText: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 },
  ledgerValue: { fontFamily: font.num, fontSize: 15, lineHeight: 23 },
  strike: { textDecorationLine: 'line-through', fontFamily: font.num },
  ledgerLabel: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: space.md, marginBottom: 2 },
  signal: { width: 14, height: 2, backgroundColor: color.teal },
  total: { marginTop: space.md, paddingTop: space.lg, borderTopWidth: 1, borderColor: color.ink },
  totalRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  totalFigure: { borderBottomWidth: 2, borderBottomColor: color.logoRed, paddingBottom: 1 },

  trackRow: { flexDirection: 'row' },
  trackTime: { width: 62 },
  trackClock: { fontSize: 19, lineHeight: 24 },
  trackRail: { width: 28, alignItems: 'center', paddingTop: 7 },
  node: { width: 9, height: 9, borderRadius: 5, borderWidth: 1, borderColor: color.lineStrong, backgroundColor: color.canvas, alignItems: 'center', justifyContent: 'center' },
  nodeDone: { backgroundColor: color.ink, borderColor: color.ink },
  nodeCurrent: { width: 13, height: 13, borderRadius: 7, marginTop: -2, borderWidth: 1.5, borderColor: color.teal },
  nodeCore: { width: 5, height: 5, borderRadius: 3, backgroundColor: color.teal },
  railLine: { flex: 1, width: 1, backgroundColor: color.lineStrong, marginTop: 5, marginBottom: -2 },
  trackBody: { flex: 1, paddingLeft: 8, paddingBottom: space.xxl },

  sheetBody: { paddingHorizontal: space.gutter, paddingTop: space.sm, paddingBottom: space.xl },
  couponLead: { width: 62, alignItems: 'flex-start', justifyContent: 'center' },
  couponAmount: { fontFamily: font.numLight, fontSize: 26, lineHeight: 30, color: color.ink, fontVariant: ['tabular-nums', 'lining-nums'] },
});
