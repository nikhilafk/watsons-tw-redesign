import { router, type Href } from 'expo-router';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { brandCount, brandLocalName, brandsByDepth, productsOfBrand } from '@/components/browse/data';
import { brandPhoto, pad2 } from '@/components/browse/meta';
import { BarSearch, BrandMark, IndexHead, QuietBar, Window } from '@/components/browse/parts';
import { Icon } from '@/components/Icon';
import { ContactShadow, Press, ProductImage } from '@/components/primitives';
import { T } from '@/components/T';
import { brands } from '@/data/brands';
import { products } from '@/data/products';
import type { Brand } from '@/data/types';
import { haptic } from '@/lib/haptics';
import { color, font, layout, leaf, motion, space, windowShape } from '@/theme';

const letterOf = (b: Brand) => {
  const ch = b.nameEn.normalize('NFKD').replace(/[̀-ͯ]/g, '').trim().charAt(0).toUpperCase();
  return /[A-Z]/.test(ch) ? ch : '#';
};

/**
 * 品牌 — a directory, not a wall of colour. A few brands are introduced the way a magazine
 * would (photograph in a window, logo on porcelain, real packs); the rest is an A–Z index
 * with sticky letters and a thumb-draggable quick index.
 */
export default function BrandsScreen() {
  const insets = useSafeAreaInsets();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef<Record<string, number>>({});
  const [bubble, setBubble] = useState<string | null>(null);
  const [showIndex, setShowIndex] = useState(false);
  const [solid, setSolid] = useState(false);

  const groups = useMemo(() => {
    const map = new Map<string, Brand[]>();
    const sorted = [...brands].sort((a, b) => a.nameEn.localeCompare(b.nameEn, 'en', { sensitivity: 'base' }));
    for (const b of sorted) {
      const l = letterOf(b);
      map.set(l, [...(map.get(l) ?? []), b]);
    }
    return [...map.entries()].sort(([a], [b]) => (a === '#' ? 1 : b === '#' ? -1 : a.localeCompare(b)));
  }, []);
  const letters = groups.map(([l]) => l);
  const sticky = groups.map((_, i) => 1 + i * 2);

  const jump = (l: string) => {
    const y = offsets.current[l];
    if (y === undefined) return;
    if (bubble !== l) haptic.select();
    setBubble(l);
    scroller.current?.scrollTo({ y, animated: false });
  };

  return (
    <View style={styles.screen}>
      <QuietBar title="品牌" solid={solid} right={<BarSearch />} />
      <ScrollView
        ref={scroller}
        style={{ marginTop: insets.top + layout.appBarHeight }}
        contentContainerStyle={{ paddingBottom: insets.bottom + space.xxxl }}
        stickyHeaderIndices={sticky}
        scrollEventThrottle={64}
        onScroll={(e) => {
          const y = e.nativeEvent.contentOffset.y;
          if (y > 80 !== solid) setSolid(y > 80);
          if (y > 420 !== showIndex) setShowIndex(y > 420);
        }}
        showsVerticalScrollIndicator={false}>
        <View>
          <View style={{ paddingHorizontal: space.gutter }}>
            <T variant="eyebrow">品牌</T>
            <T variant="display" accessibilityRole="header" style={styles.title}>
              先找品牌，{'\n'}再挑商品。
            </T>
            <T variant="body" style={{ marginTop: 10 }}>
              {brands.length} 個品牌・{products.length} 件商品，依字母排好。
            </T>
          </View>
          <Featured />
          <IndexHead label="A – Z" note={`${brands.length} 個`} style={{ marginTop: space.xxxl, marginBottom: 4 }} />
        </View>
        {groups.flatMap(([letter, list]) => [
          <View key={`h-${letter}`} style={styles.letterHead} onLayout={(e) => (offsets.current[letter] = e.nativeEvent.layout.y)}>
            <T style={styles.letter}>{letter}</T>
            <View style={styles.letterRule} />
          </View>,
          <View key={`g-${letter}`} style={styles.group}>
            {list.map((b, i) => (
              <BrandRow key={b.id} brand={b} first={i === 0} />
            ))}
          </View>,
        ])}
        <T variant="caption" style={styles.legal}>
          品牌名稱與商標屬各品牌所有；本 App 為非官方學術設計提案。
        </T>
      </ScrollView>

      {showIndex || bubble ? <QuickIndex letters={letters} onPick={jump} onEnd={() => setBubble(null)} top={insets.top + layout.appBarHeight} /> : null}
      {bubble ? (
        <Animated.View entering={FadeIn.duration(motion.fast)} exiting={FadeOut.duration(motion.base)} style={[styles.bubble, windowShape(76)]} pointerEvents="none">
          <T style={styles.bubbleText}>{bubble}</T>
        </Animated.View>
      ) : null}
    </View>
  );
}

