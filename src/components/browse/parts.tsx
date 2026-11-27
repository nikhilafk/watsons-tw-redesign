import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';

import { useToast } from '@/components/chrome';
import { Icon, type IconName } from '@/components/Icon';
import { ContactShadow, IconButton, Photo, Press, ProductImage, Reveal } from '@/components/primitives';
import { useProductSheet } from '@/components/product/ProductSheet';
import { ProductCard } from '@/components/ProductCard';
import { BagBar } from '@/components/shell/Dock';
import { T } from '@/components/T';
import { brandLogos } from '@/data/brandLogos';
import { brandById } from '@/data/brands';
import type { PhotoKey } from '@/data/photos';
import { lowestPrice } from '@/data/products';
import type { Brand, Product } from '@/data/types';
import { haptic } from '@/lib/haptics';
import { formatNumber, unitPrice, useBag, useStore } from '@/store/store';
import { color, font, layout, motion, space, windowShape, type TypeVariant } from '@/theme';

import { matchRange, offerLine } from './data';

export const GRID_GAP = 14;

/** Column width for the 2-up product grid (gutter 20, gap 14). */
export function useGridColumn(inset = 0) {
  const { width } = useWindowDimensions();
  return Math.floor((width - inset - space.gutter * 2 - GRID_GAP) / 2);
}

// ——— Quiet app bar ————————————————————————————————————————————————————
/**
 * App bar for the browse screens: the ground's own colour, a back chevron and at most one
 * action. The page's 源雲明體 title lives in the content; a compact copy settles into the bar
 * (with a hairline) once that title has scrolled away.
 */
export function QuietBar({ title, solid = true, right, ground = color.canvas }: { title?: string; solid?: boolean; right?: ReactNode; ground?: string }) {
  const insets = useSafeAreaInsets();
  const p = useSharedValue(solid ? 1 : 0);
  useEffect(() => {
    p.value = withTiming(solid ? 1 : 0, { duration: motion.base, easing: motion.ease });
  }, [solid, p]);
  const rule = useAnimatedStyle(() => ({ opacity: p.value }));
  const titleStyle = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ translateY: (1 - p.value) * 6 }] }));
  return (
    <View style={[styles.bar, { paddingTop: insets.top, height: insets.top + layout.appBarHeight, backgroundColor: ground }]}>
      <View style={styles.barRow}>
        <IconButton name="chevronLeft" label="返回" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <Animated.View style={[styles.barTitle, titleStyle]} pointerEvents="none">
          {title ? (
            <T variant="h3" numberOfLines={1}>
              {title}
            </T>
          ) : null}
        </Animated.View>
        <View style={styles.barRight}>{right}</View>
      </View>
      <Animated.View style={[styles.barRule, rule]} pointerEvents="none" />
    </View>
  );
}

/** The one bar action on browse screens — the bag already rides at the bottom. */
export function BarSearch() {
  return <IconButton name="search" label="搜尋" onPress={() => router.push('/search' as Href)} />;
}

// ——— Bag bar on pushed screens ————————————————————————————————————————
/** The always-visible bag, for screens that sit outside the dock. */
export function FloatingBag() {
  const insets = useSafeAreaInsets();
  return <BagBar bottom={Math.max(insets.bottom, 14) + 6} />;
}

/** Bottom padding that keeps the last row clear of the bag bar. */
export function useBagInset() {
  const insets = useSafeAreaInsets();
  const { itemCount } = useBag();
  return Math.max(insets.bottom, 14) + (itemCount > 0 ? 74 : 0) + space.xxl;
}

// ——— Brand mark ————————————————————————————————————————————————————————
const logoOf = (id: string) => (brandLogos as Record<string, unknown>)[id] as number | undefined;
export const hasLogo = (id: string) => !!logoOf(id);

/** The brand's real logo when we have one; otherwise its Latin name set quietly in charcoal. */
export function BrandMark({ brand, width, height, align = 'center', style }: { brand: Brand; width: number; height: number; align?: 'left' | 'center'; style?: StyleProp<ViewStyle> }) {
  const logo = logoOf(brand.id);
  if (logo) {
    return (
      <Image
        source={logo}
        style={[{ width, height }, style as object]}
        contentFit="contain"
        contentPosition={align === 'left' ? 'left' : 'center'}
        accessibilityLabel={brand.name}
        accessibilityIgnoresInvertColors
      />
    );
  }
  const size = Math.min(height * 0.6, (width / Math.max(4, brand.nameEn.length)) * 1.5);
  return (
    <View style={[{ width, height, justifyContent: 'center', alignItems: align === 'left' ? 'flex-start' : 'center' }, style]}>
      <T numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: font.numSemi, fontSize: size, lineHeight: size * 1.2, color: color.ink, letterSpacing: 0.2 }}>
        {brand.nameEn}
      </T>
    </View>
  );
}

