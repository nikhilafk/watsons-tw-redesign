import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TopBar, useToast } from '@/components/chrome';
import { Icon } from '@/components/Icon';
import { EmptyState, Photo, Press, Reveal } from '@/components/primitives';
import { ProductCard } from '@/components/ProductCard';
import { Head, NextRow } from '@/components/promo/editorial';
import { BagBar } from '@/components/shell/Dock';
import { T } from '@/components/T';
import { productsByIds, stories, storyById } from '@/data/catalog';
import { illustrations } from '@/data/illustrations';
import { needs } from '@/data/needs';
import type { Product, Story } from '@/data/types';
import { haptic } from '@/lib/haptics';
import { formatNumber, useStore } from '@/store/store';
import { color, font, layout, motion, space, windowShape } from '@/theme';

export default function StoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const story = storyById(String(id));
  if (!story) return <NotFound />;
  return <StoryPage key={story.id} story={story} />;
}

function NotFound() {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <TopBar title="好文推薦" />
      <View style={{ paddingTop: insets.top + layout.appBarHeight + space.xxl }}>
        <EmptyState illustration={illustrations.selfCare} title="找不到這篇文章" body="文章可能已下架，或連結有誤。從課題開始，也能找到顧問的建議。" action="看看課題" onAction={() => router.replace('/needs' as Href)} />
      </View>
    </View>
  );
}

/** "1　溫和清潔" → "溫和清潔" (sections are numbered by the layout). */
const cleanHeading = (h: string) => h.replace(/^\s*\d+[\s　.、]*/, '');
/** Break long headlines after the first full-width ？ or ， so no line ends with an orphan glyph. */
const balanceTitle = (t: string) => {
  if (t.length <= 10) return t;
  if (/[？，][^？，]/.test(t)) return t.replace(/([？，])(?=.)/, '$1\n');
  const spaces = [...t.matchAll(/ /g)].map((m) => m.index ?? 0);
  if (!spaces.length) return t;
  const mid = t.length / 2;
  const at = spaces.reduce((a, b) => (Math.abs(b - mid) < Math.abs(a - mid) ? b : a));
  return `${t.slice(0, at)}\n${t.slice(at + 1)}`;
};
const singleOption = (p: Product) => p.sizes.length === 1 && (p.shades?.length ?? 0) <= 1;

/**
 * 好文 — a magazine opener (headline, standfirst, then the photograph in a window that
 * runs off the page), numbered sections on hairlines, and the products the piece
 * mentions waiting at the end: tap one and its neighbours are a swipe away.
 */
