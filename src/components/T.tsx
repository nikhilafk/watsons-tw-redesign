import { Text, type TextProps } from 'react-native';

import { type, type TypeVariant } from '@/theme';

/** Lining figures by default — Cormorant otherwise renders old-style numerals (1 reads as I). */
const LINING = { fontVariant: ['lining-nums' as const] };

type Props = TextProps & {
  variant?: TypeVariant;
  color?: string;
  align?: 'left' | 'center' | 'right';
};

/** The only text primitive in the app — every string is set from the type scale. */
export function T({ variant = 'body', color, align, style, ...rest }: Props) {
  return (
    <Text
      allowFontScaling
      maxFontSizeMultiplier={1.35}
      {...rest}
      style={[LINING, type[variant], color ? { color } : null, align ? { textAlign: align } : null, style]}
    />
  );
}