// ——— The window ————————————————————————————————————————————————————————
/** A photograph behind the logo-lozenge mask. */
export function Window({ photo, width, height, ratio, style, priority }: { photo: PhotoKey; width: number; height: number; ratio?: number; style?: StyleProp<ViewStyle>; priority?: 'high' | 'normal' }) {
  return (
    <View style={[{ width, height, overflow: 'hidden', backgroundColor: color.stage }, windowShape(width, ratio), style]}>
      <Photo photo={photo} tint={color.stage} style={StyleSheet.absoluteFill} priority={priority} />
    </View>
  );
}

// ——— Highlighted text ——————————————————————————————————————————————————
/** Sets the matched part of `text` in charcoal medium; the rest steps back. */
export function Highlight({ text, q, variant = 'label', style, numberOfLines = 1 }: { text: string; q: string; variant?: TypeVariant; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  const r = matchRange(text, q);
  if (!r) {
    return (
      <T variant={variant} numberOfLines={numberOfLines} style={style}>
        {text}
      </T>
    );
  }
  return (
    <T variant={variant} color={color.ink2} numberOfLines={numberOfLines} style={[{ fontFamily: font.sans }, style]}>
      {text.slice(0, r[0])}
      <T variant={variant} color={color.ink} style={{ fontFamily: font.sansBold }}>
        {text.slice(r[0], r[1])}
      </T>
      {text.slice(r[1])}
    </T>
  );
}

// ——— Headings ————————————————————————————————————————————————————————
function HeadLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} style={styles.headLink} accessibilityLabel={label}>
      <T variant="labelS" color={color.tealDeep}>
        {label}
      </T>
      <Icon name="arrowRight" size={13} color={color.tealDeep} />
    </Press>
  );
}

/** Small tracked label over an index — for sections that are lists of places to go. */
export function IndexHead({ label, note, action, onAction, style }: { label: string; note?: string; action?: string; onAction?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.indexHead, style]}>
      <T variant="eyebrow">{label}</T>
      {action && onAction ? <HeadLink label={action} onPress={onAction} /> : note ? <T variant="caption">{note}</T> : null}
    </View>
  );
}

/** 源雲明體 section title with a quiet note or a text link at the right. */
export function SectionHead({ title, note, action, onAction, style }: { title: string; note?: string; action?: string; onAction?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.sectionHead, style]}>
      <T variant="h2" accessibilityRole="header">
        {title}
      </T>
      {action && onAction ? <HeadLink label={action} onPress={onAction} /> : note ? <T variant="caption">{note}</T> : null}
    </View>
  );
}

// ——— Pills & buttons ——————————————————————————————————————————————————
/**
 * Choice pill. Selected is charcoal; unselected is a hairline outline, or — `bare` — plain
 * text, for rails where the outline would turn into a row of boxes.
 */
export function Pill({ label, count, selected, onPress, icon, bare }: { label: string; count?: number; selected?: boolean; onPress?: () => void; icon?: IconName; bare?: boolean }) {
  return (
    <Press
      onPress={onPress}
      haptics
      scaleTo={0.95}
      accessibilityState={{ selected }}
      accessibilityLabel={count !== undefined ? `${label}，${count} 件` : label}
      style={[styles.pill, bare && styles.pillBare, selected && styles.pillOn]}>
      {icon ? <Icon name={icon} size={14} color={selected ? color.onDark : color.ink2} strokeWidth={1.8} /> : null}
      <T variant="labelS" color={selected ? color.onDark : bare ? color.ink2 : color.ink}>
        {label}
      </T>
      {count !== undefined ? <T style={[styles.pillCount, selected && { color: color.onDark2 }]}>{count}</T> : null}
    </Press>
  );
}

/** 墨綠 primary button, or a charcoal outline for the secondary action. */
export function InkButton({ label, onPress, variant = 'ink', disabled, style }: { label: string; onPress?: () => void; variant?: 'ink' | 'line'; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const line = variant === 'line';
  return (
    <Press
      onPress={disabled ? undefined : onPress}
      haptics
      dimmed={disabled}
      scaleTo={0.97}
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={[styles.button, line ? styles.buttonLine : styles.buttonInk, style]}>
      <T variant="button" color={line ? color.ink : color.onDark} numberOfLines={1}>
        {label}
      </T>
    </Press>
  );
}

// ——— Empty state ——————————————————————————————————————————————————————
/** Editorial empty state: a small teal mark, a 源雲明體 line, one way forward. No illustration. */
export function Quiet({ title, body, action, onAction, children, style }: { title: string; body: string; action?: string; onAction?: () => void; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.quiet, style]}>
      <View style={styles.quietMark} />
      <T variant="h1" style={{ marginTop: 18 }}>
        {title}
      </T>
      <T variant="body" style={{ marginTop: 8, maxWidth: 310 }}>
        {body}
      </T>
      {action ? <InkButton variant="line" label={action} onPress={onAction} style={styles.quietAction} /> : null}
      {children}
    </View>
  );
}

