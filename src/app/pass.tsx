import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { WatsonsLogo } from '@/components/brand/WatsonsLogo';
import { Icon, type IconName } from '@/components/Icon';
import { Barcode } from '@/components/member/Barcode';
import { AboutSheet, FaqSheet, SupportSheet } from '@/components/member/HelpSheets';
import { profileSummary } from '@/components/member/profile';
import { SignInSheet } from '@/components/member/SignInSheet';
import { formatMemberNumber, memberNumber } from '@/components/member/util';
import { Photo, Press } from '@/components/primitives';
import { T } from '@/components/T';
import { coupons, stores } from '@/data/catalog';
import { haptic } from '@/lib/haptics';
import { POINTS_PER_NT, formatNumber, memberTier, pointsBalance, useStore } from '@/store/store';
import { color, font, radius, space, windowShape } from '@/theme';

/**
 * 寵i — the member pass. One tap from the Today screen puts the barcode on screen for
 * the counter; points, coupons, orders and saved items sit right beneath it.
 */
export default function Pass() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { state, dispatch } = useStore();
  const [signIn, setSignIn] = useState(false);
  const [faq, setFaq] = useState(false);
  const [support, setSupport] = useState(false);
  const [about, setAbout] = useState(false);
  const member = state.member;
  const balance = pointsBalance(state.points);
  const tier = memberTier(state.orders);
  const store = stores.find((s) => s.id === state.pickupStoreId);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/' as Href));
  const number = member ? memberNumber(member.phone) : '';
  const cardW = width - space.gutter * 2;

  const rows: { icon: IconName; label: string; detail: string; href: Href }[] = [
    { icon: 'receipt', label: '訂單', detail: state.orders.length ? `${state.orders.length} 筆` : '還沒有訂單', href: '/orders' as Href },
    { icon: 'heart', label: '收藏', detail: `${state.wishlist.length} 件`, href: '/wishlist' as Href },
    { icon: 'ticket', label: '折價券', detail: `${coupons.length} 張・結帳自動套用`, href: '/coupons' as Href },
    { icon: 'coin', label: '點數明細', detail: member ? `${formatNumber(balance)} 點` : '登入後查看', href: '/points' as Href },
    { icon: 'drop', label: '美肌檔案', detail: state.profile ? profileSummary(state.profile) : '3 個問題，推薦更準', href: '/beauty-profile' as Href },
    { icon: 'store', label: '取貨門市', detail: store?.name ?? '尚未選擇', href: '/stores' as Href },
  ];

  return (
    <View style={styles.root}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 + insets.bottom }}>
        <View style={[styles.top, { paddingTop: Math.max(insets.top, 10) + 8 }]}>
          <View style={styles.grabber} />
          <View style={styles.topRow}>
            <WatsonsLogo height={20} />
            <View style={{ flex: 1 }} />
            <Press onPress={close} style={styles.close} accessibilityLabel="關閉">
              <Icon name="close" size={22} color={color.onDark} />
            </Press>
          </View>

          {member ? (
            <>
              <View style={styles.identity}>
                <View style={{ flex: 1 }}>
                  <T variant="eyebrow" color={color.gold}>
                    {tier.name}
                  </T>
                  <T variant="hero" color={color.onDark} style={{ marginTop: 6 }}>
                    {member.name}
                  </T>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 10 }}>
                    <T variant="figure" color={color.onDark}>
                      {formatNumber(balance)}
                    </T>
                    <T variant="labelS" color={color.onDark2}>
                      點・可折 ${Math.floor(balance / POINTS_PER_NT)}
                    </T>
                  </View>
                </View>
                <View style={[{ width: 104, height: 136, overflow: 'hidden' }, windowShape(104, 0.4)]}>
                  <Photo photo="campaignLeaf" style={StyleSheet.absoluteFill} contentPosition={{ top: '15%', left: '55%' }} />
                </View>
              </View>

              {/* Barcode plate — what the counter needs, first */}
              <View style={[styles.plate, { width: cardW }]}>
                <T variant="labelS" align="center">
                  結帳時出示會員條碼
                </T>
                <Barcode value={number} width={cardW - 64} height={72} style={{ marginTop: 12, alignSelf: 'center' }} />
                <T style={styles.plateNum} align="center">
                  {formatMemberNumber(number)}
                </T>
                <T variant="caption" align="center">
                  示意條碼，不可於門市使用
                </T>
              </View>

              {/* Tier progress */}
              <View style={styles.tier}>
                <View style={styles.tierTrack}>
                  <View style={[styles.tierFill, { width: `${Math.max(4, tier.progress * 100)}%` }]} />
                </View>
                <T variant="caption" color={color.onDark2} style={{ marginTop: 8 }}>
                  {tier.vip ? '你已是寵i VIP（示意）' : `再消費 $${formatNumber(tier.toNext)} 升級寵i VIP（示意）`}
                </T>
              </View>
            </>
          ) : (
            <View style={styles.identity}>
              <View style={{ flex: 1 }}>
                <T variant="eyebrow" color={color.gold}>
                  寵i 會員
                </T>
                <T variant="h1" color={color.onDark} style={{ marginTop: 8 }}>
                  一張條碼，{'\n'}點數自動累積
                </T>
                <T variant="bodyS" color={color.onDark2} style={{ marginTop: 8 }}>
                  入會禮 3,000 點、會員價、生日禮（示意）。
                </T>
                <Press onPress={() => setSignIn(true)} scaleTo={0.97} style={styles.join} accessibilityLabel="登入或註冊寵i會員">
                  <T variant="button" color={color.tealInk}>
                    登入／註冊
                  </T>
                </Press>
              </View>
              <View style={[{ width: 112, height: 150, overflow: 'hidden' }, windowShape(112, 0.4)]}>
                <Photo photo="campaignLeaf" style={StyleSheet.absoluteFill} contentPosition={{ top: '15%', left: '55%' }} />
              </View>
            </View>
          )}
        </View>

        <View style={styles.list}>
          {rows.map((r, i) => (
            <Press key={r.label} onPress={() => router.push(r.href)} scaleTo={0.99} style={[styles.row, i > 0 && styles.rule]} accessibilityLabel={`${r.label}，${r.detail}`}>
              <Icon name={r.icon} size={20} color={color.tealInk} strokeWidth={1.5} />
              <T variant="title" style={{ flex: 1 }}>
                {r.label}
              </T>
              <T variant="caption" numberOfLines={1} style={{ maxWidth: 170 }}>
                {r.detail}
              </T>
              <Icon name="chevronRight" size={15} color={color.muted} />
            </Press>
          ))}
        </View>

        <View style={styles.help}>
          {(
            [
              ['常見問題', () => setFaq(true)],
              ['線上客服', () => setSupport(true)],
              ['關於這個提案', () => setAbout(true)],
            ] as const
          ).map(([label, fn]) => (
            <Press key={label} onPress={fn} style={styles.helpLink} accessibilityLabel={label}>
              <T variant="label" color={color.ink2}>
                {label}
              </T>
            </Press>
          ))}
          {member ? (
            <Press
              onPress={() => {
                haptic.select();
                dispatch({ type: 'member/signOut' });
              }}
              style={styles.helpLink}
              accessibilityLabel="登出">
              <T variant="label" color={color.red}>
                登出
              </T>
            </Press>
          ) : null}
        </View>
      </ScrollView>

      <SignInSheet visible={signIn} onClose={() => setSignIn(false)} />
      <FaqSheet visible={faq} onClose={() => setFaq(false)} />
      <SupportSheet visible={support} onClose={() => setSupport(false)} onFaq={() => (setSupport(false), setFaq(true))} />
      <AboutSheet visible={about} onClose={() => setAbout(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.canvas },
  top: { backgroundColor: color.tealInk, paddingHorizontal: space.gutter, paddingBottom: space.xxl, borderBottomRightRadius: 64 },
  grabber: { alignSelf: 'center', width: 38, height: 4, borderRadius: 2, backgroundColor: color.lineDark, marginBottom: 10 },
  topRow: { flexDirection: 'row', alignItems: 'center' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  identity: { flexDirection: 'row', alignItems: 'flex-end', gap: space.lg, marginTop: space.lg },
  plate: { backgroundColor: color.white, borderRadius: radius.md, paddingVertical: space.lg, marginTop: space.xl },
  plateNum: { fontFamily: font.num, fontSize: 15, letterSpacing: 2, color: color.ink, marginTop: 6, marginBottom: 2 },
  tier: { marginTop: space.lg },
  tierTrack: { height: 3, backgroundColor: color.lineDark, borderRadius: 2 },
  tierFill: { height: 3, backgroundColor: color.gold, borderRadius: 2 },
  join: { alignSelf: 'flex-start', height: 48, paddingHorizontal: 28, borderRadius: 24, backgroundColor: color.onDark, justifyContent: 'center', marginTop: space.xl },
  list: { marginHorizontal: space.gutter, marginTop: space.xl },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 17, minHeight: 56 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  help: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginHorizontal: space.gutter, marginTop: space.xl, paddingTop: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  helpLink: { minHeight: 44, justifyContent: 'center', paddingRight: 20 },
});
