import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInUp, FadeOutUp, runOnJS, useAnimatedReaction, useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TopBar } from '@/components/chrome';
import { Chip, EmptyState, Photo, Press } from '@/components/primitives';
import { ProductCard } from '@/components/ProductCard';
import { Lockup, MechanicLedger, cleanCopy, cleanRules } from '@/components/promo/campaign';
import { Countdown, StatusLine } from '@/components/promo/cards';
import { Head, NextRow, useHeroBar } from '@/components/promo/editorial';
import { demoNow, endsAt, statusOf } from '@/components/promo/schedule';
import { BagBar } from '@/components/shell/Dock';
import { T } from '@/components/T';
import { campaignById, campaigns, categories, productsByIds } from '@/data/catalog';
import { illustrations } from '@/data/illustrations';
import type { Campaign } from '@/data/types';
import { color, font, layout, motion, space } from '@/theme';

/** The photograph's lower edge fades into the scrim token so the headline always reads. */
const CLEAR = color.scrim.replace(/[\d.]+\)$/, '0)');

export default function PromotionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const campaign = campaignById(String(id));
  if (!campaign) return <NotFound />;
  return <CampaignPage key={campaign.id} campaign={campaign} />;
}

function NotFound() {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <TopBar title="優惠活動" />
      <View style={{ paddingTop: insets.top + layout.appBarHeight + space.xxl }}>
        <EmptyState illustration={illustrations.gifts} title="找不到這個活動" body="活動可能已經結束，或連結有誤。看看其他正在進行的優惠。" action="全部優惠" onAction={() => router.replace('/offers' as Href)} />
      </View>
    </View>
  );
}

function useTicker(on: boolean) {
  const [now, setNow] = useState(demoNow);
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => setNow(demoNow()), 1000);
    return () => clearInterval(t);
  }, [on]);
  return now;
}

/**
 * 活動頁 — the photograph first, the offer as a typographic lockup, then the mechanic
 * worked out with a real product before any product is asked to sell itself.
 */
