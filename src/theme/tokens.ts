import { Easing } from 'react-native-reanimated';

/**
 * 屈臣氏 Watsons Taiwan — 「屈臣氏之窗」design system.
 *
 * Two grounds carry the whole app: 墨綠 (a deep ink-green drawn from the logo's teal)
 * for immersive moments, and 米白 rice-paper for shopping surfaces. The authentic logo
 * keeps its own teal and red; teal appears elsewhere only as small, deliberate signals.
 * Accent colours are sampled from the photography (skin, clay, gold, sage).
 *
 * Token names are stable so every screen inherits the system.
 */
export const color = {
  // Brand
  teal: '#00A0A0', // logo teal — active marks, links on dark, key signals
  tealDeep: '#007A7C', // text links / secondary actions on light
  tealInk: '#0F2B28', // 墨綠 — immersive surfaces, primary buttons
  botanical: '#1C4742', // layered green on dark
  logoRed: '#E42313', // the logo's underline red — used as a thin underline motif only
  red: '#C8341F', // sale price text
  redDeep: '#A12614',

  // Photography-derived accents
  gold: '#C9A66B',
  mint: '#E2EAE5', // sage mist
  mintSoft: '#EEF2EE',
  lemon: '#C9A66B', // soft gold (kept name for older screens)
  lemonSoft: '#F3EBDD',
  coral: '#B5654A', // clay
  coralSoft: '#F2E4DB',
  lilac: '#8C7E96',
  lilacSoft: '#ECE8EE',
  sky: '#7F9AA6',
  skySoft: '#E6EDEF',
  peach: '#E3C9B6', // skin
  peachSoft: '#F5ECE4',

  // Grounds & type
  canvas: '#F4F1EA', // 米白
  surface: '#FFFFFF',
  porcelain: '#FBFAF6',
  stage: '#ECE8E0', // product stage
  ink: '#17201E',
  ink2: '#56605C',
  muted: '#98A09B',
  line: '#E4DFD5',
  lineStrong: '#CFC8BB',
  onDark: '#F4F1EA',
  onDark2: 'rgba(244,241,234,0.66)',
  lineDark: 'rgba(244,241,234,0.16)',
  scrim: 'rgba(10,22,20,0.5)',
  white: '#FFFFFF',
  success: '#2F7A5B',
} as const;

export const font = {
  /** 源雲明體 GenWanMin (ButTaiwan, OFL) — a soft-terminal Taiwanese Ming for headlines (subset). */
  display: 'GenWanMin_SemiBold',
  displayMedium: 'GenWanMin_Medium',
  /** Outfit — numerals: light for large editorial figures, medium/semibold for prices. */
  latin: 'Outfit_300Light',
  latinItalic: 'CormorantGaramond_500Medium_Italic',
  num: 'Outfit_500Medium',
  numLight: 'Outfit_300Light',
  numSemi: 'Outfit_600SemiBold',
  numBold: 'Outfit_600SemiBold',
  /** Noto Sans TC — functional UI text (subset). */
  sans: 'NotoSansTC_400Regular',
  sansMedium: 'NotoSansTC_500Medium',
  sansBold: 'NotoSansTC_700Bold',
} as const;

/** 4-pt rhythm; 20 is the screen gutter. */
export const space = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  xxxl: 44,
  gutter: 20,
} as const;

export const radius = {
  xs: 4,
  sm: 8,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 999,
} as const;

/**
 * 「窗」The Watsons Window — the logo lozenge's corner rhythm (generous top-left and
 * bottom-right, tight top-right and bottom-left) as the signature mask for photography.
 */
export const windowShape = (size: number, ratio = 0.36) => {
  const big = Math.round(size * ratio);
  const small = Math.max(6, Math.round(size * 0.045));
  return { borderTopLeftRadius: big, borderBottomRightRadius: big, borderTopRightRadius: small, borderBottomLeftRadius: small };
};

/** Small-scale echo of the window for chips, thumbnails and stages. */
export const leaf = (r: number, tight?: number) => {
  const big = Math.round(Math.min(r, 30) * 0.7);
  const small = tight !== undefined ? Math.min(tight, 5) : 4;
  return { borderTopLeftRadius: big, borderBottomRightRadius: big, borderTopRightRadius: small, borderBottomLeftRadius: small };
};

export const motion = {
  fast: 160,
  base: 300,
  slow: 520,
  stagger: 60,
  ease: Easing.bezier(0.22, 1, 0.36, 1),
  easeInOut: Easing.bezier(0.65, 0, 0.35, 1),
  spring: { damping: 20, stiffness: 240, mass: 0.7 },
  sheet: { damping: 26, stiffness: 260, mass: 0.9 },
} as const;

export const layout = {
  /** Height reserved at the bottom of scroll views for the floating dock. */
  dockHeight: 64,
  dockClearance: 104,
  tabBarHeight: 64,
  appBarHeight: 52,
  hitSlop: { top: 8, bottom: 8, left: 8, right: 8 },
  minTouch: 44,
} as const;

export const shadow = {
  float: {
    shadowColor: '#0A1614',
    shadowOpacity: 0.16,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  soft: {
    shadowColor: '#0A1614',
    shadowOpacity: 0.07,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
} as const;