// ——— Grid ———————————————————————————————————————————————————————————————
/** 2-up grid. Every card carries the whole list as siblings, so the sheet can compare across it. */
export function ProductGrid({ list, colW, siblings, startIndex = 0 }: { list: Product[]; colW: number; siblings?: string[]; startIndex?: number }) {
  const ids = siblings ?? list.map((p) => p.id);
  return (
    <View style={styles.grid}>
      {list.map((p, i) => (
        <Reveal key={p.id} index={Math.min((startIndex + i) % 8, 5)} style={{ width: colW }}>
          <ProductCard product={p} width={colW} siblings={ids} />
        </Reveal>
      ))}
    </View>
  );
}

// ——— Comparison row ————————————————————————————————————————————————————
/**
 * List view is for comparing: the same cut-out, but with price and unit price set as a
 * column of figures at the right so they can be read down the list.
 */
export function ProductRow({ product, siblings, first, keyFigure }: { product: Product; siblings?: string[]; first?: boolean; keyFigure?: 'unit' }) {
  const sheet = useProductSheet();
  const { dispatch } = useStore();
  const toast = useToast();
  const brand = brandById(product.brandId);
  const size = product.sizes[0];
  const unit = unitPrice(size.price, size.label);
  const offer = offerLine(product);
  const needsChoice = (product.shades?.length ?? 0) > 1 || product.sizes.length > 1;
  const onSale = !!size.compareAt && size.compareAt > size.price;
  const pack = (product.shades?.length ?? 0) > 1 ? `${size.label}・${product.shades!.length} 色` : product.sizes.length > 1 ? `${product.sizes.length} 種容量` : size.label;

  const open = () => sheet.open(product.id, siblings);
  const add = () => {
    if (needsChoice) return open();
    haptic.success();
    dispatch({ type: 'bag/add', productId: product.id, sizeId: size.id });
    toast.show({ title: '已放入購物袋', body: product.name, image: product.image });
  };

  return (
    <View style={[styles.row, !first && styles.rowRule]}>
      <Press onPress={open} scaleTo={0.985} style={styles.rowMain} accessibilityLabel={`${brand?.name ?? ''} ${product.name}，${lowestPrice(product)} 元${unit ? `，${unit.per} ${unit.value} 元` : ''}`}>
        <View style={[styles.rowStage, windowShape(74, 0.3)]}>
          <ProductImage image={product.image} style={{ width: 48, height: 60 }} />
          <ContactShadow width={30} opacity={0.12} style={{ marginTop: -2 }} />
        </View>
        <View style={{ flex: 1 }}>
          <T variant="caption" color={color.ink2} numberOfLines={1} style={styles.brandCaps}>
            {brand?.nameEn}
          </T>
          <T variant="name" numberOfLines={2}>
            {product.name}
          </T>
          <T variant="caption" numberOfLines={1} style={{ marginTop: 3 }}>
            {pack}
          </T>
          {offer ? (
            <T variant="tag" color={color.tealDeep} numberOfLines={1} style={{ marginTop: 4 }}>
              {offer}
            </T>
          ) : null}
        </View>
        <View style={styles.rowFigures}>
          <T variant="price" color={onSale ? color.red : color.ink}>
            ${formatNumber(lowestPrice(product))}
          </T>
          {onSale ? (
            <T variant="caption" style={styles.strike}>
              ${formatNumber(size.compareAt!)}
            </T>
          ) : null}
          {unit ? (
            <View style={styles.rowUnit}>
              <T variant="caption">{unit.per}</T>
              <View style={keyFigure === 'unit' ? styles.keyFigure : null}>
                <T style={styles.rowUnitValue}>${formatNumber(unit.value)}</T>
              </View>
            </View>
          ) : null}
        </View>
      </Press>
      <Press onPress={add} scaleTo={0.88} style={styles.rowAdd} accessibilityLabel={needsChoice ? `選擇規格：${product.name}` : `放入購物袋：${product.name}`}>
        <Icon name={needsChoice ? 'more' : 'plus'} size={16} color={color.tealInk} strokeWidth={needsChoice ? 3 : 1.9} />
      </Press>
    </View>
  );
}

