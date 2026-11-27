import { Image, type ImageProps } from 'expo-image';
import { useState, type ReactNode } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { focusX } from '@/data/focus';
import { photos, type PhotoKey } from '@/data/photos';
import { productImages, type ProductImageKey } from '@/data/productImages';
import type { Promo } from '@/data/types';
import { haptic } from '@/lib/haptics';
import { formatNumber } from '@/store/store';
import { color, font, layout, leaf, motion, radius, space } from '@/theme';

import { Icon, type IconName } from './Icon';
import { T } from './T';

// ——— Press ———————————————————————————————————————————————————————————
type PressProps = PressableProps & {
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  haptics?: boolean;
  dimmed?: boolean;
  children?: ReactNode;
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Tactile press: a quick springy squeeze, no opacity flashing. */
export function Press({ style, scaleTo = 0.96, haptics = false, dimmed = false, onPressIn, onPressOut, onPress, children, ...rest }: PressProps) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }], opacity: dimmed ? 0.4 : 1 }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      hitSlop={layout.hitSlop}
      onPressIn={(e) => {
        s.value = withTiming(scaleTo, { duration: motion.fast, easing: motion.ease });
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        s.value = withSpring(1, motion.spring);
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptics) haptic.select();
        onPress?.(e);
      }}
      {...rest}
      style={[style, a]}>
      {children}
    </AnimatedPressable>
  );
}

// ——— Imagery ——————————————————————————————————————————————————————————
type PhotoProps = Omit<ImageProps, 'source'> & { photo: PhotoKey; tint?: string };

/** Lifestyle photography (licensed stock). */
export function Photo({ photo, style, tint = color.mint, transition = 220, contentFit = 'cover', contentPosition, ...rest }: PhotoProps) {
  const fx = focusX[photo];
  return (
    <Image
      source={photos[photo]}
      style={[{ backgroundColor: tint }, style]}
      contentFit={contentFit}
      contentPosition={contentPosition ?? (fx !== undefined ? { left: `${Math.round(fx * 100)}%`, top: '50%' } : 'center')}
      transition={transition}
      cachePolicy="memory-disk"
      accessibilityIgnoresInvertColors
      {...rest}
    />
  );
}

/** Real product packshot (transparent cut-out) — always `contain`, never cropped. */
export function ProductImage({ image, style, ...rest }: Omit<ImageProps, 'source'> & { image: ProductImageKey | PhotoKey }) {
  const isProduct = image in productImages;
  const src = isProduct ? (productImages as Record<string, number>)[image] : (photos as Record<string, number>)[image];
  return (
    <Image
      source={src}
      style={style}
      contentFit={isProduct ? 'contain' : 'cover'}
      transition={200}
      cachePolicy="memory-disk"
      accessibilityIgnoresInvertColors
      {...rest}
    />
  );
}

/** Soft elliptical contact shadow that grounds a floating product cut-out. */
export function ContactShadow({ width, opacity = 0.16, style }: { width: number; opacity?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      pointerEvents="none"
      style={[
        { width, height: Math.max(6, width * 0.09), borderRadius: width, backgroundColor: `rgba(13,79,81,${opacity})`, alignSelf: 'center' },
        Platform.OS === 'web' ? ({ filter: 'blur(5px)' } as object) : { opacity: 0.8 },
        style,
      ]}
    />
  );
}

// ——— Buttons ————————————————————————————————————————————————————————
type ButtonProps = {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'sale' | 'light' | 'ghost';
  icon?: IconName;
  trailing?: ReactNode;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  size?: 'md' | 'sm';
};

export function Button({ label, onPress, variant = 'primary', icon, trailing, disabled, style, accessibilityLabel, size = 'md' }: ButtonProps) {
  const fg = variant === 'primary' || variant === 'sale' ? color.white : variant === 'secondary' ? color.ink : color.tealDeep;
  return (
    <Press
      onPress={disabled ? undefined : onPress}
      haptics
      dimmed={disabled}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      style={[
        styles.button,
        size === 'sm' && styles.buttonSm,
        variant === 'primary' && { backgroundColor: color.tealDeep },
        variant === 'sale' && { backgroundColor: color.red },
        variant === 'secondary' && { backgroundColor: 'transparent', borderWidth: 1, borderColor: color.ink },
        variant === 'light' && { backgroundColor: color.white },
        variant === 'ghost' && { backgroundColor: color.mint },
        style,
      ]}>
      {icon ? <Icon name={icon} size={size === 'sm' ? 16 : 19} color={fg} strokeWidth={2} /> : null}
      <T variant="button" color={fg} style={size === 'sm' ? { fontSize: 13 } : undefined}>
        {label}
      </T>
      {trailing}
    </Press>
  );
}

