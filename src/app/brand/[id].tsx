import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PROMO_LINE, PROMO_ORDER, averageWithOffer, brandLocalName, campaignsForProducts, hotProducts, productsOfBrand } from '@/components/browse/data';
import { brandPhoto } from '@/components/browse/meta';
import { BarSearch, BrandMark, FloatingBag, Pill, ProductGrid, Quiet, QuietBar, SectionHead, Window, useBagInset, useGridColumn } from '@/components/browse/parts';
import { Icon } from '@/components/Icon';
import { ContactShadow, Press, ProductImage } from '@/components/primitives';
import { ProductCard } from '@/components/ProductCard';
import { CampaignArt } from '@/components/promo/CampaignArt';
import { T } from '@/components/T';
import { brandById, brands } from '@/data/brands';
import { promoLabel } from '@/data/catalog';
import { lowestPrice } from '@/data/products';
import type { Brand, Product } from '@/data/types';
import { formatNumber } from '@/store/store';
import { color, font, layout, motion, space } from '@/theme';

/** 品牌頁 — the brand introduced on porcelain: its name set vertically beside a window, its logo, its packs. */
export default function BrandScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const brand = brandById(String(id));
  const insets = useSafeAreaInsets();

  if (!brand) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + layout.appBarHeight }]}>
        <QuietBar title="品牌" right={<BarSearch />} />
        <Quiet title="找不到這個品牌" body="這個品牌可能已下架，或連結有誤。到品牌目錄找找看。" action="全部品牌" onAction={() => router.replace('/brands' as Href)} />
      </View>
    );
  }
  return <BrandZone brand={brand} />;
}

const rankBest = (list: Product[]) => {
  const ids = new Set(list.map((p) => p.id));
  return hotProducts('all', 999).filter((p) => ids.has(p.id));
};

function BrandZone({ brand }: { brand: Brand }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const colW = useGridColumn();
  const bagInset = useBagInset();
  const [solid, setSolid] = useState(false);

  const all = useMemo(() => productsOfBrand(brand.id), [brand.id]);
  const subs = useMemo(() => [...new Set(all.map((p) => p.subcategory))], [all]);
  const [sub, setSub] = useState<string>('all');
  const list = sub === 'all' ? all : all.filter((p) => p.subcategory === sub);
  const best = useMemo(() => rankBest(all).slice(0, 6), [all]);
  const bestIds = best.map((p) => p.id);
  const offers = useMemo(() => PROMO_ORDER.map((k) => ({ k, items: all.filter((p) => p.promos.includes(k)) })).filter((x) => x.items.length > 0), [all]);
  const camp = useMemo(() => campaignsForProducts(all)[0], [all]);
  const next = brands[(brands.indexOf(brand) + 1) % brands.length];
  const campW = width - space.gutter * 2;

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={48}
        onScroll={(e) => {
          const past = e.nativeEvent.contentOffset.y > 300;
          if (past !== solid) setSolid(past);
        }}
        contentContainerStyle={{ paddingBottom: bagInset }}>
        <Hero brand={brand} products={all} offers={offers.length} />

        {offers.length ? (
          <View style={styles.section}>
            <SectionHead title="這個品牌的優惠" note="結帳自動計算" />
            <View style={{ paddingHorizontal: space.gutter }}>
              {offers.map(({ k, items }, i) => {
                const avgs = items.map(averageWithOffer).filter((n): n is number => n !== null);
                return (
                  <Press key={k} onPress={() => router.push(`/category/all?brand=${brand.id}&promo=${k}` as Href)} scaleTo={0.985} style={[styles.offer, i > 0 && styles.rule]} accessibilityLabel={`${promoLabel[k]}，${items.length} 件`}>
                    <View style={{ flex: 1 }}>
                      <T variant="h3">{promoLabel[k]}</T>
                      <T variant="caption" numberOfLines={1} style={{ marginTop: 2 }}>
                        {avgs.length ? `平均每件 $${formatNumber(Math.min(...avgs))} 起` : PROMO_LINE[k]}
                      </T>
                    </View>
                    <T style={styles.offerNum}>{items.length}</T>
                    <T variant="caption">件</T>
                    <Icon name="arrowRight" size={15} color={color.muted} />
                  </Press>
                );
              })}
            </View>
            {camp ? (
              <View style={{ paddingHorizontal: space.gutter, marginTop: space.xl }}>
                <CampaignArt campaign={camp} width={campW} height={Math.round(campW * 0.5)} />
              </View>
            ) : null}
          </View>
        ) : null}

        {best.length > 1 ? (
          <View style={styles.section}>
            <SectionHead title="品牌人氣" note="依優惠力度排序" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.gutter, gap: 14 }}>
              {best.map((p, i) => (
                <ProductCard key={p.id} product={p} variant="rank" rank={i} width={Math.round(width * 0.4)} siblings={bestIds} />
              ))}
            </ScrollView>
          </View>
        ) : null}

        <View style={styles.section}>
          <SectionHead title="全部商品" note={`${all.length} 件`} />
          {subs.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
              <Pill bare label="全部" count={all.length} selected={sub === 'all'} onPress={() => setSub('all')} />
              {subs.map((s) => (
                <Pill bare key={s} label={s} count={all.filter((p) => p.subcategory === s).length} selected={sub === s} onPress={() => setSub(sub === s ? 'all' : s)} />
              ))}
            </ScrollView>
          ) : null}
          <Animated.View key={sub} entering={FadeIn.duration(motion.base)}>
            <ProductGrid list={list} colW={colW} />
          </Animated.View>
        </View>

        <Press onPress={() => router.replace(`/brand/${next.id}` as Href)} style={styles.more} accessibilityLabel={`下一個品牌：${next.name}`}>
          <View>
            <T variant="caption">下一個品牌</T>
            <T variant="h3">{next.name}</T>
          </View>
          <Icon name="arrowRight" size={15} />
        </Press>
      </ScrollView>

      <QuietBar title={brand.name} solid={solid} ground={solid ? color.porcelain : 'transparent'} right={<BarSearch />} />
      <FloatingBag />
    </View>
  );
}

