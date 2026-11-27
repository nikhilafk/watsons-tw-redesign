import type { TextStyle } from 'react-native';

import { color, font } from './tokens';

const tnum: TextStyle = { fontVariant: ['tabular-nums', 'lining-nums'] };

/**
 * Type scale.
 * - display / hero / h1 / h2 / h3 — 源雲明體: expressive headlines
 * - figure / numL / latin — Outfit Light: large editorial numerals
 * - title / label / body / name / caption / tag / eyebrow — Noto Sans TC: functional text
 * - price variants — Outfit: prices (charcoal; red only for genuine discounts)
 */
export const type = {
  display: { fontFamily: font.display, fontSize: 40, lineHeight: 50, letterSpacing: 1, color: color.ink },
  hero: { fontFamily: font.display, fontSize: 30, lineHeight: 40, letterSpacing: 0.8, color: color.ink },
  h1: { fontFamily: font.display, fontSize: 24, lineHeight: 33, letterSpacing: 0.6, color: color.ink },
  h2: { fontFamily: font.display, fontSize: 20, lineHeight: 28, letterSpacing: 0.5, color: color.ink },
  h3: { fontFamily: font.displayMedium, fontSize: 17, lineHeight: 24, letterSpacing: 0.4, color: color.ink },

  figure: { fontFamily: font.numLight, fontSize: 56, lineHeight: 58, letterSpacing: -1, color: color.ink, ...tnum },
  numL: { fontFamily: font.numLight, fontSize: 40, lineHeight: 44, letterSpacing: -0.5, color: color.ink, ...tnum },
  latin: { fontFamily: font.numLight, fontSize: 20, lineHeight: 24, color: color.ink, ...tnum },
  latinItalic: { fontFamily: font.latinItalic, fontSize: 17, lineHeight: 21, color: color.ink2 },

  title: { fontFamily: font.sansMedium, fontSize: 16, lineHeight: 24, color: color.ink },
  label: { fontFamily: font.sansMedium, fontSize: 14, lineHeight: 20, color: color.ink },
  labelS: { fontFamily: font.sansMedium, fontSize: 12, lineHeight: 17, color: color.ink },
  body: { fontFamily: font.sans, fontSize: 14, lineHeight: 23, color: color.ink2 },
  bodyS: { fontFamily: font.sans, fontSize: 12.5, lineHeight: 19, color: color.ink2 },
  name: { fontFamily: font.sans, fontSize: 13, lineHeight: 19, color: color.ink },
  caption: { fontFamily: font.sans, fontSize: 11, lineHeight: 15, color: color.muted },
  tag: { fontFamily: font.sansMedium, fontSize: 10.5, lineHeight: 14, letterSpacing: 0.4, color: color.ink },
  eyebrow: { fontFamily: font.sansMedium, fontSize: 11, lineHeight: 15, letterSpacing: 2.4, color: color.ink2 },
  button: { fontFamily: font.sansMedium, fontSize: 15, lineHeight: 20, letterSpacing: 1.2, color: color.white },

  price: { fontFamily: font.numSemi, fontSize: 16, lineHeight: 20, color: color.ink, ...tnum },
  priceL: { fontFamily: font.num, fontSize: 28, lineHeight: 32, color: color.ink, ...tnum },
  priceS: { fontFamily: font.num, fontSize: 13, lineHeight: 16, color: color.ink, ...tnum },
  num: { fontFamily: font.numSemi, fontSize: 14, lineHeight: 18, color: color.ink, ...tnum },
} satisfies Record<string, TextStyle>;

export type TypeVariant = keyof typeof type;
