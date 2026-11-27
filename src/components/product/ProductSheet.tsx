import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { FlatList, Modal, PanResponder, Platform, Pressable, StyleSheet, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { productById } from '@/data/products';
import type { Product } from '@/data/types';
import { haptic } from '@/lib/haptics';
import { color, motion } from '@/theme';

import { ProductPane } from './ProductPane';

type Ctx = { open: (id: string, siblings?: string[]) => void; close: () => void };
const SheetContext = createContext<Ctx>({ open: () => {}, close: () => {} });

/** `useProductSheet().open(id, siblingIds)` — opens a product over the current context. */
export const useProductSheet = () => useContext(SheetContext);

const GAP = 8;
const SIDE = 14;

/**
 * Global product sheet. A product never navigates the shopper away: it rises over what
 * they were looking at, and neighbouring products from the same list wait at both edges —
 * swipe sideways to compare, drag the grabber down (or tap outside) to return.
 */
export function ProductSheetProvider({ children }: { children: ReactNode }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [session, setSession] = useState<{ ids: string[]; start: number } | null>(null);
  const [index, setIndex] = useState(0);
  const y = useSharedValue(height);
  const scrim = useSharedValue(0);
  const list = useRef<FlatList<Product>>(null);
  const paneW = width - SIDE * 2;
  const top = insets.top + 46;

  const open = useCallback((id: string, siblings?: string[]) => {
    const ids = [...new Set(siblings?.includes(id) ? siblings : [id, ...(siblings ?? [])])].filter((x) => productById(x));
    const start = Math.max(0, ids.indexOf(id));
    setIndex(start);
    setSession({ ids, start });
    haptic.light();
  }, []);

  const finishClose = useCallback(() => setSession(null), []);
  const close = useCallback(() => {
    scrim.value = withTiming(0, { duration: motion.base });
    y.value = withTiming(height, { duration: motion.base, easing: motion.easeInOut }, (done) => {
      if (done) runOnJS(finishClose)();
    });
  }, [finishClose, height, scrim, y]);

  useEffect(() => {
    if (!session) return;
    y.value = height;
    y.value = withSpring(0, motion.sheet);
    scrim.value = withTiming(1, { duration: motion.base });
  }, [session, height, scrim, y]);

  const closeRef = useRef(close);
  closeRef.current = close;
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 8 && Math.abs(g.dy) > Math.abs(g.dx) * 1.4,
      onPanResponderMove: (_, g) => {
        y.value = Math.max(0, g.dy);
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 120 || g.vy > 1.1) closeRef.current();
        else y.value = withSpring(0, motion.sheet);
      },
    }),
  ).current;

  const products = useMemo(() => (session ? session.ids.map(productById).filter((p): p is Product => !!p) : []), [session]);
  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const scrimStyle = useAnimatedStyle(() => ({ opacity: scrim.value }));
  const value = useMemo(() => ({ open, close }), [open, close]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / (paneW + GAP));
    if (i !== index && i >= 0 && i < products.length) {
      setIndex(i);
      haptic.select();
    }
  };

  return (
    <SheetContext.Provider value={value}>
      {children}
      {session ? (
        <Modal transparent visible animationType="none" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color.scrim }, scrimStyle]}>
            <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="關閉商品" />
          </Animated.View>
          <Animated.View style={[styles.host, { top }, sheetStyle]} accessibilityViewIsModal>
            <FlatList
              ref={list}
              data={products}
              keyExtractor={(p) => p.id}
              horizontal
              showsHorizontalScrollIndicator={false}
              initialScrollIndex={session.start}
              getItemLayout={(_, i) => ({ length: paneW + GAP, offset: (paneW + GAP) * i, index: i })}
              snapToInterval={paneW + GAP}
              decelerationRate="fast"
              disableIntervalMomentum
              pagingEnabled={Platform.OS === 'web'}
              contentContainerStyle={{ paddingHorizontal: SIDE }}
              style={Platform.OS === 'web' ? ({ scrollPaddingLeft: SIDE } as object) : undefined}
              ItemSeparatorComponent={() => <View style={{ width: GAP }} />}
              onScroll={onScroll}
              scrollEventThrottle={32}
              renderItem={({ item, index: i }) => (
                <ProductPane
                  product={item}
                  width={paneW}
                  height={height - top}
                  onClose={close}
                  onOpenProduct={open}
                  position={{ index: i, total: products.length }}
                  active={i === index}
                />
              )}
            />
            {/* drag zone over the top of the sheet */}
            <View {...pan.panHandlers} style={[styles.dragZone, { left: SIDE + 90, right: SIDE + 100 }]}>
              <View style={styles.grabber} />
            </View>
          </Animated.View>
        </Modal>
      ) : null}
    </SheetContext.Provider>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  dragZone: { position: 'absolute', top: 0, height: 44, alignItems: 'center' },
  grabber: { width: 38, height: 4, borderRadius: 2, backgroundColor: color.lineStrong, marginTop: 8 },
});
