import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TopBar } from '@/components/chrome';
import { Icon, type IconName } from '@/components/Icon';
import { Press } from '@/components/primitives';
import { T } from '@/components/T';
import { color, font, layout, motion, space } from '@/theme';

/**
 * Building blocks for the screens behind the 寵i pass (點數、折價券、收藏、門市、美肌檔案).
 * Everything is ruled and typographic: hairlines instead of cards, a 2px teal mark for
 * "this one", 墨綠 pills for the single primary action.
 */

// ——— Screen scaffold ————————————————————————————————————————————————————
/**
 * A pushed member screen: the bar starts transparent over the headline of the page and
 * settles into a titled bar once that headline has scrolled away.
 */
export function MemberScreen({
  title,
  threshold = 120,
  bleed = false,
  bottomPad = space.xxxl,
  footer,
  children,
}: {
  title: string;
  /** Scroll distance after which the bar shows its title. */
  threshold?: number;
  /** Content starts at the very top (a dark statement block runs under the bar). */
  bleed?: boolean;
  bottomPad?: number;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  return (
    <View style={styles.root}>
      <TopBar title={title} scrollY={scrollY} threshold={threshold} overlay />
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: bleed ? 0 : insets.top + layout.appBarHeight, paddingBottom: bottomPad + insets.bottom }}>
        {children}
      </Animated.ScrollView>
      {footer}
    </View>
  );
}

/** Height the transparent bar occupies — the top padding for a bleeding statement block. */
export function useBarInset() {
  const insets = useSafeAreaInsets();
  return insets.top + layout.appBarHeight;
}

/** Page opening: tracked eyebrow, a two-line 明體 statement, one sentence of help. */
export function Intro({ eyebrow, title, body, style, children }: { eyebrow: string; title: string; body?: string; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  return (
    <View style={[styles.intro, style]}>
      <T variant="eyebrow">{eyebrow}</T>
      <T variant="display" accessibilityRole="header" style={styles.introTitle}>
        {title}
      </T>
      {body ? (
        <T variant="body" style={{ marginTop: 10 }}>
          {body}
        </T>
      ) : null}
      {children}
    </View>
  );
}

/** Section opening: 明體 title with a quiet note on the same baseline. */
export function SectionHead({ title, note, style }: { title: string; note?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.head, style]}>
      <T variant="h2" accessibilityRole="header">
        {title}
      </T>
      {note ? (
        <T variant="caption" numberOfLines={1} style={{ flexShrink: 1, textAlign: 'right' }}>
          {note}
        </T>
      ) : null}
    </View>
  );
}

// ——— Text tabs ————————————————————————————————————————————————————————
/** Filters as words on a hairline; the chosen one carries the 2px teal mark. */
export function TextTabs<K extends string>({
  tabs,
  value,
  onChange,
  style,
}: {
  tabs: { id: K; label: string; count?: number }[];
  value: K;
  onChange: (id: K) => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.tabsWrap, style]}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs} accessibilityRole="tablist">
        {tabs.map((t) => {
          const on = t.id === value;
          return (
            <Press
              key={t.id}
              onPress={() => onChange(t.id)}
              haptics
              scaleTo={0.96}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={t.count !== undefined ? `${t.label} ${t.count}` : t.label}
              style={styles.tab}>
              <View style={styles.tabLabel}>
                <T variant="label" color={on ? color.ink : color.ink2} style={on ? undefined : { fontFamily: font.sans }}>
                  {t.label}
                </T>
                {t.count !== undefined ? (
                  <T variant="caption" color={on ? color.tealDeep : color.muted} style={{ fontFamily: font.num }}>
                    {t.count}
                  </T>
                ) : null}
              </View>
              {on ? <Animated.View entering={FadeIn.duration(motion.fast)} style={styles.tabMark} /> : null}
            </Press>
          );
        })}
      </ScrollView>
    </View>
  );
}

// ——— Actions ——————————————————————————————————————————————————————————
/**
 * The pill. `ink` is the one primary action on rice paper, `light` the same on 墨綠,
 * `line` a quiet secondary choice.
 */
