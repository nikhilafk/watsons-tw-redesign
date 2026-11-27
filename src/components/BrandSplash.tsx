import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { color } from '@/theme';

import { WatsonsLogo } from './brand/WatsonsLogo';
import { T } from './T';

/**
 * Launch moment: the authentic Watsons logotype settles on 墨綠, the logo's red rule
 * draws beneath it, a serif line fades in, then the curtain lifts (~1.6s; instant
 * with reduced motion).
 */
export function BrandSplash({ onDone }: { onDone: () => void }) {
  const reduce = useReducedMotion();
  const logo = useSharedValue(0);
  const line = useSharedValue(0);
  const copy = useSharedValue(0);
  const curtain = useSharedValue(1);

  useEffect(() => {
    if (reduce) {
      curtain.value = withTiming(0, { duration: 180 }, (f) => f && runOnJS(onDone)());
      return;
    }
    const ease = Easing.bezier(0.22, 1, 0.36, 1);
    logo.value = withTiming(1, { duration: 700, easing: ease });
    line.value = withDelay(300, withTiming(1, { duration: 700, easing: ease }));
    copy.value = withDelay(550, withTiming(1, { duration: 600, easing: ease }));
    curtain.value = withDelay(1500, withTiming(0, { duration: 420 }, (f) => f && runOnJS(onDone)()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const curtainStyle = useAnimatedStyle(() => ({ opacity: curtain.value }));
  const logoStyle = useAnimatedStyle(() => ({ opacity: logo.value, transform: [{ translateY: (1 - logo.value) * 8 }] }));
  const lineStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: line.value }] }));
  const copyStyle = useAnimatedStyle(() => ({ opacity: copy.value }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, curtainStyle]}>
      <Animated.View style={logoStyle}>
        <WatsonsLogo height={40} />
      </Animated.View>
      <Animated.View style={[styles.line, lineStyle]} />
      <Animated.View style={copyStyle}>
        <T variant="h3" color={color.onDark} align="center">
          每一天，都值得被好好寵愛
        </T>
      </Animated.View>
      <View style={styles.foot}>
        <T variant="caption" color={color.onDark2} align="center">
          非官方學術設計提案 · Academic redesign prototype
        </T>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: color.tealInk, alignItems: 'center', justifyContent: 'center' },
  line: { width: 48, height: 2, backgroundColor: color.logoRed, marginTop: 24, marginBottom: 18 },
  foot: { position: 'absolute', bottom: 40, left: 0, right: 0 },
});