function StoryPage({ story }: { story: Story }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { dispatch } = useStore();
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  const barH = insets.top + layout.appBarHeight;
  const items = useMemo(() => productsByIds(story.productIds), [story.productIds]);
  const ids = items.map((p) => p.id);
  const addable = items.filter(singleOption);
  const addTotal = addable.reduce((s, p) => s + p.sizes[0].price, 0);
  const idx = stories.findIndex((s) => s.id === story.id);
  const next = stories[(idx + 1) % stories.length];
  const need = needs.find((n) => n.storyId === story.id);
  const coverW = width - space.gutter;
  const coverH = Math.round(coverW * 1.02);
  const railW = Math.round(Math.min(168, width * 0.42));
  const inlineW = Math.round((width - space.gutter * 2) * 0.82);

  const addAll = () => {
    haptic.success();
    addable.forEach((p) => dispatch({ type: 'bag/add', productId: p.id, sizeId: p.sizes[0].id }));
    toast.show({ title: `已放入 ${addable.length} 件`, body: story.title, image: addable[0]?.image, action: { label: '看購物袋', href: '/bag' } });
  };

  return (
    <View style={styles.root}>
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: barH, paddingBottom: insets.bottom + 120 }}>
        {/* ——— Opener ——— */}
        <View style={styles.opener}>
          <T variant="eyebrow">
            好文推薦・{story.readMinutes} 分鐘
          </T>
          <T variant="hero" style={styles.title} accessibilityRole="header">
            {balanceTitle(story.title)}
          </T>
          <T variant="body" color={color.ink} style={styles.dek}>
            {story.dek}
          </T>
          <View style={styles.byline}>
            <View style={styles.signal} />
            <T variant="caption" color={color.ink2}>
              屈臣氏美容顧問・{story.body.length} 個重點
            </T>
          </View>
        </View>
        <Animated.View entering={FadeIn.duration(motion.slow)} style={[styles.cover, { width: coverW, height: coverH, borderTopLeftRadius: Math.round(coverW * 0.34) }]}>
          <Photo photo={story.cover} style={StyleSheet.absoluteFill} priority="high" />
        </Animated.View>

        {/* ——— Body ——— */}
        <View style={styles.body}>
          {story.body.map((section, i) => (
            <Reveal key={i} index={i} style={[styles.part, i > 0 && styles.rule]}>
              <T style={styles.num} accessibilityElementsHidden>
                {String(i + 1).padStart(2, '0')}
              </T>
              {section.heading ? (
                <T variant="h1" style={{ marginTop: 2 }} accessibilityRole="header">
                  {cleanHeading(section.heading)}
                </T>
              ) : null}
              <T variant="body" color={color.ink} style={styles.para}>
                {section.text}
              </T>
              {section.image ? (
                <View style={[styles.inline, { width: inlineW, height: Math.round(inlineW * 0.78), alignSelf: i % 2 ? 'flex-end' : 'flex-start' }, windowShape(inlineW, 0.3)]}>
                  <Photo photo={section.image} style={StyleSheet.absoluteFill} />
                </View>
              ) : null}
            </Reveal>
          ))}
          <View style={[styles.signoff, styles.rule]}>
            <Icon name="leaf" size={16} color={color.ink2} strokeWidth={1.5} />
            <T variant="caption" color={color.ink2} style={{ flex: 1 }}>
              內容為一般保養資訊，不能取代醫療建議；肌膚不適請諮詢醫師或門市藥師。
            </T>
          </View>
        </View>

        {/* ——— Mentioned products ——— */}
        {items.length ? (
          <View style={styles.shelf}>
            <Head title="文中提到的" note={`${items.length} 件・點開可左右比較`} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.gutter, gap: 14 }}>
              {items.map((p) => (
                <ProductCard key={p.id} product={p} variant="rail" width={railW} siblings={ids} />
              ))}
            </ScrollView>
            {addable.length > 1 ? (
              <View style={styles.take}>
                <View style={{ flex: 1 }}>
                  <T variant="caption">
                    {addable.length} 件一起帶{addable.length < items.length ? '・其餘需選色號' : ''}
                  </T>
                  <T variant="priceL" style={{ fontSize: 22, lineHeight: 26 }}>
                    ${formatNumber(addTotal)}
                  </T>
                </View>
                <Press onPress={addAll} scaleTo={0.97} style={styles.takeBtn} accessibilityLabel={`${addable.length} 件放入購物袋，共 ${addTotal} 元`}>
                  <T variant="button" color={color.onDark}>
                    放入購物袋
                  </T>
                </Press>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* ——— Onward ——— */}
        <View style={styles.onward}>
          {need ? <NextRow first photo={need.photo} eyebrow="照著做" title={`課題：${need.title}`} detail={need.tagline} onPress={() => router.push(`/need/${need.id}` as Href)} /> : null}
          {next && next.id !== story.id ? <NextRow first={!need} photo={next.cover} eyebrow="下一篇" title={next.title} detail={`${next.readMinutes} 分鐘`} onPress={() => router.replace(`/story/${next.id}` as Href)} /> : null}
        </View>
      </Animated.ScrollView>

      <TopBar title={story.title} overlay scrollY={scrollY} threshold={150} />
      <BagBar bottom={Math.max(insets.bottom, 14) + 6} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.canvas },
  opener: { paddingHorizontal: space.gutter, paddingTop: space.md },
  title: { marginTop: 10, fontSize: 32, lineHeight: 43 },
  dek: { marginTop: space.md, fontSize: 15, lineHeight: 26 },
  byline: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: space.lg },
  signal: { width: 14, height: 2, backgroundColor: color.teal },
  cover: { alignSelf: 'flex-end', marginTop: space.xxl, overflow: 'hidden', borderBottomLeftRadius: 12, backgroundColor: color.stage },
  body: { paddingHorizontal: space.gutter, marginTop: space.lg },
  part: { paddingTop: space.xl, paddingBottom: space.xxl },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  num: { fontFamily: font.numLight, fontSize: 40, lineHeight: 44, color: color.tealDeep, fontVariant: ['tabular-nums', 'lining-nums'] },
  para: { marginTop: space.sm, fontSize: 15, lineHeight: 27 },
  inline: { marginTop: space.xl, overflow: 'hidden', backgroundColor: color.stage },
  signoff: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingTop: space.lg },
  shelf: { marginTop: space.xxxl },
  take: { flexDirection: 'row', alignItems: 'center', gap: 18, marginHorizontal: space.gutter, marginTop: space.xl, paddingTop: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  takeBtn: { height: 50, paddingHorizontal: 26, borderRadius: 25, backgroundColor: color.tealInk, alignItems: 'center', justifyContent: 'center' },
  onward: { marginHorizontal: space.gutter, marginTop: space.xxxl, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
});
