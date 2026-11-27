import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { WatsonsLogo } from '@/components/brand/WatsonsLogo';
import { Icon } from '@/components/Icon';
import { T } from '@/components/T';
import { formatNumber } from '@/store/store';
import { color, font, leaf, space } from '@/theme';

import { Barcode } from './Barcode';
import { formatMemberNumber } from './util';

/**
 * 寵i digital membership card — teal field, a lemon "leaf" (the logo's corner shape)
 * rising from the bottom-right, the authentic logotype on a white leaf plaque.
 */
export function MemberCard({
  name,
  number,
  tier,
  vip,
  points,
  since,
  width,
  preview = false,
  style,
}: {
  name: string;
  number: string;
  tier: string;
  vip: boolean;
  points?: number;
  since?: string;
  width: number;
  preview?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const height = Math.round(width * 0.6);
  const base = vip ? color.tealInk : color.teal;
  return (
    <View
      style={[styles.card, leaf(28, 8), { width, height, backgroundColor: base }, style]}
      accessible
      accessibilityLabel={`${tier}會員卡，${name}${points !== undefined ? `，點數 ${formatNumber(points)} 點` : ''}`}>
      {/* artwork */}
      <View style={[styles.blob, leaf(height * 0.7, 14), { width: width * 0.62, height: height * 1.05, right: -width * 0.16, bottom: -height * 0.5, backgroundColor: color.lemon }]} />
      <View style={[styles.blob, leaf(height * 0.4, 10), { width: width * 0.4, height: height * 0.62, right: width * 0.2, top: -height * 0.34, backgroundColor: 'rgba(255,255,255,0.1)' }]} />
      {/* big 寵i mark sitting on the lemon leaf */}
      <T style={[styles.mark, { right: 18, bottom: 8, fontSize: height * 0.28, lineHeight: height * 0.34 }]} accessible={false}>
        寵i
      </T>

      <View style={styles.top}>
        <View style={[styles.plaque, leaf(12, 3)]}>
          <WatsonsLogo height={15} />
        </View>
        <View style={[styles.tier, leaf(10, 3), { backgroundColor: vip ? color.lemon : 'rgba(255,255,255,0.18)' }]}>
          <Icon name="crown" size={13} color={vip ? color.tealInk : color.white} strokeWidth={2.1} />
          <T variant="tag" color={vip ? color.tealInk : color.white}>
            {tier}
          </T>
        </View>
      </View>

      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <T variant="h1" color={color.white} numberOfLines={1} style={{ maxWidth: width * 0.62 }}>
          {name}
        </T>
        <T style={styles.number}>{formatMemberNumber(number)}</T>
        <View style={styles.bottom}>
          {points !== undefined ? (
            <View>
              <T variant="caption" color="rgba(255,255,255,0.78)">
                寵i點數
              </T>
              <T style={styles.points}>{formatNumber(points)}</T>
            </View>
          ) : null}
          {since ? (
            <View>
              <T variant="caption" color="rgba(255,255,255,0.78)">
                入會日
              </T>
              <T style={[styles.points, { fontSize: 15, lineHeight: 22 }]}>{since}</T>
            </View>
          ) : null}
        </View>
      </View>
      {preview ? (
        <View style={[styles.preview, leaf(8, 2)]}>
          <T variant="tag" color={color.tealInk}>
            會員卡預覽
          </T>
        </View>
      ) : null}
    </View>
  );
}

/** White "出示條碼" plate: barcode + spaced number + honest disclaimer. */
export function BarcodePlate({ number, width, large = false, style }: { number: string; width: number; large?: boolean; style?: StyleProp<ViewStyle> }) {
  const barW = width - (large ? 40 : 48);
  return (
    <View style={[styles.plate, leaf(24, 7), { width }, style]}>
      <Barcode value={number} width={barW} height={large ? 120 : 70} />
      <T style={[styles.plateNumber, large && { fontSize: 20, letterSpacing: 4 }]}>{formatMemberNumber(number)}</T>
      <View style={styles.plateNote}>
        <Icon name="info" size={12} color={color.muted} strokeWidth={2} />
        <T variant="caption">示意，不可於門市使用</T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden', padding: space.lg },
  blob: { position: 'absolute' },
  mark: { position: 'absolute', fontFamily: font.display, color: color.tealInk, opacity: 0.9 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  plaque: { backgroundColor: color.white, paddingHorizontal: 10, paddingVertical: 7 },
  tier: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 5 },
  number: { fontFamily: font.num, fontSize: 13, lineHeight: 18, letterSpacing: 1.5, color: 'rgba(255,255,255,0.86)', marginTop: 2 },
  bottom: { flexDirection: 'row', gap: space.xl, marginTop: space.sm },
  points: { fontFamily: font.numBold, fontSize: 20, lineHeight: 24, color: color.white, fontVariant: ['tabular-nums'] },
  preview: { position: 'absolute', right: space.lg, top: 52, backgroundColor: color.lemon, paddingHorizontal: 8, paddingVertical: 3 },
  plate: { backgroundColor: color.white, alignItems: 'center', paddingTop: 20, paddingBottom: 14, borderWidth: 1, borderColor: color.line },
  plateNumber: { fontFamily: font.numSemi, fontSize: 16, lineHeight: 22, letterSpacing: 3, color: color.ink, marginTop: 8 },
  plateNote: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
});
