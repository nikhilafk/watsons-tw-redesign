import { router, type Href } from 'expo-router';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useToast } from '@/components/chrome';
import { Icon } from '@/components/Icon';
import { Photo, Press, ProductImage, Reveal } from '@/components/primitives';
import { useProductSheet } from '@/components/product/ProductSheet';
import { CampaignArt, sealText } from '@/components/promo/CampaignArt';
import { T } from '@/components/T';
import { campaigns, coupons } from '@/data/catalog';
import { products } from '@/data/products';
import { haptic } from '@/lib/haptics';
import { POINTS_PER_NT, formatNumber, offerFor, pointsBalance, useBag, useStore } from '@/store/store';
import { color, font, layout, radius, space, windowShape } from '@/theme';

/**
 * 優惠 — every way to save in one place, and none of it needs a typed code:
 * the bag picks the best coupon by itself and says what it did.
 */
export default function Offers() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { state, dispatch } = useStore();
  const bag = useBag();
  const sheet = useProductSheet();
  const toast = useToast();
  const balance = pointsBalance(state.points);
  const [featured, ...rest] = campaigns;
  const colW = (width - space.gutter * 2 - 14) / 2;
  const multi = products.filter((p) => p.promos.includes('bogo') || p.promos.includes('second50'));
  const multiIds = multi.map((p) => p.id);

  return (
    <ScrollView style={styles.root} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: layout.dockClearance + 70 + insets.bottom }}>
      {/* Wallet statement */}
      <View style={[styles.top, { paddingTop: insets.top + 18 }]}>
        <T variant="eyebrow" color={color.onDark2}>
          優惠
        </T>
        <T variant="display" color={color.onDark} style={styles.title}>
          不用記代碼，{'\n'}結帳自動最划算。
        </T>
        <View style={styles.wallet}>
          {(
            [
              [String(coupons.length), '張折價券待命', color.onDark],
              [`$${state.member ? Math.floor(balance / POINTS_PER_NT) : 0}`, state.member ? '寵i 點數可折' : '登入後點數可折', color.onDark],
              [`$${formatNumber(bag.savings + bag.discount)}`, '購物袋已省', color.gold],
            ] as [string, string, string][]
          ).map(([figure, label, tone], i) => (
            <View key={label} style={[styles.walletCell, i > 0 && styles.walletRule]}>
              {/* Long amounts step down a size rather than wrap mid-number. */}
              <T variant="numL" color={tone} numberOfLines={1} style={figure.length > 5 ? { fontSize: 29, lineHeight: 34 } : figure.length > 4 ? { fontSize: 34, lineHeight: 38 } : null}>
                {figure}
              </T>
              <T variant="caption" color={color.onDark2} numberOfLines={1}>
                {label}
              </T>
            </View>
          ))}
        </View>
      </View>

      {/* Coupons, with their live status against the current bag */}
      <View style={styles.head}>
        <T variant="h2">你的折價券</T>
        <T variant="caption">結帳自動套用最划算的一張</T>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.gutter, gap: 12, paddingVertical: 8 }}>
        {coupons.map((c) => {
          const applied = bag.coupon?.code === c.code && bag.discount > 0;
          const gap = Math.max(0, c.minSpend - bag.subtotal);
          const status = applied ? '已套用在購物袋' : c.memberOnly && !state.member ? '登入寵i會員即可用' : bag.itemCount === 0 ? `滿 $${formatNumber(c.minSpend)} 自動套用` : gap > 0 ? `再買 $${formatNumber(gap)} 可用` : c.expressOnly && bag.delivery !== 'express' ? '選閃電送即可用' : '可用，已選更划算的';
          return (
            <View key={c.code} style={[styles.ticket, applied && styles.ticketOn]} accessibilityLabel={`${c.title}，${status}`}>
              <View style={styles.ticketLeft}>
                <T style={styles.ticketCur}>NT$</T>
                <T style={styles.ticketAmount}>{c.discount}</T>
              </View>
              <View style={styles.ticketPerf} />
              <View style={{ flex: 1, paddingLeft: 14, justifyContent: 'center' }}>
                <T variant="label" numberOfLines={1}>
                  {c.title}
                </T>
                <T variant="caption" numberOfLines={1}>
                  {c.note}・至 {c.expires.slice(5)}
                </T>
                <View style={styles.ticketStatus}>
                  {applied ? <Icon name="check" size={12} color={color.tealDeep} strokeWidth={2.2} /> : null}
                  <T variant="tag" color={applied ? color.tealDeep : color.ink2}>
                    {status}
                  </T>
                </View>
              </View>
              <View style={[styles.notch, { top: -8 }]} />
              <View style={[styles.notch, { bottom: -8 }]} />
            </View>
          );
        })}
      </ScrollView>

      {/* Campaigns: one lead, then a staggered pair of columns */}
      <View style={styles.head}>
        <T variant="h2">本週活動</T>
        <T variant="caption">{campaigns.length} 檔進行中</T>
      </View>
      <View style={{ paddingHorizontal: space.gutter }}>
        <CampaignArt campaign={featured} width={width - space.gutter * 2} height={Math.round((width - space.gutter * 2) * 0.92)} />
      </View>
      <View style={styles.columns}>
        {[0, 1].map((col) => (
          <View key={col} style={{ width: colW, marginTop: col ? 34 : 0, gap: 22 }}>
            {rest
              .filter((_, i) => i % 2 === col)
              .map((c, i) => (
                <Reveal key={c.id} index={i}>
                  <Press onPress={() => router.push(`/promotion/${c.id}` as Href)} scaleTo={0.97} accessibilityLabel={`${c.title}：${c.headline}，${c.period}`}>
                    <View style={[{ width: colW, height: Math.round(colW * 1.3), overflow: 'hidden', backgroundColor: color.stage }, windowShape(colW, 0.3)]}>
                      <Photo photo={c.cover} style={StyleSheet.absoluteFill} />
                      <View style={styles.posterSeal}>
                        <T style={styles.posterSealText} align="center">
                          {sealText(c)}
                        </T>
                      </View>
                    </View>
                    <T variant="h3" style={{ marginTop: 10 }}>
                      {c.title}
                    </T>
                    <T variant="bodyS" color={color.ink} numberOfLines={1}>
                      {c.headline}
                    </T>
                    <T variant="caption" numberOfLines={1} style={{ marginTop: 2 }}>
                      {c.period}
                    </T>
                  </Press>
                </Reveal>
              ))}
          </View>
        ))}
      </View>

      {/* Multi-buy, with the arithmetic done */}
      <View style={styles.head}>
        <T variant="h2">帶兩件更划算</T>
        <T variant="caption">幫你算好每件多少</T>
      </View>
      <View style={styles.multi}>
        {multi.map((p, i) => {
          const price = p.sizes[0].price;
          const offer = offerFor(p, price)!;
          const needsChoice = (p.shades?.length ?? 0) > 1 || p.sizes.length > 1;
          const avg = p.promos.includes('bogo') ? price / 2 : price * 0.75;
          return (
            <View key={p.id} style={[styles.multiRow, i > 0 && styles.rule]}>
              <Press onPress={() => sheet.open(p.id, multiIds)} scaleTo={0.985} style={styles.multiMain} accessibilityLabel={`${p.name}，${offer.title}，平均每件 ${Math.round(avg)} 元`}>
                <View style={styles.multiStage}>
                  <ProductImage image={p.image} style={{ width: 38, height: 50 }} />
                </View>
                <View style={{ flex: 1 }}>
                  <T variant="tag" color={color.tealDeep}>
                    {offer.title.replace(/ /g, '')}
                  </T>
                  <T variant="name" numberOfLines={1} style={{ marginTop: 1 }}>
                    {p.name}
                  </T>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 2 }}>
                    <T variant="caption">平均每件</T>
                    <View style={styles.avg}>
                      <T variant="price">${formatNumber(avg)}</T>
                    </View>
                    <T variant="caption" style={{ textDecorationLine: 'line-through' }}>
                      ${formatNumber(price)}
                    </T>
                  </View>
                </View>
              </Press>
              <Press
                onPress={() => {
                  if (needsChoice) return sheet.open(p.id, multiIds);
                  haptic.success();
                  dispatch({ type: 'bag/add', productId: p.id, sizeId: p.sizes[0].id, qty: 2 });
                  toast.show({ title: '已放入 2 件', body: `${p.name}・${offer.title}`, image: p.image });
                }}
                scaleTo={0.92}
                style={styles.take}
                accessibilityLabel={`放入 2 件：${p.name}`}>
                <T variant="labelS" color={color.onDark}>
                  帶 2 件
                </T>
              </Press>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.canvas },
  top: { backgroundColor: color.tealInk, paddingHorizontal: space.gutter, paddingBottom: space.xxl, borderBottomLeftRadius: 56 },
  title: { marginTop: 10, fontSize: 32, lineHeight: 44 },
  wallet: { flexDirection: 'row', marginTop: space.xxl },
  walletCell: { flex: 1, minWidth: 0 },
  walletRule: { borderLeftWidth: StyleSheet.hairlineWidth, borderColor: color.lineDark, paddingLeft: 14 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: space.gutter, marginTop: space.xxxl, marginBottom: 12 },
  ticket: { width: 262, height: 96, flexDirection: 'row', backgroundColor: color.porcelain, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong, paddingRight: 12 },
  ticketOn: { borderColor: color.tealDeep, borderWidth: 1.5 },
  ticketLeft: { width: 92, alignItems: 'center', justifyContent: 'center' },
  ticketCur: { fontFamily: font.num, fontSize: 10, letterSpacing: 1, color: color.ink2 },
  ticketAmount: { fontFamily: font.numLight, fontSize: 40, lineHeight: 44, color: color.ink },
  ticketPerf: { width: 0, borderLeftWidth: 1, borderStyle: 'dashed', borderColor: color.lineStrong, marginVertical: 14 },
  ticketStatus: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8 },
  notch: { position: 'absolute', left: 84, width: 16, height: 16, borderRadius: 8, backgroundColor: color.canvas, borderWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  columns: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.gutter, marginTop: 22 },
  posterSeal: { position: 'absolute', right: 10, bottom: 10, width: 54, height: 54, borderRadius: 27, backgroundColor: color.porcelain, alignItems: 'center', justifyContent: 'center' },
  posterSealText: { fontFamily: font.display, fontSize: 11.5, lineHeight: 15, color: color.ink },
  multi: { marginHorizontal: space.gutter, backgroundColor: color.porcelain, borderRadius: radius.lg, paddingHorizontal: space.lg },
  multiRow: { flexDirection: 'row', alignItems: 'center' },
  multiMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  multiStage: { width: 52, height: 62, borderRadius: 8, backgroundColor: color.stage, alignItems: 'center', justifyContent: 'center' },
  avg: { borderBottomWidth: 2, borderBottomColor: color.logoRed },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  take: { height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: color.tealInk, justifyContent: 'center', marginLeft: 10 },
});