export function IconButton({
  name,
  onPress,
  label,
  tone = 'plain',
  size = 22,
  badge,
  color: c = color.ink,
}: {
  name: IconName;
  onPress?: () => void;
  label: string;
  tone?: 'plain' | 'veil' | 'mint';
  size?: number;
  badge?: number;
  color?: string;
}) {
  return (
    <Press onPress={onPress} accessibilityLabel={label} haptics style={[styles.iconButton, tone === 'veil' && styles.iconVeil, tone === 'mint' && styles.iconMint]}>
      <Icon name={name} size={size} color={c} />
      {badge ? (
        <View style={styles.badge}>
          <T style={styles.badgeText}>{badge > 99 ? '99+' : badge}</T>
        </View>
      ) : null}
    </Press>
  );
}

// ——— Layout helpers ————————————————————————————————————————————————
export function Hairline({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: StyleSheet.hairlineWidth * 2, backgroundColor: color.line }, style]} />;
}

export function Gap({ h = 0, w = 0 }: { h?: number; w?: number }) {
  return <View style={{ height: h, width: w }} />;
}

/** Section title: rounded 粉圓 headline + the logo's red underline stroke. */
export function SectionHeader({
  title,
  note,
  action = '看全部',
  onAction,
  style,
  icon,
  tone = color.ink,
}: {
  title: string;
  note?: string;
  action?: string | null;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
  icon?: IconName;
  tone?: string;
}) {
  return (
    <View style={[styles.sectionHeader, style]}>
      <View style={{ flex: 1 }}>
        <View style={styles.sectionTitleRow}>
          {icon ? <Icon name={icon} size={18} color={color.tealDeep} strokeWidth={1.8} /> : null}
          <T variant="h2" color={tone}>
            {title}
          </T>
          {note ? (
            <T variant="caption" style={{ marginLeft: 4, marginTop: 4 }}>
              {note}
            </T>
          ) : null}
        </View>
        <View style={styles.redStroke} />
      </View>
      {action && onAction ? (
        <Press onPress={onAction} accessibilityLabel={`${title}，${action}`} style={styles.sectionAction}>
          <T variant="labelS" color={color.tealDeep}>
            {action}
          </T>
          <Icon name="chevronRight" size={14} color={color.tealDeep} strokeWidth={2} />
        </Press>
      ) : null}
    </View>
  );
}

// ——— Price ———————————————————————————————————————————————————————————
export function Price({ value, compareAt, size = 'md', tone }: { value: number; compareAt?: number; size?: 'sm' | 'md' | 'lg'; tone?: string }) {
  const big = size === 'lg';
  // Charcoal by default; refined red only when the item is actually discounted.
  tone = tone ?? (compareAt && compareAt > value ? color.red : color.ink);
  return (
    <View style={styles.priceRow}>
      <T style={[styles.currency, big && { fontSize: 15, marginBottom: 3 }, { color: tone }]}>$</T>
      <T variant={big ? 'priceL' : size === 'sm' ? 'priceS' : 'price'} color={tone}>
        {formatNumber(value)}
      </T>
      {compareAt && compareAt > value ? (
        <T variant="caption" style={styles.strike}>
          ${formatNumber(compareAt)}
        </T>
      ) : null}
    </View>
  );
}

// ——— Promo badges ——————————————————————————————————————————————————————
export const promoMeta: Record<Promo, { label: string; bg: string; fg: string; icon?: IconName; border?: string }> = {
  bogo: { label: '買1送1', bg: color.ink, fg: color.lemonSoft },
  second50: { label: '第2件5折', bg: color.coral, fg: color.white },
  online: { label: '網路限定', bg: color.porcelain, fg: color.ink, border: color.lineStrong },
  new: { label: '新品', bg: color.porcelain, fg: color.botanical, border: color.botanical },
  express: { label: '閃電送', bg: color.porcelain, fg: color.ink, icon: 'bolt', border: color.lineStrong },
  points: { label: '寵i加碼', bg: color.tealDeep, fg: color.white },
  gift: { label: '滿額贈', bg: color.lemonSoft, fg: color.ink, icon: 'gift' },
};

