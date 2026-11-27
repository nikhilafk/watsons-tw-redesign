import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, Modal, PanResponder, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { color, motion, radius, space } from '@/theme';

import { IconButton } from './primitives';
import { T } from './T';

/**
 * Contextual bottom sheet: slides up over a warm scrim, drag the grabber
 * (or the sheet header) down to dismiss, tap the scrim to close.
 */
export function Sheet({
  visible,
  onClose,
  title,
  eyebrow,
  children,
  footer,
  maxHeightRatio = 0.86,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  eyebrow?: string;
  children: ReactNode;
  footer?: ReactNode;
  maxHeightRatio?: number;
}) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(visible);
  const [keyboard, setKeyboard] = useState(0);

  // Lift the sheet above the software keyboard (coupon codes, reviews, sign-in).
  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvt, (e) => setKeyboard(e.endCoordinates.height));
    const hide = Keyboard.addListener(hideEvt, () => setKeyboard(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  const y = useSharedValue(height);
  const scrim = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      y.value = height;
      requestAnimationFrame(() => {
        y.value = withTiming(0, { duration: motion.slow, easing: motion.ease });
        scrim.value = withTiming(1, { duration: motion.base });
      });
    } else if (mounted) {
      scrim.value = withTiming(0, { duration: motion.base });
      y.value = withTiming(height, { duration: motion.base, easing: motion.easeInOut }, (done) => {
        if (done) runOnJS(setMounted)(false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const close = useRef(onClose);
  close.current = onClose;

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => {
        y.value = Math.max(0, g.dy);
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 110 || g.vy > 1.1) close.current();
        else y.value = withTiming(0, { duration: motion.base, easing: motion.ease });
      },
    }),
  ).current;

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const scrimStyle = useAnimatedStyle(() => ({ opacity: scrim.value }));

  if (!mounted) return null;

  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={StyleSheet.absoluteFill}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color.scrim }, scrimStyle]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="關閉" />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          style={[styles.sheet, { maxHeight: (height - keyboard) * maxHeightRatio, paddingBottom: keyboard > 0 ? space.md : Math.max(insets.bottom, space.md), bottom: keyboard }, sheetStyle]}>
          <View {...pan.panHandlers}>
            <View style={styles.grabber} />
            {title ? (
              <View style={styles.header}>
                <View style={{ flex: 1 }}>
                  {eyebrow ? <T variant="labelS" color={color.tealDeep}>{eyebrow}</T> : null}
                  <T variant="h2" style={{ marginTop: eyebrow ? 2 : 0 }}>
                    {title}
                  </T>
                </View>
                <IconButton name="close" label="關閉" onPress={onClose} size={20} />
              </View>
            ) : null}
          </View>
          <View style={{ flexShrink: 1 }}>{children}</View>
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: color.white,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    overflow: 'hidden',
  },
  grabber: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: color.lineStrong, marginTop: 10, marginBottom: 6 },
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: space.gutter, paddingRight: space.xs, paddingVertical: space.xs },
  footer: { paddingHorizontal: space.gutter, paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line },
});
