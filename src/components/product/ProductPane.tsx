import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Accordion, useToast } from '@/components/chrome';
import { Icon } from '@/components/Icon';
import { ContactShadow, Field, Press, ProductImage, Stepper, Swatch } from '@/components/primitives';
import { Sheet } from '@/components/Sheet';
import { T } from '@/components/T';
import { brandLogos } from '@/data/brandLogos';
import { brandById } from '@/data/brands';
import { concernLabel, skinTypeLabel } from '@/data/catalog';
import { needOfProduct } from '@/data/needs';
import { productById } from '@/data/products';
import type { Product } from '@/data/types';
import { haptic } from '@/lib/haptics';
import { formatNumber, offerFor, unitPrice, useStore, useWishlist } from '@/store/store';
import { color, font, motion, radius, space, windowShape } from '@/theme';

/**
 * One product, laid out for comparison: the same facts sit in the same place on every
 * pane (size, unit price, who it suits), so swiping between panes compares like with like.
 */
export function ProductPane({
  product,
  width,
  height,
  onClose,
  onOpenProduct,
  position,
  active = true,
}: {
  product: Product;
  width: number;
  /** Explicit height — panes live in a horizontal list, which will not stretch them. */
  height: number;
  onClose?: () => void;
  onOpenProduct?: (id: string, siblings: string[]) => void;
  position?: { index: number; total: number };
  active?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const { state, dispatch } = useStore();
  const wish = useWishlist();
  const toast = useToast();
  const brand = brandById(product.brandId);
  const [sizeId, setSizeId] = useState(product.sizes[0].id);
  const [shadeId, setShadeId] = useState(product.shades?.[0]?.id);
  const [qty, setQty] = useState(1);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewName, setReviewName] = useState(state.member?.name ?? '');
  const [reviewText, setReviewText] = useState('');
  const size = product.sizes.find((s) => s.id === sizeId) ?? product.sizes[0];
  const shade = product.shades?.find((s) => s.id === shadeId);
  const unit = unitPrice(size.price, size.label);
  const offer = offerFor(product, size.price);
  const onSale = !!size.compareAt && size.compareAt > size.price;
  const need = needOfProduct(product.id);
  const reviews = state.reviews[product.id] ?? [];
  const pairs = product.pairsWith.map(productById).filter((p): p is Product => !!p);
  const stageW = Math.round(width * 0.56);
  const pop = useSharedValue(1);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  useEffect(() => {
    if (active) dispatch({ type: 'recent/push', productId: product.id });
  }, [active, dispatch, product.id]);

  // Honest "why it suits you": only what the saved 美肌檔案 and the product data actually share.
  const profile = state.profile;
  const match: string[] = [];
  if (profile?.skinType && product.skinTypes?.includes(profile.skinType)) match.push(skinTypeLabel[profile.skinType]);
  profile?.concerns.forEach((c) => product.concerns?.includes(c) && match.push(`在意${concernLabel[c]}`));

  const lineTotal = (() => {
    if (product.promos.includes('bogo')) return Math.ceil(qty / 2) * size.price;
    if (product.promos.includes('second50')) return Math.round(qty * size.price - Math.floor(qty / 2) * size.price * 0.5);
    return qty * size.price;
  })();

  const add = () => {
    pop.value = withSequence(withTiming(0.96, { duration: 90 }), withSpring(1, motion.spring));
    haptic.success();
    dispatch({ type: 'bag/add', productId: product.id, sizeId, shadeId, qty });
    toast.show({ title: '已放入購物袋', body: `${product.name} × ${qty}`, image: product.image });
    onClose?.();
  };

  const facts: [string, string][] = [
    ['容量', size.label],
    [unit ? unit.per : '規格', unit ? `$${formatNumber(unit.value)}` : product.subcategory],
    ['適合', product.skinTypes?.length ? product.skinTypes.slice(0, 2).map((s) => skinTypeLabel[s].replace('肌', '')).join('・') : product.subcategory],
  ];

  return (
    <View style={[styles.pane, { width, height }]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 116 + insets.bottom }} nestedScrollEnabled>
        {/* Stage + aligned facts */}
        <View style={styles.top}>
          <View style={[styles.stage, { width: stageW, height: Math.round(stageW * 1.12) }, windowShape(stageW)]}>
            <ProductImage image={product.image} style={{ width: stageW * 0.78, height: stageW * 0.86 }} />
            <ContactShadow width={stageW * 0.44} opacity={0.13} style={{ marginTop: -4 }} />
          </View>
          <View style={styles.facts}>
            {facts.map(([k, v], i) => (
              <View key={k} style={[styles.fact, i > 0 && styles.factRule]}>
                <T variant="caption">{k}</T>
                <T variant="label" numberOfLines={1} style={{ marginTop: 1 }}>
                  {v}
                </T>
              </View>
            ))}
          </View>
        </View>

        {/* Identity & price */}
        <View style={styles.block}>
          <Press
            onPress={() => {
              onClose?.();
              router.push(`/brand/${product.brandId}` as Href);
            }}
            scaleTo={0.97}
            style={styles.brandRow}
            accessibilityLabel={`前往 ${brand?.name ?? ''} 品牌館`}>
            {brandLogos[product.brandId] ? (
              <Image source={brandLogos[product.brandId]} style={styles.brandLogo} contentFit="contain" contentPosition="left" />
            ) : (
              <T variant="labelS" color={color.ink2}>
                {brand?.nameEn}
              </T>
            )}
            <Icon name="chevronRight" size={13} color={color.muted} />
          </Press>
          <T variant="h1" style={{ marginTop: 8 }}>
            {product.name}
          </T>
          <View style={styles.priceRow}>
            <T variant="priceL" color={onSale ? color.red : color.ink}>
              ${formatNumber(size.price)}
            </T>
            {onSale ? (
              <>
                <T variant="caption" style={styles.strike}>
                  ${formatNumber(size.compareAt!)}
                </T>
                <View style={styles.saveMark}>
                  <T variant="labelS" color={color.red}>
                    省 ${formatNumber(size.compareAt! - size.price)}
                  </T>
                </View>
              </>
            ) : null}
            <View style={{ flex: 1 }} />
            {product.promos.includes('express') ? (
              <View style={styles.express}>
                <Icon name="bolt" size={13} color={color.tealDeep} strokeWidth={1.8} />
                <T variant="labelS" color={color.tealDeep}>
                  1 小時到
                </T>
              </View>
            ) : null}
          </View>
        </View>

        {/* Offer, explained with the arithmetic */}
        {offer ? (
          <View style={styles.offer}>
            <View style={{ flex: 1 }}>
              <T variant="label" color={color.onDark}>
                {offer.title}
              </T>
              <T variant="caption" color={color.onDark2} style={{ marginTop: 2 }}>
                {offer.detail}
              </T>
            </View>
            {offer.qty > 1 && qty < offer.qty ? (
              <Press onPress={() => setQty(offer.qty)} haptics scaleTo={0.94} style={styles.offerBtn} accessibilityLabel={`數量改為 ${offer.qty} 件`}>
                <T variant="labelS" color={color.tealInk}>
                  帶 {offer.qty} 件
                </T>
              </Press>
            ) : offer.qty > 1 ? (
              <Icon name="check" size={18} color={color.gold} />
            ) : null}
          </View>
        ) : null}

        {/* Choices */}
        {product.shades && product.shades.length > 0 ? (
          <View style={styles.block}>
            <View style={styles.rowBetween}>
              <T variant="eyebrow">色號</T>
              <T variant="labelS">{shade?.name}</T>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingTop: 10 }} accessibilityRole="radiogroup">
              {product.shades.map((s) => (
                <Swatch key={s.id} hex={s.hex} label={s.name} selected={s.id === shadeId} onPress={() => setShadeId(s.id)} size={32} />
              ))}
            </ScrollView>
          </View>
        ) : null}
        {product.sizes.length > 1 ? (
          <View style={styles.block}>
            <T variant="eyebrow">容量</T>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }} accessibilityRole="radiogroup">
              {product.sizes.map((s) => {
                const on = s.id === sizeId;
                const u = unitPrice(s.price, s.label);
                return (
                  <Press key={s.id} onPress={() => setSizeId(s.id)} haptics scaleTo={0.96} accessibilityRole="radio" accessibilityState={{ selected: on }} style={[styles.size, on && styles.sizeOn]}>
                    <T variant="label">{s.label}</T>
                    <T variant="caption" color={color.ink2}>
                      ${formatNumber(s.price)}
                      {u ? `・${u.per} $${u.value}` : ''}
                    </T>
                  </Press>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* Why it suits you / highlights */}
        <View style={styles.block}>
          <T variant="eyebrow">{match.length ? '為什麼適合你' : '重點'}</T>
          {match.length ? (
            <T variant="body" style={{ marginTop: 6 }}>
              符合你的美肌檔案：{match.join('、')}。
            </T>
          ) : null}
          <View style={styles.highlights}>
            {product.highlights.map((h) => (
              <View key={h} style={styles.highlight}>
                <View style={styles.tick} />
                <T variant="bodyS" color={color.ink} style={{ flex: 1 }}>
                  {h}
                </T>
              </View>
            ))}
          </View>
          {need ? (
            <Press
              onPress={() => {
                onClose?.();
                router.push(`/need/${need.id}` as Href);
              }}
              style={styles.needLink}
              accessibilityLabel={`查看課題：${need.title}`}>
              <Icon name="leaf" size={15} color={color.tealDeep} />
              <T variant="labelS" color={color.tealDeep}>
                在「{need.title}」課題的保養步驟裡
              </T>
              <Icon name="arrowRight" size={13} color={color.tealDeep} />
            </Press>
          ) : null}
        </View>

        {/* Progressive disclosure */}
        <View style={[styles.block, { marginTop: space.md }]}>
          <Accordion title="商品介紹" initiallyOpen>
            <T variant="body">{product.description}</T>
          </Accordion>
          {product.keyIngredients.length ? (
            <Accordion title="主要成分" meta={`${product.keyIngredients.length} 項`}>
              {product.keyIngredients.map((k) => (
                <T key={k} variant="body">
                  ・{k}
                </T>
              ))}
            </Accordion>
          ) : null}
          <Accordion title="使用方法" meta={`${product.howToUse.length} 步驟`}>
            {product.howToUse.map((h, i) => (
              <View key={h} style={styles.howRow}>
                <T style={styles.howNum}>{i + 1}</T>
                <T variant="body" style={{ flex: 1 }}>
                  {h}
                </T>
              </View>
            ))}
          </Accordion>
          <Accordion title="使用心得" meta={reviews.length ? `${reviews.length} 則` : '尚無'}>
            {reviews.length === 0 ? <T variant="body">還沒有人分享。用過的話，留下你的心得吧。</T> : null}
            {reviews.map((r) => (
              <View key={r.id} style={{ marginBottom: 12 }}>
                <T variant="labelS">{r.author}</T>
                <T variant="body">{r.text}</T>
              </View>
            ))}
            <Press onPress={() => setReviewOpen(true)} style={styles.needLink} accessibilityLabel="撰寫使用心得">
              <T variant="labelS" color={color.tealDeep}>
                撰寫心得
              </T>
              <Icon name="arrowRight" size={13} color={color.tealDeep} />
            </Press>
          </Accordion>
        </View>

        {/* Pairs */}
        {pairs.length ? (
          <View style={{ marginTop: space.xl }}>
            <T variant="eyebrow" style={{ paddingHorizontal: space.gutter }}>
              常一起用
            </T>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.gutter, gap: 12, paddingTop: 12 }}>
              {pairs.map((p) => (
                <Press
                  key={p.id}
                  onPress={() => onOpenProduct?.(p.id, [product.id, ...pairs.map((x) => x.id)])}
                  scaleTo={0.96}
                  style={styles.pair}
                  accessibilityLabel={p.name}>
                  <View style={styles.pairStage}>
                    <ProductImage image={p.image} style={{ width: 44, height: 56 }} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T variant="name" numberOfLines={2}>
                      {p.name}
                    </T>
                    <T variant="priceS" style={{ marginTop: 2 }}>
                      ${formatNumber(p.sizes[0].price)}
                    </T>
                  </View>
                </Press>
              ))}
            </ScrollView>
          </View>
        ) : null}
      </ScrollView>

      {/* Sticky purchase bar */}
      <Animated.View style={[styles.buy, { paddingBottom: Math.max(insets.bottom, 14) }, popStyle]}>
        <Stepper value={qty} onChange={(v) => setQty(Math.max(1, v))} min={1} />
        <Press onPress={add} scaleTo={0.97} style={styles.add} accessibilityLabel={`放入購物袋，${qty} 件共 ${lineTotal} 元`}>
          <T variant="button" color={color.onDark}>
            放入購物袋
          </T>
          <T style={styles.addPrice}>${formatNumber(lineTotal)}</T>
        </Press>
      </Animated.View>

      {/* Pane chrome */}
      <View style={styles.chrome} pointerEvents="box-none">
        {position && position.total > 1 ? (
          <View style={styles.position}>
            <T style={styles.positionNum}>
              {position.index + 1} / {position.total}
            </T>
            <T variant="caption">左右滑動比較</T>
          </View>
        ) : (
          <View />
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Press
            onPress={() => {
              wish.has(product.id) ? haptic.select() : haptic.light();
              wish.toggle(product.id);
            }}
            style={styles.chromeBtn}
            accessibilityLabel={wish.has(product.id) ? '取消收藏' : '加入收藏'}>
            <Icon name="heart" size={21} color={wish.has(product.id) ? color.red : color.ink} filled={wish.has(product.id)} />
          </Press>
          {onClose ? (
            <Press onPress={onClose} style={styles.chromeBtn} accessibilityLabel="關閉">
              <Icon name="close" size={21} />
            </Press>
          ) : null}
        </View>
      </View>

      <Sheet visible={reviewOpen} onClose={() => setReviewOpen(false)} title="撰寫使用心得" eyebrow={product.name}>
        <View style={{ padding: space.gutter, gap: space.lg }}>
          <Field label="暱稱" value={reviewName} onChangeText={setReviewName} placeholder="想怎麼稱呼你" />
          <Field label="心得" value={reviewText} onChangeText={setReviewText} placeholder="質地、味道、使用感受…" multiline />
          <Press
            onPress={() => {
              if (!reviewName.trim() || reviewText.trim().length < 5) return;
              dispatch({ type: 'review/add', productId: product.id, review: { id: String(Date.now()), author: reviewName.trim(), text: reviewText.trim(), createdAt: new Date().toISOString() } });
              haptic.success();
              setReviewText('');
              setReviewOpen(false);
            }}
            dimmed={!reviewName.trim() || reviewText.trim().length < 5}
            style={[styles.add, { flex: 0 }]}
            accessibilityLabel="送出心得">
            <T variant="button" color={color.onDark}>
              送出
            </T>
          </Press>
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  pane: { backgroundColor: color.porcelain, borderTopLeftRadius: 30, borderTopRightRadius: 30, overflow: 'hidden' },
  chrome: { position: 'absolute', top: 14, left: space.gutter, right: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  position: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  positionNum: { fontFamily: font.num, fontSize: 14, color: color.ink },
  chromeBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  top: { flexDirection: 'row', paddingLeft: space.gutter, paddingTop: 62 },
  stage: { backgroundColor: color.stage, alignItems: 'center', justifyContent: 'center' },
  facts: { flex: 1, paddingHorizontal: space.lg, justifyContent: 'flex-end' },
  fact: { paddingVertical: 9 },
  factRule: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  block: { paddingHorizontal: space.gutter, marginTop: space.xl },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', minHeight: 24 },
  brandLogo: { width: 84, height: 20 },
  priceRow: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 8, gap: 8 },
  strike: { textDecorationLine: 'line-through', marginBottom: 5, fontFamily: font.num },
  saveMark: { marginBottom: 4, borderBottomWidth: 2, borderBottomColor: color.logoRed, paddingBottom: 1 },
  express: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 5 },
  offer: { marginHorizontal: space.gutter, marginTop: space.lg, backgroundColor: color.tealInk, borderRadius: radius.md, paddingVertical: 13, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center' },
  offerBtn: { height: 34, paddingHorizontal: 16, borderRadius: 17, backgroundColor: color.onDark, justifyContent: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  size: { flex: 1, paddingVertical: 10, paddingHorizontal: 14, borderRadius: radius.sm, borderWidth: 1, borderColor: color.lineStrong },
  sizeOn: { borderColor: color.ink, borderWidth: 1.5, backgroundColor: color.white },
  highlights: { marginTop: 10, gap: 8 },
  highlight: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  tick: { width: 10, height: 2, backgroundColor: color.teal, marginTop: 9 },
  needLink: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14, alignSelf: 'flex-start', minHeight: 32 },
  howRow: { flexDirection: 'row', gap: 12, marginBottom: 6 },
  howNum: { fontFamily: font.numLight, fontSize: 20, lineHeight: 24, color: color.tealDeep, width: 16 },
  pair: { width: 216, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderRadius: radius.sm, borderWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  pairStage: { width: 58, height: 68, borderRadius: 6, backgroundColor: color.stage, alignItems: 'center', justifyContent: 'center' },
  buy: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: space.gutter, paddingTop: 12, backgroundColor: color.porcelain, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.line },
  add: { flex: 1, height: 54, borderRadius: 27, backgroundColor: color.tealInk, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  addPrice: { fontFamily: font.numSemi, fontSize: 16, color: color.onDark },
});