// ——— Grid / list toggle ————————————————————————————————————————————————
function ViewGlyph({ kind, tone }: { kind: 'grid' | 'list'; tone: string }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 16 16">
      {kind === 'grid' ? (
        <>
          <Rect x={1.5} y={1.5} width={5} height={5.5} rx={1} stroke={tone} strokeWidth={1.3} fill="none" />
          <Rect x={9.5} y={1.5} width={5} height={5.5} rx={1} stroke={tone} strokeWidth={1.3} fill="none" />
          <Rect x={1.5} y={9.5} width={5} height={5.5} rx={1} stroke={tone} strokeWidth={1.3} fill="none" />
          <Rect x={9.5} y={9.5} width={5} height={5.5} rx={1} stroke={tone} strokeWidth={1.3} fill="none" />
        </>
      ) : (
        <Path d="M1.5 3.5h13M1.5 8h13M1.5 12.5h13" stroke={tone} strokeWidth={1.3} strokeLinecap="round" fill="none" />
      )}
    </Svg>
  );
}

export function ViewToggle({ value, onChange }: { value: 'grid' | 'list'; onChange: (v: 'grid' | 'list') => void }) {
  return (
    <View style={styles.toggle} accessibilityRole="radiogroup" accessibilityLabel="檢視方式">
      {(['grid', 'list'] as const).map((k) => (
        <Press
          key={k}
          onPress={() => {
            haptic.select();
            onChange(k);
          }}
          scaleTo={0.9}
          hitSlop={{ top: 8, bottom: 8, left: 2, right: 2 }}
          accessibilityRole="radio"
          accessibilityState={{ selected: value === k }}
          accessibilityLabel={k === 'grid' ? '格狀檢視' : '比價列表'}
          style={styles.toggleBtn}>
          <ViewGlyph kind={k} tone={value === k ? color.ink : color.muted} />
          <View style={[styles.toggleMark, value === k && { backgroundColor: color.ink }]} />
        </Press>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 },
  barRow: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 },
  barTitle: { position: 'absolute', left: 60, right: 60, alignItems: 'center' },
  barRight: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center' },
  barRule: { position: 'absolute', left: 0, right: 0, bottom: 0, height: StyleSheet.hairlineWidth, backgroundColor: color.lineStrong },
  headLink: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32, paddingLeft: 12 },
  indexHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32, paddingHorizontal: space.gutter },
  sectionHead: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: space.gutter, marginBottom: 14 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 14, borderRadius: 17, borderWidth: 1, borderColor: color.lineStrong },
  pillBare: { borderColor: 'transparent', paddingHorizontal: 12 },
  pillOn: { backgroundColor: color.ink, borderColor: color.ink },
  pillCount: { fontFamily: font.num, fontSize: 11, lineHeight: 14, color: color.muted },
  button: { height: 52, borderRadius: 26, paddingHorizontal: space.xl, alignItems: 'center', justifyContent: 'center' },
  buttonInk: { backgroundColor: color.tealInk },
  buttonLine: { borderWidth: 1, borderColor: color.ink },
  quiet: { paddingHorizontal: space.gutter, paddingTop: space.xxxl, paddingBottom: space.xxl },
  quietMark: { width: 28, height: 2, backgroundColor: color.teal },
  quietAction: { marginTop: space.xl, alignSelf: 'flex-start', height: 46, paddingHorizontal: 24 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GRID_GAP, rowGap: space.xxl, paddingHorizontal: space.gutter },
  row: { flexDirection: 'row', alignItems: 'center', marginHorizontal: space.gutter },
  rowRule: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  rowStage: { width: 74, height: 88, backgroundColor: color.stage, alignItems: 'center', justifyContent: 'center' },
  brandCaps: { fontFamily: font.sansMedium, letterSpacing: 1.2, textTransform: 'uppercase', fontSize: 10, marginBottom: 2 },
  rowFigures: { alignItems: 'flex-end', minWidth: 62 },
  strike: { textDecorationLine: 'line-through', fontFamily: font.num },
  rowUnit: { alignItems: 'flex-end', marginTop: 8 },
  rowUnitValue: { fontFamily: font.numLight, fontSize: 18, lineHeight: 22, color: color.ink, fontVariant: ['tabular-nums', 'lining-nums'] },
  keyFigure: { borderBottomWidth: 2, borderBottomColor: color.logoRed },
  rowAdd: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: color.lineStrong, alignItems: 'center', justifyContent: 'center', marginLeft: 12 },
  toggle: { flexDirection: 'row', alignItems: 'center' },
  toggleBtn: { width: 32, height: 44, alignItems: 'center', justifyContent: 'center' },
  toggleMark: { position: 'absolute', bottom: 8, width: 4, height: 4, borderRadius: 2, backgroundColor: 'transparent' },
});
