/**
 * Editorial building blocks shared by the campaign page, the article reader and the
 * order confirmation: status-bar handling for dark heroes, section headings and the
 * ruled "continue" row with a window-masked photograph.
 */
import { useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useRef, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { runOnJS, useAnimatedReaction, type SharedValue } from 'react-native-reanimated';

import { Icon } from '@/components/Icon';
import { Photo, Press } from '@/components/primitives';
import { T } from '@/components/T';
import type { PhotoKey } from '@/data/photos';
import { color, space, windowShape } from '@/theme';

/** Light status-bar glyphs while a dark hero is under them; dark again once the app bar settles. */
export function useHeroBar(scrollY: SharedValue<number>, threshold: number) {
  const past = useRef(false);
  const set = useCallback((v: boolean) => {
    past.current = v;
    setStatusBarStyle(v ? 'dark' : 'light');
  }, []);
  useAnimatedReaction(
    () => scrollY.value > threshold,
    (v, prev) => {
      if (v !== prev) runOnJS(set)(v);
    },
    [threshold, set],
  );
  useFocusEffect(
    useCallback(() => {
      set(past.current);
      return () => setStatusBarStyle('dark');
    }, [set]),
  );
}

/** Section heading on a hairline: 源雲明體 title, a quiet note on the right. */
export function Head({ title, note, right, style }: { title: string; note?: string; right?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.head, style]}>
      <T variant="h2" accessibilityRole="header">
        {title}
      </T>
      {right ?? (note ? <T variant="caption">{note}</T> : null)}
    </View>
  );
}

/** A ruled row that leads somewhere else: small window photograph, label, title, arrow. */
export function NextRow({
  photo,
  eyebrow,
  title,
  detail,
  onPress,
  label,
  first,
}: {
  photo: PhotoKey;
  eyebrow?: string;
  title: string;
  detail?: string;
  onPress: () => void;
  label?: string;
  first?: boolean;
}) {
  return (
    <Press onPress={onPress} scaleTo={0.985} style={[styles.next, !first && styles.rule]} accessibilityLabel={label ?? `${eyebrow ?? ''} ${title}`}>
      <View style={[styles.nextPhoto, windowShape(60, 0.4)]}>
        <Photo photo={photo} style={StyleSheet.absoluteFill} />
      </View>
      <View style={{ flex: 1 }}>
        {eyebrow ? <T variant="caption">{eyebrow}</T> : null}
        <T variant="h3" numberOfLines={2}>
          {title}
        </T>
        {detail ? (
          <T variant="caption" numberOfLines={1} style={{ marginTop: 1 }}>
            {detail}
          </T>
        ) : null}
      </View>
      <Icon name="arrowRight" size={15} color={color.ink} />
    </Press>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, paddingHorizontal: space.gutter, marginBottom: space.md },
  next: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 14 },
  nextPhoto: { width: 60, height: 74, overflow: 'hidden', backgroundColor: color.stage },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
});