// ——— 焦點品牌: an editorial spread per brand ——————————————————————————————————
function Featured() {
  const { width } = useWindowDimensions();
  const cardW = width - space.gutter * 2 - 26;
  const featured = brandsByDepth.filter((b) => b.cover).slice(0, 5);
  const [page, setPage] = useState(0);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / (cardW + space.lg));
    if (i !== page) setPage(Math.max(0, Math.min(featured.length - 1, i)));
  };
  const winW = Math.round(cardW * 0.54);
  const winH = Math.round(winW * 1.26);

  return (
    <View style={{ marginTop: space.xxl }}>
      <View style={styles.featHead}>
        <T variant="eyebrow">焦點品牌</T>
        <T style={styles.pager}>
          {pad2(page + 1)} <T style={[styles.pager, { color: color.muted }]}>/ {pad2(featured.length)}</T>
        </T>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={cardW + space.lg} decelerationRate="fast" onScroll={onScroll} scrollEventThrottle={32} contentContainerStyle={{ paddingHorizontal: space.gutter, gap: space.lg }}>
        {featured.map((b) => {
          const items = productsOfBrand(b.id).slice(0, 2);
          return (
            <Press key={b.id} onPress={() => router.push(`/brand/${b.id}` as Href)} scaleTo={0.98} style={{ width: cardW, height: winH + 12 }} accessibilityLabel={`${b.name}，${b.tagline}`}>
              <Window photo={brandPhoto(b)} width={winW} height={winH} />
              <View style={[styles.featCopy, { left: winW + 18, height: winH }]}>
                <BrandMark brand={b} width={Math.min(108, cardW - winW - 18)} height={30} align="left" />
                <View style={[styles.accent, { backgroundColor: b.accent }]} />
                <T variant="h2" numberOfLines={1}>
                  {brandLocalName(b)}
                </T>
                <T variant="caption" numberOfLines={3} style={{ marginTop: 4 }}>
                  {b.tagline}
                </T>
                <T variant="labelS" color={color.tealDeep} style={{ marginTop: 'auto' }}>
                  {b.origin}・{brandCount[b.id] ?? 0} 件
                </T>
              </View>
              <View style={[styles.featProducts, { left: winW - 54 }]} pointerEvents="none">
                {items.map((p, i) => (
                  <View key={p.id} style={{ marginLeft: i ? -12 : 0 }}>
                    <ProductImage image={p.image} style={{ width: i ? 46 : 58, height: i ? 62 : 78 }} />
                    <ContactShadow width={i ? 30 : 38} opacity={0.2} style={{ marginTop: -3 }} />
                  </View>
                ))}
              </View>
            </Press>
          );
        })}
      </ScrollView>
    </View>
  );
}

