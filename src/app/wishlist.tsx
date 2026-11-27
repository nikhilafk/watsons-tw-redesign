import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';

import { useToast } from '@/components/chrome';
import { BottomBar, Intro, MemberScreen, PillButton, SectionHead, TextLink, TextTabs } from '@/components/member/parts';
import { Photo } from '@/components/primitives';
import { ProductCard } from '@/components/ProductCard';
import { T } from '@/components/T';
import { productsByIds } from '@/data/catalog';
import { products } from '@/data/products';
import type { Product } from '@/data/types';
import { haptic } from '@/lib/haptics';
import { formatNumber, useStore } from '@/store/store';
import { color, motion, space, windowShape } from '@/theme';

type Filter = 'all' | 'promo' | 'drop';

const hasPromo = (p: Product) => p.promos.some((x) => x !== 'express');
const hasDrop = (p: Product) => p.sizes.some((s) => s.compareAt && s.compareAt > s.price);
/** Items we can add without asking for a shade (size defaults to the first option). */
const quickAddable = (p: Product) => (p.shades?.length ?? 0) <= 1;

/**
 * 收藏 — saved products as one comparable set: every card opens the sheet with the
 * other saved items waiting at its edges.
 */
export default function WishlistScreen() {
  const { width } = useWindowDimensions();
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [filter, setFilter] = useState<Filter>('all');

  const saved = useMemo(() => productsByIds(state.wishlist), [state.wishlist]);
  const counts = { all: saved.length, promo: saved.filter(hasPromo).length, drop: saved.filter(hasDrop).length };
  const list = filter === 'all' ? saved : saved.filter(filter === 'promo' ? hasPromo : hasDrop);
  const ids = list.map((p) => p.id);
  const addable = saved.filter(quickAddable);
  const addableTotal = addable.reduce((s, p) => s + p.sizes[0].price, 0);
  const colW = (width - space.gutter * 2 - 14) / 2;
  const suggestions = useMemo(() => products.filter((p) => !state.wishlist.includes(p.id) && hasPromo(p)).slice(0, 4), [state.wishlist]);
  const suggestionIds = suggestions.map((p) => p.id);

  const addAll = () => {
    if (!addable.length) return;
    haptic.success();
    for (const p of addable) dispatch({ type: 'bag/add', productId: p.id, sizeId: p.sizes[0].id, shadeId: p.shades?.[0]?.id });
    const skipped = saved.length - addable.length;
    toast.show({
      title: `已放入 ${addable.length} 件`,
      body: skipped ? `${skipped} 件需選色號，點商品再選` : '收藏已全部放入購物袋',
      image: addable[0].image,
      action: { label: '看購物袋', href: '/bag' },
    });
  };

  const empty = state.hydrated && saved.length === 0;

  const grid = (items: Product[], siblings: string[]) => (
    <View style={styles.columns}>
      {[0, 1].map((col) => (
        <View key={col} style={{ width: colW, marginTop: col ? 30 : 0, gap: space.xxl }}>
          {items
            .filter((_, i) => i % 2 === col)
            .map((p) => (
              <Animated.View key={p.id} entering={FadeIn.duration(motion.base)} exiting={FadeOut.duration(motion.fast)} layout={LinearTransition.duration(motion.base)}>
                <ProductCard product={p} width={colW} siblings={siblings} />
              </Animated.View>
            ))}
        </View>
      ))}
    </View>
  );

  return (
    <MemberScreen
      title="收藏"
      bottomPad={addable.length ? 120 : space.xxxl}
      footer={
        addable.length ? (
          <BottomBar>
            <View>
              <T variant="caption">
                {addable.length} 件可直接放入{saved.length - addable.length ? `・${saved.length - addable.length} 件需選色` : ''}
              </T>
              <T variant="priceL" style={{ fontSize: 22, lineHeight: 26 }}>
                ${formatNumber(addableTotal)}
              </T>
            </View>
            <PillButton label="全部放入購物袋" onPress={addAll} style={{ flex: 1, paddingHorizontal: 12 }} accessibilityLabel={`把 ${addable.length} 件收藏放入購物袋`} />
          </BottomBar>
        ) : null
      }>
      <Intro
        eyebrow="收藏"
        title={'先收著，\n再慢慢比。'}
        body={saved.length ? `${saved.length} 件${counts.promo ? `，其中 ${counts.promo} 件正在優惠` : ''}。點任何一件，左右滑就能並排比較。` : '喜歡的先收進來，價格和優惠都幫你看著。'}
      />

      {empty ? (
        <>
          <View style={styles.empty}>
            <View style={[styles.emptyPhoto, windowShape(208, 0.4)]}>
              <Photo photo="botJarMarble" style={StyleSheet.absoluteFill} />
            </View>
            <View style={{ flex: 1 }}>
              <T variant="h2">還沒有收藏</T>
              <T variant="bodyS" style={{ marginTop: 6 }}>
                在商品右上角點一下愛心，它就會留在這裡。
              </T>
              <PillButton label="從課題開始" size="md" onPress={() => router.push('/needs' as Href)} style={{ alignSelf: 'flex-start', marginTop: space.lg, paddingHorizontal: 20 }} />
              <TextLink label="看本週優惠" icon="arrowRight" onPress={() => router.push('/offers' as Href)} />
            </View>
          </View>
          {suggestions.length ? (
            <>
              <SectionHead title="正在優惠" note="也許值得先收" />
              {grid(suggestions, suggestionIds)}
            </>
          ) : null}
        </>
      ) : saved.length ? (
        <>
          <TextTabs
            style={{ marginTop: space.xl }}
            tabs={[
              { id: 'all', label: '全部', count: counts.all },
              { id: 'promo', label: '有優惠', count: counts.promo },
              { id: 'drop', label: '降價中', count: counts.drop },
            ]}
            value={filter}
            onChange={setFilter}
          />
          {list.length ? (
            <View style={{ marginTop: space.xl }}>{grid(list, ids)}</View>
          ) : (
            <T variant="body" style={styles.none}>
              {filter === 'promo' ? '收藏裡目前沒有優惠中的商品。' : '收藏裡目前沒有降價的商品。'}
            </T>
          )}
        </>
      ) : null}
    </MemberScreen>
  );
}

const styles = StyleSheet.create({
  columns: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.gutter },
  empty: { flexDirection: 'row', alignItems: 'flex-end', gap: space.lg, paddingHorizontal: space.gutter, marginTop: space.xxl },
  emptyPhoto: { width: 150, height: 208, overflow: 'hidden', backgroundColor: color.stage },
  none: { paddingHorizontal: space.gutter, paddingVertical: space.xxl },
});
