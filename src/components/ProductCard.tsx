import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { brandById } from '@/data/brands';
import { lowestPrice } from '@/data/products';
import type { Product } from '@/data/types';
import { haptic } from '@/lib/haptics';
import { formatNumber, offerFor, unitPrice, useStore, useWishlist } from '@/store/store';
import { color, font, motion, space, windowShape } from '@/theme';

import { useToast } from './chrome';
import { Icon } from './Icon';
import { ContactShadow, Press, ProductImage, WishButton } from './primitives';
import { useProductSheet } from './product/ProductSheet';
import { T } from './T';

type Variant = 'grid' | 'rail' | 'rank';

/**
 * Product tile. The packshot stands in a rice-paper "window" (the logo's lozenge);
 * tapping opens the product sheet over the current screen, with this list's other
 * products waiting at the edges for side-by-side comparison.
 */
export function ProductCard({
  product,
  variant = 'grid',
  width,
  rank,
  siblings,
  style,
}: {
  product: Product;
  variant?: Variant;
  width?: number;
  rank?: number;
  /** Ids of the list this card sits in — enables swipe-to-compare in the sheet. */
  siblings?: string[];
  style?: StyleProp<ViewStyle>;
}) {
  const wish = useWishlist();
  const sheet = useProductSheet();
  const { dispatch } = useStore();
  const toast = useToast();
  const brand = brandById(product.brandId);
  const size = product.sizes[0];
  const offer = offerFor(product, size.price);
  const unit = unitPrice(size.price, size.label);
  const needsChoice = (product.shades?.length ?? 0) > 1 || product.sizes.length > 1;
  const onSale = !!size.compareAt && size.compareAt > size.price;
  const bump = useSharedValue(1);
  const bumpStyle = useAnimatedStyle(() => ({ transform: [{ scale: bump.value }] }));
  const stageW = width ?? 160;
  const stageH = Math.round(stageW * 1.14);

  const open = () => sheet.open(product.id, siblings);
  const quickAdd = () => {
    if (needsChoice) return open();
    bump.value = withSequence(withTiming(0.8, { duration: 90 }), withSpring(1.12, { damping: 8, stiffness: 300 }), withSpring(1, motion.spring));
    haptic.success();
    dispatch({ type: 'bag/add', productId: product.id, sizeId: size.id });
    toast.show({ title: '已放入購物袋', body: product.name, image: product.image });
  };

  return (
    <View style={[{ width }, style]}>
      <Press onPress={open} scaleTo={0.975} accessibilityLabel={`${brand?.name ?? ''} ${product.name}，${lowestPrice(product)} 元`}>
        <View style={[styles.stage, { height: stageH }, windowShape(stageW, 0.3)]}>
          <ProductImage image={product.image} style={{ width: '64%', height: '66%' }} />
          <ContactShadow width={stageW * 0.36} opacity={0.12} style={{ marginTop: -3 }} />
          {rank !== undefined ? <T style={[styles.rank, rank < 3 && { color: color.tealInk }]}>{rank + 1}</T> : null}
          {offer && rank === undefined ? (
            <View style={styles.offer}>
              <T variant="tag" color={color.onDark}>
                {offer.title.replace(/ /g, '')}
              </T>
            </View>
          ) : null}
        </View>
        <View style={styles.meta}>
          <T variant="caption" color={color.ink2} numberOfLines={1} style={styles.brand}>
            {brand?.nameEn}
          </T>
          <T variant="name" numberOfLines={2} style={{ minHeight: 38 }}>
            {product.name}
          </T>
          <View style={styles.priceRow}>
            <T variant="price" color={onSale ? color.red : color.ink}>
              ${formatNumber(lowestPrice(product))}
            </T>
            {onSale ? (
              <T variant="caption" style={styles.strike}>
                ${formatNumber(size.compareAt!)}
              </T>
            ) : null}
          </View>
          <T variant="caption" numberOfLines={1} style={{ marginTop: 2 }}>
            {size.label}
            {unit ? `・${unit.per} $${formatNumber(unit.value)}` : ''}
          </T>
          {rank !== undefined && offer ? (
            <T variant="tag" color={color.tealDeep} style={{ marginTop: 4 }}>
              {offer.title.replace(/ /g, '')}
            </T>
          ) : null}
        </View>
      </Press>

      <View style={styles.wish}>
        <WishButton active={wish.has(product.id)} onToggle={() => wish.toggle(product.id)} size={17} tone="plain" />
      </View>
      <Animated.View style={[styles.addWrap, { top: stageH - 46 }, bumpStyle]}>
        <Press onPress={quickAdd} scaleTo={0.88} accessibilityLabel={needsChoice ? `選擇規格：${product.name}` : `放入購物袋：${product.name}`} style={styles.add}>
          <Icon name={needsChoice ? 'more' : 'plus'} size={17} color={color.onDark} strokeWidth={needsChoice ? 3 : 1.9} />
        </Press>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { width: '100%', backgroundColor: color.stage, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  rank: { position: 'absolute', top: 6, left: 14, fontFamily: font.numLight, fontSize: 40, lineHeight: 44, color: color.ink2 },
  offer: { position: 'absolute', left: 0, bottom: 0, backgroundColor: color.tealInk, paddingHorizontal: 9, paddingVertical: 4, borderTopRightRadius: 10 },
  wish: { position: 'absolute', top: 2, right: 2 },
  addWrap: { position: 'absolute', right: 8 },
  add: { width: 36, height: 36, borderRadius: 18, backgroundColor: color.tealInk, alignItems: 'center', justifyContent: 'center' },
  meta: { paddingTop: space.md, paddingRight: 2 },
  brand: { fontFamily: font.sansMedium, letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 3, fontSize: 10 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 6 },
  strike: { textDecorationLine: 'line-through', fontFamily: font.num },
});