// ——— Directory row ————————————————————————————————————————————————————————
function BrandRow({ brand, first }: { brand: Brand; first: boolean }) {
  const count = brandCount[brand.id] ?? 0;
  const local = brandLocalName(brand);
  return (
    <Press onPress={() => router.push(`/brand/${brand.id}` as Href)} scaleTo={0.985} style={[styles.row, !first && styles.rowRule]} accessibilityLabel={`${brand.name}，${count} 件商品`}>
      <View style={[styles.plaque, leaf(16, 4)]}>
        <BrandMark brand={brand} width={62} height={22} />
      </View>
      <View style={{ flex: 1 }}>
        <T variant="label" numberOfLines={1}>
          {brand.nameEn}
        </T>
        <T variant="caption" numberOfLines={1} style={{ marginTop: 1 }}>
          {[local !== brand.nameEn ? local : null, brand.origin].filter(Boolean).join('・')}
        </T>
      </View>
      <T style={styles.count}>{count}</T>
      <T variant="caption">件</T>
      <Icon name="chevronRight" size={14} color={color.muted} />
    </Press>
  );
}

// ——— Right-edge quick index (tap or drag) ————————————————————————————————————
function QuickIndex({ letters, onPick, onEnd, top }: { letters: string[]; onPick: (l: string) => void; onEnd: () => void; top: number }) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const frame = useRef({ y: 0, h: 1 });
  const measure = () => ref.current?.measureInWindow((_x: number, y: number, _w: number, h: number) => (frame.current = { y, h: Math.max(1, h) }));
  const pick = (pageY: number) => {
    const i = Math.floor(((pageY - frame.current.y) / frame.current.h) * letters.length);
    const l = letters[Math.max(0, Math.min(letters.length - 1, i))];
    if (l) onPick(l);
  };
  return (
    <Animated.View entering={FadeIn.duration(motion.base)} exiting={FadeOut.duration(motion.fast)} style={[styles.index, { top: top + 56 }]} pointerEvents="box-none">
      <View
        ref={ref}
        onLayout={measure}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(e) => {
          measure();
          pick(e.nativeEvent.pageY);
        }}
        onResponderMove={(e) => pick(e.nativeEvent.pageY)}
        onResponderRelease={onEnd}
        onResponderTerminate={onEnd}
        accessibilityRole="adjustable"
        accessibilityLabel="品牌字母索引"
        style={styles.indexCol}>
        {letters.map((l) => (
          <T key={l} style={styles.indexText} pointerEvents="none">
            {l}
          </T>
        ))}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.canvas },
  title: { marginTop: 10, fontSize: 34, lineHeight: 46 },
  featHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.gutter, marginBottom: space.md },
  pager: { fontFamily: font.numLight, fontSize: 15, lineHeight: 20, color: color.ink },
  featCopy: { position: 'absolute', top: 0, right: 0, paddingTop: 6, paddingBottom: 4 },
  accent: { width: 28, height: 2, marginTop: 12, marginBottom: 12 },
  featProducts: { position: 'absolute', bottom: 0, flexDirection: 'row', alignItems: 'flex-end' },
  letterHead: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: space.gutter, paddingRight: 40, paddingTop: 10, paddingBottom: 2, backgroundColor: color.canvas },
  letter: { fontFamily: font.numLight, fontSize: 28, lineHeight: 34, color: color.tealDeep, minWidth: 22 },
  letterRule: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: color.lineStrong },
  group: { marginLeft: space.gutter, marginRight: 40 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 68 },
  rowRule: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.line },
  plaque: { width: 84, height: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: color.porcelain, marginRight: 8 },
  count: { fontFamily: font.numLight, fontSize: 18, lineHeight: 22, color: color.ink },
  legal: { marginTop: space.xxxl, paddingHorizontal: space.gutter },
  index: { position: 'absolute', right: 4, bottom: 40, justifyContent: 'flex-start' },
  indexCol: { width: 30, paddingVertical: 6, alignItems: 'center' },
  indexText: { fontFamily: font.num, fontSize: 11, lineHeight: 18, color: color.ink2 },
  bubble: { position: 'absolute', alignSelf: 'center', top: '42%', width: 76, height: 76, backgroundColor: color.tealInk, alignItems: 'center', justifyContent: 'center' },
  bubbleText: { fontFamily: font.numLight, fontSize: 38, lineHeight: 44, color: color.onDark },
});
