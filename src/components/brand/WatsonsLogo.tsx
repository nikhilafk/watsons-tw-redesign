import { memo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { WATSONS_LOGO_RATIO, watsonsLogoXml } from './watsonsLogoXml';

/**
 * The authentic Watsons logotype, rendered from the official SVG at any size.
 * Never recoloured, re-typeset or distorted — only scaled proportionally.
 */
export const WatsonsLogo = memo(function WatsonsLogo({ height = 28, style }: { height?: number; style?: StyleProp<ViewStyle> }) {
  const width = Math.round(height * WATSONS_LOGO_RATIO);
  return (
    <View style={[{ width, height }, style]} accessible accessibilityRole="image" accessibilityLabel="屈臣氏 Watsons">
      <SvgXml xml={watsonsLogoXml} width={width} height={height} />
    </View>
  );
});
