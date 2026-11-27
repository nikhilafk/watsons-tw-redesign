import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TopBar, useToast } from '@/components/chrome';
import { Icon } from '@/components/Icon';
import { ContactShadow, EmptyState, Photo, Press, ProductImage } from '@/components/primitives';
import { useProductSheet } from '@/components/product/ProductSheet';
import { T } from '@/components/T';
import { brandById } from '@/data/brands';
import { needById, needs } from '@/data/needs';
import { productById } from '@/data/products';
import type { Product } from '@/data/types';
import { haptic } from '@/lib/haptics';
import { formatNumber, offerFor, unitPrice, useStore } from '@/store/store';
import { color, font, radius, space, windowShape } from '@/theme';

/**
 * A concern "world": an ordered routine. Each step shows one chosen product; alternatives
 * sit beside it — tap to switch, or open the sheet to compare them side by side.
 */
export default function NeedScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const need = needById(id ?? '');
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { dispatch } = useStore();
  const toast = useToast();
  const sheet = useProductSheet();
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  const [picked, setPicked] = useState<Record<number, string>>({});

  const chosen = useMemo(() => (need ? need.steps.map((s, i) => productById(picked[i] ?? s.productIds[0])).filter((p): p is Product => !!p) : []), [need, picked]);
  if (!need) {
    return (
      <View style={styles.root}>
        <TopBar title="課題" />
        <EmptyState title="找不到這個課題" body="回到課題列表，看看其他狀況。" action="全部課題" onAction={() => router.replace('/needs' as Href)} style={{ marginTop: 120 }} />
      </View>
    );
  }

  const total = chosen.reduce((sum, p) => sum + p.sizes[0].price, 0);
  const heroH = Math.round(width * 0.9);
  const next = needs[(needs.indexOf(need) + 1) % needs.length];

  const addAll = () => {
    chosen.forEach((p) => dispatch({ type: 'bag/add', productId: p.id, sizeId: p.sizes[0].id, shadeId: p.shades?.[0]?.id }));
    haptic.success();
    toast.show({ title: `「${need.title}」整套已放入購物袋`, body: `${chosen.length} 件・$${formatNumber(total)}`, image: chosen[0].image, action: { label: '看購物袋', href: '/bag' } });
  };

  return (
    <View style={styles.root}>
      <TopBar title={need.title} scrollY={scrollY} threshold={heroH - 60} overlay />
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 130 + insets.bottom }}>
        <View style={{ height: heroH, overflow: 'hidden', borderBottomRightRadius: Math.round(width * 0.3), backgroundColor: color.tealInk }}>
          <Photo photo={need.photo} style={StyleSheet.absoluteFill} priority="high" />
          <LinearGradient colors={['rgba(10,22,20,0)', 'rgba(10,22,20,0.62)']} style={styles.heroShade} pointerEvents="none" />
          <View style={{ position: 'absolute', left: space.gutter, bottom: 30, right: 90 }}>
            <T variant="eyebrow" color={color.onDark2}>
              課題 {String(needs.indexOf(need) + 1).padStart(2, '0')}
            </T>
            <T variant="display" color={color.onDark} style={{ marginTop: 6 }}>
              {need.title}
            </T>
            <T variant="h3" color={color.onDark} style={{ marginTop: 2 }}>
              {need.tagline}
            </T>
          </View>
        </View>

        <View style={{ paddingHorizontal: space.gutter, marginTop: space.xl }}>
          <T variant="body" color={color.ink}>
            {need.intro}
          </T>
        </View>

        <View style={{ marginTop: space.xl }}>
          {need.steps.map((step, i) => {
            const current = chosen[i];
            if (!current) return null;
            const offer = offerFor(current, current.sizes[0].price);
            const unit = unitPrice(current.sizes[0].price, current.sizes[0].label);
            const alternatives = step.productIds.map(productById).filter((p): p is Product => !!p);
            return (
              <View key={step.label} style={styles.step}>
                <View style={styles.stepHead}>
                  <T style={styles.stepNum}>{String(i + 1).padStart(2, '0')}</T>
                  <View style={{ flex: 1 }}>
                    <T variant="h2">{step.label}</T>
                    <T variant="caption" style={{ marginTop: 1 }}>
                      {step.why}
                    </T>
                  </View>
                </View>

                <Press onPress={() => sheet.open(current.id, step.productIds)} scaleTo={0.985} style={styles.pick} accessibilityLabel={`${current.name}，${current.sizes[0].price} 元，查看詳情`}>
                  <View style={[styles.pickStage, windowShape(108)]}>
                    <ProductImage image={current.image} style={{ width: 76, height: 96 }} />
                    <ContactShadow width={48} opacity={0.12} style={{ marginTop: -3 }} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T variant="caption" color={color.ink2} style={styles.brand}>
                      {brandById(current.brandId)?.nameEn}
                    </T>
                    <T variant="label" numberOfLines={2}>
                      {current.name}
                    </T>
                    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 4 }}>
                      <T variant="price">${formatNumber(current.sizes[0].price)}</T>
                      <T variant="caption">
                        {current.sizes[0].label}
                        {unit ? `・${unit.per} $${unit.value}` : ''}
                      </T>
                    </View>
                    {offer ? (
                      <T variant="tag" color={color.tealDeep} style={{ marginTop: 5 }}>
                        {offer.title.replace(/ /g, '')}
                      </T>
                    ) : null}
                  </View>
                  <Icon name="chevronRight" size={16} color={color.muted} />
                </Press>

                {alternatives.length > 1 ? (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.alts} accessibilityRole="radiogroup">
                    <T variant="caption" style={{ marginRight: 2 }}>
                      可換成
                    </T>
                    {alternatives.map((a) => {
                      const on = a.id === current.id;
                      return (
                        <Press
                          key={a.id}
                          onPress={() => setPicked((p) => ({ ...p, [i]: a.id }))}
                          haptics
                          scaleTo={0.95}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: on }}
                          accessibilityLabel={`${a.name}，${a.sizes[0].price} 元`}
                          style={[styles.alt, on && styles.altOn]}>
                          <ProductImage image={a.image} style={{ width: 22, height: 28 }} />
                          <View>
                            <T variant="labelS" numberOfLines={1} style={{ maxWidth: 104 }}>
                              {brandById(a.brandId)?.nameEn}
                            </T>
                            <T variant="caption">${formatNumber(a.sizes[0].price)}</T>
                          </View>
                        </Press>
                      );
                    })}
                    <Press onPress={() => sheet.open(current.id, step.productIds)} style={styles.compare} accessibilityLabel="並排比較">
                      <T variant="labelS" color={color.tealDeep}>
                        並排比較
                      </T>
                    </Press>
                  </ScrollView>
                ) : null}
              </View>
            );
          })}
        </View>

        <View style={styles.tip}>
          <Icon name="info" size={16} color={color.tealDeep} />
          <T variant="bodyS" color={color.ink} style={{ flex: 1 }}>
            {need.tip}
          </T>
        </View>

        {need.storyId ? (
          <Press onPress={() => router.push(`/story/${need.storyId}` as Href)} style={styles.more} accessibilityLabel="閱讀相關文章">
            <T variant="label">延伸閱讀：顧問怎麼說</T>
            <Icon name="arrowRight" size={15} />
          </Press>
        ) : null}
        <Press onPress={() => router.replace(`/need/${next.id}` as Href)} style={styles.more} accessibilityLabel={`下一個課題：${next.title}`}>
          <View>
            <T variant="caption">下一個課題</T>
            <T variant="h3">{next.title}</T>
          </View>
          <Icon name="arrowRight" size={15} />
        </Press>
      </Animated.ScrollView>

      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        <View>
          <T variant="caption">整套 {chosen.length} 件</T>
          <T variant="priceL" style={{ fontSize: 22, lineHeight: 26 }}>
            ${formatNumber(total)}
          </T>
        </View>
        <Press onPress={addAll} scaleTo={0.97} style={styles.addAll} accessibilityLabel={`整套 ${chosen.length} 件放入購物袋，共 ${total} 元`}>
          <T variant="button" color={color.onDark}>
            整套放入購物袋
          </T>
        </Press>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.canvas },
  heroShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '62%' },
  step: { paddingTop: space.xl, marginTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: space.gutter },
  stepNum: { fontFamily: font.numLight, fontSize: 40, lineHeight: 44, color: color.tealDeep, width: 54 },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: space.gutter, marginTop: 14 },
  pickStage: { width: 108, height: 124, backgroundColor: color.stage, alignItems: 'center', justifyContent: 'center' },
  brand: { fontFamily: font.sansMedium, letterSpacing: 1.2, textTransform: 'uppercase', fontSize: 10, marginBottom: 3 },
  alts: { paddingHorizontal: space.gutter, gap: 8, alignItems: 'center', paddingTop: 14 },
  alt: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, paddingHorizontal: 10, borderRadius: radius.sm, borderWidth: 1, borderColor: color.lineStrong },
  altOn: { borderColor: color.tealInk, borderWidth: 1.5, backgroundColor: color.porcelain },
  compare: { height: 46, justifyContent: 'center', paddingHorizontal: 8 },
  tip: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginHorizontal: space.gutter, marginTop: space.xxl, padding: space.lg, backgroundColor: color.mint, borderRadius: radius.md },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: space.gutter, paddingVertical: 18, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 18, paddingHorizontal: space.gutter, paddingTop: 12, backgroundColor: color.porcelain, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.line },
  addAll: { flex: 1, height: 54, borderRadius: 27, backgroundColor: color.tealInk, alignItems: 'center', justifyContent: 'center' },
});