function CampaignPage({ campaign }: { campaign: Campaign }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<Animated.ScrollView>(null);
  const scrollY = useSharedValue(0);
  const heroH = Math.round(Math.min(width * 1.16, 500)) + insets.top;
  const barH = insets.top + layout.appBarHeight;
  useHeroBar(scrollY, heroH - barH - 40);

  const items = useMemo(() => productsByIds(campaign.productIds), [campaign.productIds]);
  const cats = useMemo(() => categories.map((c) => ({ ...c, count: items.filter((p) => p.category === c.id).length })).filter((c) => c.count > 0), [items]);
  const [cat, setCat] = useState<string>('all');
  const shown = cat === 'all' ? items : items.filter((p) => p.category === cat);
  const shownIds = shown.map((p) => p.id);
  const colW = (width - space.gutter * 2 - 14) / 2;

  const status = statusOf(campaign);
  const end = endsAt(campaign, demoNow());
  const showCountdown = status.live && status.daysLeft !== null && status.daysLeft <= 7 && !!end;
  const now = useTicker(showCountdown);
  const index = campaigns.findIndex((c) => c.id === campaign.id);
  const others = [1, 2, 3].map((n) => campaigns[(index + n) % campaigns.length]).filter((c) => c.id !== campaign.id);
  const rules = [`活動期間：${campaign.period}`, ...cleanRules(campaign)];
  const hasCoupon = !!campaign.code;

  // Category chips pin under the app bar once the inline row scrolls away.
  const [sectionY, setSectionY] = useState(99999);
  const [chipsLocal, setChipsLocal] = useState(0);
  const chipsY = sectionY + chipsLocal;
  const [stuck, setStuck] = useState(false);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  useAnimatedReaction(
    () => scrollY.value > chipsY - barH,
    (v, prev) => {
      if (v !== prev) runOnJS(setStuck)(v);
    },
    [chipsY, barH],
  );
  const pick = (id: string) => {
    setCat(id);
    if (stuck) scrollRef.current?.scrollTo({ y: chipsY - barH, animated: true });
  };
  const chips =
    cats.length > 1 ? (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label="全部" count={items.length} selected={cat === 'all'} onPress={() => pick('all')} />
        {cats.map((c) => (
          <Chip key={c.id} label={c.name} count={c.count} selected={cat === c.id} onPress={() => pick(c.id)} />
        ))}
      </ScrollView>
    ) : null;

  return (
    <View style={styles.root}>
      <Animated.ScrollView ref={scrollRef} onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}>
        {/* ——— Photographic hero ——— */}
        <View style={[styles.hero, { height: heroH, borderBottomRightRadius: Math.round(width * 0.3) }]}>
          <Photo photo={campaign.cover} style={StyleSheet.absoluteFill} priority="high" />
          <LinearGradient colors={[CLEAR, color.scrim]} locations={[0.3, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />
          <View style={styles.heroCopy}>
            <T variant="eyebrow" color={color.onDark2}>
              {campaign.kicker}
            </T>
            <T variant="display" color={color.onDark} style={{ marginTop: 6 }} accessibilityRole="header">
              {campaign.title}
            </T>
            <View style={{ marginTop: 4 }}>
              <Lockup text={campaign.headline} />
              <View style={styles.redRule} />
            </View>
            <View style={{ marginTop: 14 }}>
              <StatusLine status={status} period={campaign.period} />
            </View>
          </View>
        </View>

        {/* ——— What it is ——— */}
        <View style={styles.lede}>
          <T variant="body" color={color.ink} style={styles.ledeText}>
            {cleanCopy(campaign.description)}
          </T>
          {hasCoupon ? (
            <View style={styles.auto}>
              <View style={styles.signal} />
              <T variant="label" style={{ flex: 1 }}>
                不用輸入代碼，結帳時自動套用。
              </T>
            </View>
          ) : null}
          {showCountdown && end ? (
            <View style={{ marginTop: space.xl }}>
              <Countdown end={end} now={now} />
            </View>
          ) : null}
        </View>

        {/* ——— The mechanic, worked out ——— */}
        <View style={styles.section}>
          <T variant="eyebrow" style={{ marginBottom: 8 }}>
            算給你看
          </T>
          <MechanicLedger campaign={campaign} />
        </View>

        {/* ——— Rules ——— */}
        <View style={styles.section}>
          <T variant="h2" accessibilityRole="header">
            活動辦法
          </T>
          <View style={{ marginTop: space.sm }}>
            {rules.map((r, i) => (
              <View key={r} style={[styles.ruleRow, i > 0 && styles.rule]}>
                <T style={styles.ruleNum}>{String(i + 1).padStart(2, '0')}</T>
                <T variant="body" color={color.ink} style={{ flex: 1 }}>
                  {r}
                </T>
              </View>
            ))}
          </View>
          <T variant="caption" style={{ marginTop: space.md }}>
            活動內容為學術原型示意，實際辦法以屈臣氏官方公告為準。
          </T>
        </View>

        {/* ——— Products ——— */}
        <View style={styles.products} onLayout={(e) => setSectionY(e.nativeEvent.layout.y)}>
          <Head title="活動商品" note={`${shown.length} 件・點開可左右比較`} />
          {chips ? <View onLayout={(e) => setChipsLocal(e.nativeEvent.layout.y)}>{chips}</View> : null}
          {shown.length ? (
            <View style={styles.columns}>
              {[0, 1].map((col) => (
                <View key={col} style={{ width: colW, marginTop: col ? 34 : 0, gap: 26 }}>
                  {shown
                    .filter((_, i) => i % 2 === col)
                    .map((p, i) => (
                      <Animated.View key={`${cat}-${p.id}`} entering={FadeIn.duration(motion.base).delay(Math.min(i, 6) * 50)}>
                        <ProductCard product={p} width={colW} siblings={shownIds} />
                      </Animated.View>
                    ))}
                </View>
              ))}
            </View>
          ) : (
            <EmptyState illustration={illustrations.shopping} title="商品準備中" body="這個活動的商品即將上架，先看看其他優惠。" />
          )}
        </View>

        {/* ——— Elsewhere ——— */}
        <View style={styles.section}>
          <View style={styles.otherHead}>
            <T variant="h2" accessibilityRole="header">
              其他活動
            </T>
            <Press onPress={() => router.push('/offers' as Href)} style={{ minHeight: 36, justifyContent: 'center' }} accessibilityLabel="全部優惠">
              <T variant="labelS" color={color.tealDeep}>
                全部優惠
              </T>
            </Press>
          </View>
          {others.map((c, i) => (
            <NextRow key={c.id} first={i === 0} photo={c.cover} title={c.title} detail={`${c.headline}・${c.period}`} onPress={() => router.replace(`/promotion/${c.id}` as Href)} label={`${c.title}：${c.headline}`} />
          ))}
        </View>
      </Animated.ScrollView>

      {stuck && chips ? (
        <Animated.View entering={FadeInUp.duration(motion.fast)} exiting={FadeOutUp.duration(motion.fast)} style={[styles.stickyChips, { top: barH }]}>
          {chips}
        </Animated.View>
      ) : null}

      <TopBar title={campaign.title} overlay scrollY={scrollY} threshold={heroH - barH} />
      <BagBar bottom={Math.max(insets.bottom, 14) + 6} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.canvas },
  hero: { overflow: 'hidden', backgroundColor: color.tealInk },
  heroCopy: { position: 'absolute', left: space.gutter, right: space.gutter + 24, bottom: 30 },
  redRule: { width: 44, height: 2, backgroundColor: color.logoRed, marginTop: 4 },
  lede: { paddingHorizontal: space.gutter, paddingTop: space.xxl },
  ledeText: { fontSize: 15, lineHeight: 26 },
  auto: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: space.lg },
  signal: { width: 14, height: 2, backgroundColor: color.teal },
  section: { marginTop: space.xxxl, paddingTop: space.xl, marginHorizontal: space.gutter, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  ruleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 14, paddingVertical: 12 },
  ruleNum: { fontFamily: font.numLight, fontSize: 20, lineHeight: 24, color: color.tealDeep, width: 30, fontVariant: ['tabular-nums', 'lining-nums'] },
  products: { marginTop: space.xxxl, paddingTop: space.xl, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  chips: { paddingHorizontal: space.gutter, gap: space.sm, paddingVertical: space.sm },
  columns: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.gutter, marginTop: space.md },
  otherHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  stickyChips: { position: 'absolute', left: 0, right: 0, zIndex: 9, backgroundColor: color.white, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
});
