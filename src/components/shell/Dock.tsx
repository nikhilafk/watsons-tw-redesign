import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/Icon';
import { Press, ProductImage } from '@/components/primitives';
import { T } from '@/components/T';
import { haptic } from '@/lib/haptics';
import { formatNumber, useBag } from '@/store/store';
import { color, motion, shadow } from '@/theme';

export const DOCK_TABS: { name: string; label: string; icon: IconName }[] = [
  { name: 'index', label: '今日', icon: 'home' },
  { name: 'needs', label: '課題', icon: 'leaf' },
  { name: 'offers', label: '優惠', icon: 'tag' },
];

/**
 * 購物袋 bar — the bag is always in view: item count, the running total with the best
 * offer already applied, and a hairline showing progress to free delivery.
 */
export function BagBar({ bottom }: { bottom: number }) {
  const bag = useBag();
  const bump = useSharedValue(1);
  useEffect(() => {
    if (bag.itemCount > 0) bump.value = withSequence(withTiming(1.035, { duration: 120 }), withSpring(1, motion.spring));
  }, [bag.itemCount, bump]);
  const bumpStyle = useAnimatedStyle(() => ({ transform: [{ scale: bump.value }] }));
  if (bag.itemCount === 0) return null;

  const thumbs = bag.lines.slice(0, 3);
  const saved = bag.savings + bag.discount;
  const progress = bag.freeShippingGap > 0 ? Math.min(1, bag.subtotal / (bag.subtotal + bag.freeShippingGap)) : 1;
  const note = bag.nextCoupon && bag.nextCoupon.gap <= 400 ? `再買 $${formatNumber(bag.nextCoupon.gap)} 多折 $${bag.nextCoupon.coupon.discount - bag.discount}` : bag.freeShippingGap > 0 ? `再買 $${formatNumber(bag.freeShippingGap)} 免運` : saved > 0 ? `已套用最划算優惠，省 $${formatNumber(saved)}` : '已享免運';

  return (
    <Animated.View entering={FadeInDown.duration(motion.base)} exiting={FadeOutDown.duration(motion.fast)} style={[styles.bagWrap, { bottom }]}>
      <Animated.View style={bumpStyle}>
        <Press onPress={() => router.push('/bag' as Href)} scaleTo={0.98} style={styles.bag} accessibilityLabel={`購物袋 ${bag.itemCount} 件，合計 ${bag.total} 元，${note}`}>
          <View style={styles.thumbs}>
            {thumbs.map((l, i) => (
              <View key={l.key} style={[styles.thumb, { marginLeft: i ? -12 : 0, zIndex: 3 - i }]}>
                <ProductImage image={l.product.image} style={{ width: 22, height: 26 }} />
              </View>
            ))}
          </View>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <T variant="labelS">購物袋・{bag.itemCount} 件</T>
            <T variant="caption" color={color.tealDeep} numberOfLines={1}>
              {note}
            </T>
          </View>
          <T variant="price">${formatNumber(bag.total)}</T>
          <View style={styles.go}>
            <Icon name="arrowRight" size={16} color={color.onDark} />
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
          </View>
        </Press>
      </Animated.View>
    </Animated.View>
  );
}

/**
 * The dock: three destinations and — where the thumb rests — search.
 * Floats over content; the bag bar rides above it.
 */
export function Dock({ activeName, onTab }: { activeName: string; onTab: (name: string) => void }) {
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, 14) + 6;
  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <BagBar bottom={bottom + 70} />
      <View style={[styles.dock, { bottom }]}>
        {DOCK_TABS.map((t) => (
          <DockTab key={t.name} tab={t} focused={activeName === t.name} onPress={() => onTab(t.name)} />
        ))}
        <Press onPress={() => router.push('/search' as Href)} scaleTo={0.97} style={styles.search} accessibilityRole="search" accessibilityLabel="搜尋商品、品牌或課題">
          <Icon name="search" size={19} color={color.ink2} />
          <T variant="bodyS" color={color.ink2} numberOfLines={1}>
            想找什麼？
          </T>
        </Press>
      </View>
    </View>
  );
}

function DockTab({ tab, focused, onPress }: { tab: (typeof DOCK_TABS)[number]; focused: boolean; onPress: () => void }) {
  const on = useSharedValue(focused ? 1 : 0);
  useEffect(() => {
    on.value = withTiming(focused ? 1 : 0, { duration: motion.base, easing: motion.ease });
  }, [focused, on]);
  const dot = useAnimatedStyle(() => ({ opacity: on.value, transform: [{ scale: 0.3 + on.value * 0.7 }] }));
  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: -on.value * 2 }] }));
  return (
    <Pressable
      onPress={() => {
        if (!focused) haptic.select();
        onPress();
      }}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={tab.label}
      style={styles.tab}>
      <Animated.View style={[{ alignItems: 'center' }, lift]}>
        <Icon name={tab.icon} size={21} color={focused ? color.onDark : color.onDark2} strokeWidth={focused ? 1.8 : 1.5} />
        <T variant="caption" color={focused ? color.onDark : color.onDark2} style={styles.tabLabel}>
          {tab.label}
        </T>
      </Animated.View>
      <Animated.View style={[styles.dot, dot]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: 16, right: 16, height: 62, borderRadius: 31, backgroundColor: color.tealInk, flexDirection: 'row', alignItems: 'center', paddingLeft: 8, paddingRight: 8, ...shadow.float },
  tab: { width: 58, height: 62, alignItems: 'center', justifyContent: 'center' },
  tabLabel: { fontSize: 10, lineHeight: 13, marginTop: 2 },
  dot: { position: 'absolute', bottom: 7, width: 4, height: 4, borderRadius: 2, backgroundColor: color.teal },
  search: { flex: 1, height: 46, borderRadius: 23, backgroundColor: color.onDark, marginLeft: 6, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16 },
  bagWrap: { position: 'absolute', left: 16, right: 16 },
  bag: { height: 56, borderRadius: 18, backgroundColor: color.porcelain, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, overflow: 'hidden', ...shadow.float, shadowOpacity: 0.12 },
  thumbs: { flexDirection: 'row' },
  thumb: { width: 34, height: 34, borderRadius: 17, backgroundColor: color.stage, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: color.porcelain },
  go: { width: 34, height: 34, borderRadius: 17, backgroundColor: color.tealInk, alignItems: 'center', justifyContent: 'center', marginLeft: 10 },
  progressTrack: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, backgroundColor: color.line },
  progressFill: { height: 2, backgroundColor: color.teal },
});