// ——— Hero ————————————————————————————————————————————————————————————————
function Hero({ brand, products, offers }: { brand: Brand; products: Product[]; offers: number }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const local = brandLocalName(brand);
  const vertical = local !== brand.name;
  const winW = Math.round(width * 0.68);
  const winH = Math.round(winW * 1.2);
  const top = insets.top + layout.appBarHeight + 8;
  const picks = products.slice(0, 2);
  const from = products.length ? Math.min(...products.map(lowestPrice)) : 0;

  return (
    <View style={styles.hero}>
      <View style={{ height: top + winH + 18 }}>
        <Window photo={brandPhoto(brand)} width={winW} height={winH} priority="high" style={{ position: 'absolute', right: -18, top }} />
        <View style={{ position: 'absolute', left: space.gutter, top: top + 4 }} accessible accessibilityRole="header" accessibilityLabel={brand.name}>
          <T variant="eyebrow">品牌{brand.origin ? `・${brand.origin}` : ''}</T>
          <View style={{ marginTop: 14 }}>
            {vertical ? (
              [...local].map((ch, i) => (
                <T key={i} variant="display" style={styles.vertical}>
                  {ch}
                </T>
              ))
            ) : (
              <T variant="h1">{local}</T>
            )}
          </View>
        </View>
        <View style={[styles.heroProducts, { left: space.gutter + 58 }]} pointerEvents="none">
          {picks.map((p, i) => (
            <View key={p.id} style={{ marginLeft: i ? -18 : 0 }}>
              <ProductImage image={p.image} style={{ width: i ? 70 : 92, height: i ? 100 : 126 }} />
              <ContactShadow width={i ? 46 : 60} opacity={0.22} style={{ marginTop: -4 }} />
            </View>
          ))}
        </View>
      </View>

      <View style={{ paddingHorizontal: space.gutter }}>
        <BrandMark brand={brand} width={132} height={38} align="left" />
        <View style={[styles.accent, { backgroundColor: brand.accent }]} />
        <T variant="body" color={color.ink}>
          {brand.tagline}
        </T>
        <View style={styles.stats}>
          <Stat value={String(products.length)} label="件商品" />
          <Stat value={`$${formatNumber(from)}`} label="起" rule />
          <Stat value={String(offers)} label="種優惠" rule />
        </View>
      </View>
    </View>
  );
}

function Stat({ value, label, rule }: { value: string; label: string; rule?: boolean }) {
  return (
    <View style={[styles.stat, rule && styles.statRule]}>
      <T variant="numL" style={{ fontSize: 30, lineHeight: 34 }}>
        {value}
      </T>
      <T variant="caption">{label}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.canvas },
  hero: { backgroundColor: color.porcelain, borderBottomRightRadius: 64, paddingBottom: space.xxl, overflow: 'hidden' },
  vertical: { fontSize: 38, lineHeight: 46, width: 44, textAlign: 'center', fontFamily: font.display },
  heroProducts: { position: 'absolute', bottom: 0, flexDirection: 'row', alignItems: 'flex-end' },
  accent: { width: 32, height: 2, marginTop: 14, marginBottom: 14 },
  stats: { flexDirection: 'row', marginTop: space.xl, paddingTop: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  stat: { flex: 1 },
  statRule: { borderLeftWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong, paddingLeft: 14 },
  section: { marginTop: space.xxxl },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  offer: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 14 },
  offerNum: { fontFamily: font.numLight, fontSize: 20, lineHeight: 24, color: color.ink },
  rail: { paddingHorizontal: space.gutter - 12, gap: 2, paddingBottom: space.lg },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: space.gutter, marginTop: space.xxxl, paddingVertical: 18, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
});