export function PromoBadge({ promo, compact }: { promo: Promo; compact?: boolean }) {
  const m = promoMeta[promo];
  return (
    <View style={[styles.promo, { borderRadius: 3, backgroundColor: m.bg }, m.border ? { borderWidth: 1, borderColor: m.border } : null, compact && { paddingHorizontal: 5 }]}>
      {m.icon ? <Icon name={m.icon} size={10} color={m.fg} strokeWidth={2.2} /> : null}
      <T variant="tag" color={m.fg}>
        {m.label}
      </T>
    </View>
  );
}

/** Round promo sticker for campaign artwork (slightly rotated, like a shop-window decal). */
export function Sticker({ top, bottom, bg = color.red, fg = color.white, size = 84, rotate = -10, style }: { top: string; bottom?: string; bg?: string; fg?: string; size?: number; rotate?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: `${rotate}deg` }] }, style]}>
      <T variant="h2" color={fg} style={{ fontSize: size * 0.24, lineHeight: size * 0.3 }}>
        {top}
      </T>
      {bottom ? (
        <T variant="tag" color={fg} style={{ fontSize: size * 0.13, lineHeight: size * 0.17, opacity: 0.95 }}>
          {bottom}
        </T>
      ) : null}
    </View>
  );
}

// ——— Wish (heart) ——————————————————————————————————————————————————————
export function WishButton({ active, onToggle, size = 18, tone = 'veil' }: { active: boolean; onToggle: () => void; size?: number; tone?: 'veil' | 'plain' }) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={active ? '取消收藏' : '加入收藏'}
      accessibilityState={{ selected: active }}
      hitSlop={layout.hitSlop}
      onPress={() => {
        s.value = withSequence(withTiming(0.7, { duration: 90 }), withSpring(1.18, { damping: 6, stiffness: 300 }), withSpring(1, motion.spring));
        active ? haptic.select() : haptic.light();
        onToggle();
      }}
      style={[styles.wish, tone === 'veil' && styles.wishVeil]}>
      <Animated.View style={a}>
        <Icon name="heart" size={size} color={active ? color.red : color.ink2} filled={active} strokeWidth={1.9} />
      </Animated.View>
    </Pressable>
  );
}

// ——— Chips, swatches, stepper ——————————————————————————————————————————
export function Chip({ label, selected, onPress, icon, count }: { label: string; selected?: boolean; onPress?: () => void; icon?: IconName; count?: number }) {
  return (
    <Press onPress={onPress} haptics scaleTo={0.94} accessibilityState={{ selected }} style={[styles.chip, selected && styles.chipOn]}>
      {icon ? <Icon name={icon} size={14} color={selected ? color.white : color.ink2} strokeWidth={2} /> : null}
      <T variant="labelS" color={selected ? color.white : color.ink}>
        {label}
      </T>
      {count !== undefined ? (
        <T variant="caption" color={selected ? 'rgba(255,255,255,0.8)' : color.muted}>
          {count}
        </T>
      ) : null}
    </Press>
  );
}

export function Swatch({ hex, selected, onPress, size = 30, label }: { hex: string; selected?: boolean; onPress?: () => void; size?: number; label: string }) {
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress?.();
      }}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      hitSlop={6}
      style={[styles.swatchRing, { width: size + 10, height: size + 10, borderRadius: (size + 10) / 2 }, selected && { borderColor: color.teal }]}>
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: hex }} />
    </Pressable>
  );
}

export function Stepper({ value, onChange, min = 0, max = 10, compact }: { value: number; onChange: (v: number) => void; min?: number; max?: number; compact?: boolean }) {
  const h = compact ? 30 : 36;
  return (
    <View style={[styles.stepper, { height: h }]}>
      <Press onPress={() => onChange(Math.max(min, value - 1))} accessibilityLabel="減少數量" haptics style={[styles.stepperBtn, { width: h, height: h }]}>
        <Icon name="minus" size={14} color={value <= min ? color.muted : color.ink} strokeWidth={2.2} />
      </Press>
      <T variant="num" style={styles.stepperValue} accessibilityLabel={`數量 ${value}`}>
        {value}
      </T>
      <Press onPress={() => onChange(Math.min(max, value + 1))} accessibilityLabel="增加數量" haptics style={[styles.stepperBtn, { width: h, height: h }]}>
        <Icon name="plus" size={14} color={value >= max ? color.muted : color.ink} strokeWidth={2.2} />
      </Press>
    </View>
  );
}

