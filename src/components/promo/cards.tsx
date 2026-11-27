/**
 * 活動頁 status pieces: a quiet line that says how long the campaign still runs —
 * Outfit numerals on a hairline, never a row of coloured boxes.
 */
import { StyleSheet, View } from 'react-native';

import { T } from '@/components/T';
import { color, font } from '@/theme';

import type { CampaignStatus } from './schedule';

const pad = (n: number) => String(n).padStart(2, '0');

/** "還剩 6 天 03:12:55" — ticks only in the last week of a campaign. */
export function Countdown({ end, now }: { end: Date; now: Date }) {
  const left = Math.max(0, Math.floor((end.getTime() - now.getTime()) / 1000));
  const d = Math.floor(left / 86400);
  const h = Math.floor((left % 86400) / 3600);
  const m = Math.floor((left % 3600) / 60);
  const s = left % 60;
  return (
    <View style={styles.countdown} accessibilityRole="timer" accessibilityLabel={`還剩 ${d} 天 ${h} 小時 ${m} 分`}>
      <View style={styles.signal} />
      <T variant="eyebrow">還剩</T>
      <View style={{ flex: 1 }} />
      {d > 0 ? (
        <>
          <T style={styles.figure}>{d}</T>
          <T variant="caption" color={color.ink2} style={styles.unit}>
            天
          </T>
        </>
      ) : null}
      <T style={styles.figure}>
        {pad(h)}:{pad(m)}:{pad(s)}
      </T>
    </View>
  );
}

/** One-line campaign status for the hero: a teal dot while it runs. */
export function StatusLine({ status, period, tone = color.onDark2 }: { status: CampaignStatus; period: string; tone?: string }) {
  return (
    <View style={styles.status}>
      {status.live ? <View style={styles.dot} /> : null}
      <T variant="caption" color={tone} numberOfLines={1}>
        {status.live ? (status.daysLeft !== null ? (status.daysLeft === 0 ? '今天最後一天' : `還有 ${status.daysLeft} 天`) : '進行中') : status.label}
        ・{period}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  countdown: { flexDirection: 'row', alignItems: 'baseline', gap: 8, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  signal: { width: 14, height: 2, backgroundColor: color.teal, alignSelf: 'center' },
  figure: { fontFamily: font.numLight, fontSize: 26, lineHeight: 30, color: color.ink, fontVariant: ['tabular-nums', 'lining-nums'] },
  unit: { marginRight: 6 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.teal },
});