export function PillButton({
  label,
  onPress,
  tone = 'ink',
  size = 'lg',
  icon,
  disabled,
  style,
  accessibilityLabel,
}: {
  label: string;
  onPress?: () => void;
  tone?: 'ink' | 'light' | 'line';
  size?: 'lg' | 'md' | 'sm';
  icon?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const fg = tone === 'ink' ? color.onDark : tone === 'light' ? color.tealInk : color.tealDeep;
  const h = size === 'lg' ? 54 : size === 'md' ? 48 : 36;
  return (
    <Press
      onPress={disabled ? undefined : onPress}
      haptics
      dimmed={disabled}
      scaleTo={0.97}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      style={[
        styles.pill,
        { height: h, borderRadius: h / 2, paddingHorizontal: size === 'sm' ? 16 : 26 },
        tone === 'ink' && { backgroundColor: color.tealInk },
        tone === 'light' && { backgroundColor: color.onDark },
        tone === 'line' && { borderWidth: 1, borderColor: color.tealDeep },
        style,
      ]}>
      <T variant={size === 'sm' ? 'labelS' : 'button'} color={fg}>
        {label}
      </T>
      {icon ? <Icon name={icon} size={size === 'sm' ? 13 : 17} color={fg} /> : null}
    </Press>
  );
}

/** Quiet text action for secondary moves ("上一步", "重新測驗"). */
export function TextLink({ label, onPress, icon, tone = color.tealDeep, style, accessibilityLabel }: { label: string; onPress: () => void; icon?: IconName; tone?: string; style?: StyleProp<ViewStyle>; accessibilityLabel?: string }) {
  return (
    <Press onPress={onPress} haptics scaleTo={0.96} accessibilityLabel={accessibilityLabel ?? label} style={[styles.link, style]}>
      <T variant="labelS" color={tone}>
        {label}
      </T>
      {icon ? <Icon name={icon} size={13} color={tone} /> : null}
    </Press>
  );
}

/** Fixed bar for the one decision of a screen — porcelain, a hairline, nothing floating. */
export function BottomBar({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const insets = useSafeAreaInsets();
  return <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 14) }, style]}>{children}</View>;
}

// ——— Small signals ————————————————————————————————————————————————————
/** A dot and two words: teal when it is true right now, grey when it is not. */
export function StatusDot({ on, label, detail }: { on: boolean; label: string; detail?: string }) {
  return (
    <View style={styles.status} accessibilityLabel={detail ? `${label}，${detail}` : label}>
      <View style={[styles.dot, { backgroundColor: on ? color.teal : color.lineStrong }]} />
      <T variant="labelS" color={on ? color.ink : color.ink2}>
        {label}
      </T>
      {detail ? <T variant="caption">{detail}</T> : null}
    </View>
  );
}

/** Row link with chevron (help sheets). */
export function RowLink({ icon, label, detail, onPress, tone = color.ink, last }: { icon: IconName; label: string; detail?: string; onPress: () => void; tone?: string; last?: boolean }) {
  return (
    <Press onPress={onPress} scaleTo={0.985} accessibilityLabel={detail ? `${label}，${detail}` : label} style={[styles.row, !last && styles.rowLine]}>
      <Icon name={icon} size={20} color={tone === color.ink ? color.tealInk : tone} strokeWidth={1.5} />
      <T variant="title" color={tone} style={{ flex: 1 }}>
        {label}
      </T>
      {detail ? (
        <T variant="caption" numberOfLines={1} style={{ maxWidth: 160 }}>
          {detail}
        </T>
      ) : null}
      <Icon name="chevronRight" size={15} color={color.muted} />
    </Press>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.canvas },
  intro: { paddingHorizontal: space.gutter, paddingTop: space.sm },
  introTitle: { marginTop: 10, fontSize: 32, lineHeight: 44 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md, paddingHorizontal: space.gutter, marginTop: space.xxxl, marginBottom: space.md },
  tabsWrap: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  tabs: { paddingHorizontal: space.gutter, gap: space.xxl },
  tab: { height: 46, justifyContent: 'center' },
  tabLabel: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  tabMark: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, backgroundColor: color.teal },
  pill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  link: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 18, paddingHorizontal: space.gutter, paddingTop: 12, backgroundColor: color.porcelain, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.line },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56 },
  rowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.lineStrong },
});