// ——— Text field ——————————————————————————————————————————————————————
export function Field({ label, hint, error, style, ...rest }: TextInputProps & { label: string; hint?: string; error?: string | null }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={style}>
      <T variant="labelS" color={color.ink2} style={{ marginBottom: 6 }}>
        {label}
      </T>
      <TextInput
        placeholderTextColor={color.muted}
        selectionColor={color.teal}
        {...rest}
        onFocus={(e) => {
          setFocused(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
        style={[styles.field, Platform.OS === 'web' && ({ outlineWidth: 0 } as object), focused && styles.fieldFocus, error ? styles.fieldError : null]}
      />
      {error ? (
        <T variant="caption" color={color.red} style={{ marginTop: 5 }}>
          {error}
        </T>
      ) : hint ? (
        <T variant="caption" style={{ marginTop: 5 }}>
          {hint}
        </T>
      ) : null}
    </View>
  );
}

// ——— Motion ——————————————————————————————————————————————————————————
export function Reveal({ index = 0, children, style, fade }: { index?: number; children: ReactNode; style?: StyleProp<ViewStyle>; fade?: boolean }) {
  const entering = fade ? FadeIn.duration(motion.slow).delay(index * motion.stagger) : FadeInDown.duration(motion.slow).delay(index * motion.stagger);
  return (
    <Animated.View entering={entering} style={style}>
      {children}
    </Animated.View>
  );
}

// ——— States ——————————————————————————————————————————————————————————
export function EmptyState({
  illustration,
  title,
  body,
  action,
  onAction,
  style,
}: {
  illustration?: number;
  title: string;
  body: string;
  action?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.empty, style]}>
      {illustration ? <Image source={illustration} style={styles.emptyArt} contentFit="contain" /> : null}
      <T variant="h2" align="center">
        {title}
      </T>
      <T variant="body" align="center" style={{ marginTop: 6, maxWidth: 290 }}>
        {body}
      </T>
      {action ? <Button label={action} onPress={onAction} style={{ marginTop: space.xl, minWidth: 200 }} /> : null}
    </View>
  );
}

/** Placeholder block for loading states. */
export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  return <Animated.View entering={FadeIn.duration(motion.base)} style={[{ backgroundColor: color.mintSoft, borderRadius: radius.sm }, style]} />;
}

const styles = StyleSheet.create({
  button: {
    height: 50,
    paddingHorizontal: space.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: radius.pill,
  },
  buttonSm: { height: 36, paddingHorizontal: space.lg },
  iconButton: { width: layout.minTouch, height: layout.minTouch, alignItems: 'center', justifyContent: 'center' },
  iconVeil: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.92)' },
  iconMint: { width: 38, height: 38, borderRadius: 19, backgroundColor: color.mint },
  badge: {
    position: 'absolute',
    top: 4,
    right: 2,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: color.red,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: color.white,
  },
  badgeText: { fontFamily: font.numBold, fontSize: 9.5, lineHeight: 12, color: color.white },
  sectionHeader: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: space.gutter, marginBottom: space.md },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  redStroke: { width: 18, height: 2, borderRadius: 1, backgroundColor: color.teal, marginTop: 6 },
  sectionAction: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 6, paddingLeft: 8 },
  priceRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 1 },
  currency: { fontFamily: font.num, fontSize: 11.5, lineHeight: 16, marginBottom: 2, marginRight: 1 },
  strike: { textDecorationLine: 'line-through', marginLeft: 6, marginBottom: 2, fontFamily: font.num },
  promo: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 1.5, alignSelf: 'flex-start' },
  wish: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  wishVeil: { borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.0)' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: color.white,
    borderWidth: 1,
    borderColor: color.lineStrong,
  },
  chipOn: { backgroundColor: color.ink, borderColor: color.ink },
  swatchRing: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: color.mintSoft, borderRadius: radius.pill },
  stepperBtn: { alignItems: 'center', justifyContent: 'center' },
  stepperValue: { minWidth: 22, textAlign: 'center' },
  field: {
    fontFamily: font.sans,
    fontSize: 16,
    color: color.ink,
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: color.porcelain,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: color.line,
  },
  fieldFocus: { borderColor: color.tealDeep, backgroundColor: color.white },
  fieldError: { borderColor: color.red, backgroundColor: color.coralSoft },
  empty: { alignItems: 'center', paddingHorizontal: space.xxl, paddingVertical: space.xxxl },
  emptyArt: { width: 220, height: 170, marginBottom: space.lg },
});
