import { router, type Href } from 'expo-router';
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
  SlideInUp,
  SlideOutUp,
  interpolate,
  useAnimatedStyle,
  useDerivedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { PhotoKey } from '@/data/photos';
import type { ProductImageKey } from '@/data/productImages';
import { haptic } from '@/lib/haptics';
import { color, layout, leaf, motion, shadow, space } from '@/theme';

import { Icon } from './Icon';
import { IconButton, Press, ProductImage } from './primitives';
import { T } from './T';

// ——— App bar for pushed screens ————————————————————————————————————————
/**
 * Compact native app bar. With `scrollY` it starts transparent over imagery
 * (buttons on white discs) and settles into a white bar with a centred title.
 */
export function TopBar({
  title,
  scrollY,
  threshold = 220,
  right,
  onBack,
  overlay = false,
  closeIcon = false,
}: {
  title?: string;
  scrollY?: SharedValue<number>;
  threshold?: number;
  right?: ReactNode;
  onBack?: () => void;
  overlay?: boolean;
  closeIcon?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const progress = useDerivedValue(() => (scrollY ? interpolate(scrollY.value, [threshold - 60, threshold], [0, 1], 'clamp') : 1));
  const bg = useAnimatedStyle(() => ({ opacity: overlay ? progress.value : 1 }));
  const titleStyle = useAnimatedStyle(() => ({ opacity: overlay ? progress.value : 1 }));

  return (
    <View style={[styles.topBar, { paddingTop: insets.top, height: insets.top + layout.appBarHeight }]} pointerEvents="box-none">
      <Animated.View style={[StyleSheet.absoluteFill, styles.topBarBg, bg]} pointerEvents="none" />
      <View style={styles.topBarRow} pointerEvents="box-none">
        <IconButton
          name={closeIcon ? 'close' : 'chevronLeft'}
          label={closeIcon ? '關閉' : '返回'}
          tone={overlay ? 'veil' : 'plain'}
          onPress={() => {
            if (onBack) onBack();
            else if (router.canGoBack()) router.back();
            else router.replace('/');
          }}
        />
        <Animated.View style={[styles.topBarTitle, titleStyle]} pointerEvents="none">
          {title ? (
            <T variant="h3" numberOfLines={1}>
              {title}
            </T>
          ) : null}
        </Animated.View>
        <View style={styles.topBarRight}>{right}</View>
      </View>
    </View>
  );
}

// ——— Accordion ——————————————————————————————————————————————————————
export function Accordion({ title, children, initiallyOpen = false, meta, icon }: { title: string; children: ReactNode; initiallyOpen?: boolean; meta?: string; icon?: Parameters<typeof Icon>[0]['name'] }) {
  const [open, setOpen] = useState(initiallyOpen);
  const rotate = useDerivedValue(() => withTiming(open ? 1 : 0, { duration: motion.base, easing: motion.ease }));
  const chevron = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotate.value * 180}deg` }] }));
  return (
    <Animated.View layout={LinearTransition.duration(motion.base)} style={styles.accordion}>
      <Press
        onPress={() => {
          haptic.select();
          setOpen((o) => !o);
        }}
        scaleTo={0.99}
        accessibilityState={{ expanded: open }}
        accessibilityLabel={title}
        style={styles.accordionHead}>
        {icon ? <Icon name={icon} size={18} color={color.teal} /> : null}
        <T variant="title" style={{ flex: 1, fontSize: 15 }}>
          {title}
        </T>
        {meta ? (
          <T variant="caption" style={{ marginRight: 8 }}>
            {meta}
          </T>
        ) : null}
        <Animated.View style={chevron}>
          <Icon name="chevronDown" size={18} color={color.ink2} />
        </Animated.View>
      </Press>
      {open ? (
        <Animated.View entering={FadeIn.duration(motion.base)} exiting={FadeOut.duration(motion.fast)} style={styles.accordionBody}>
          {children}
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

// ——— Toast ——————————————————————————————————————————————————————————
type ToastMsg = { id: number; title: string; body?: string; image?: ProductImageKey | PhotoKey; action?: { label: string; href: string } };
type ToastCtx = { show: (t: Omit<ToastMsg, 'id'>) => void };
const ToastContext = createContext<ToastCtx>({ show: () => {} });

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastMsg | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();

  const show = useCallback((t: Omit<ToastMsg, 'id'>) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ ...t, id: Date.now() });
    timer.current = setTimeout(() => setToast(null), 2800);
  }, []);

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      {toast ? (
        <Animated.View
          key={toast.id}
          entering={SlideInUp.duration(motion.slow)}
          exiting={SlideOutUp.duration(motion.base)}
          style={[styles.toast, leaf(18, 6), { top: insets.top + 8 }]}
          accessibilityLiveRegion="polite">
          {toast.image ? (
            <View style={[styles.toastImage, leaf(10, 3)]}>
              <ProductImage image={toast.image} style={{ width: 38, height: 38 }} />
            </View>
          ) : (
            <View style={styles.toastCheck}>
              <Icon name="check" size={16} color={color.white} strokeWidth={2.4} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <T variant="label" color={color.white}>
              {toast.title}
            </T>
            {toast.body ? (
              <T variant="caption" color="rgba(255,255,255,0.75)" numberOfLines={1}>
                {toast.body}
              </T>
            ) : null}
          </View>
          {toast.action ? (
            <Press
              onPress={() => {
                setToast(null);
                router.push(toast.action!.href as Href);
              }}
              style={styles.toastAction}>
              <T variant="labelS" color={color.tealInk}>
                {toast.action.label}
              </T>
            </Press>
          ) : null}
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

// ——— Sticky action bar ————————————————————————————————————————————————
export function StickyBar({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const insets = useSafeAreaInsets();
  return <View style={[styles.sticky, { paddingBottom: Math.max(insets.bottom, space.sm) + 4 }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  topBar: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 },
  topBarBg: { backgroundColor: color.white, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  topBarRow: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 },
  topBarTitle: { position: 'absolute', left: 60, right: 60, alignItems: 'center' },
  topBarRight: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 2 },
  accordion: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.lineStrong, overflow: 'hidden' },
  accordionHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 15, minHeight: layout.minTouch },
  accordionBody: { paddingBottom: space.lg },
  toast: {
    position: 'absolute',
    left: space.md,
    right: space.md,
    zIndex: 100,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: color.tealInk,
    paddingVertical: 10,
    paddingHorizontal: 12,
    ...shadow.float,
  },
  toastImage: { width: 44, height: 44, backgroundColor: color.white, alignItems: 'center', justifyContent: 'center' },
  toastCheck: { width: 30, height: 30, borderRadius: 15, backgroundColor: color.teal, alignItems: 'center', justifyContent: 'center' },
  toastAction: { backgroundColor: color.lemon, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  sticky: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: color.white,
    paddingHorizontal: space.gutter,
    paddingTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.line,
    ...shadow.float,
  },
});
