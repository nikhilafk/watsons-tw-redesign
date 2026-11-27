import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { productById } from '@/data/products';
import type { Campaign, Product } from '@/data/types';
import { color, font, radius, space } from '@/theme';

import { Icon } from '../Icon';
import { ContactShadow, Photo, Press, ProductImage } from '../primitives';
import { T } from '../T';

/** Relative luminance check (kept for callers that colour text on accents). */
export function isLight(hex: string) {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b) > 0.4;
}

/** Short seal text for each campaign mechanic. */
export function sealText(c: Campaign) {
  const map: Record<string, string> = {
    'moisture-week': '第2件\n5折',
    bogo: '買1\n送1',
    express: '1小時\n到貨',
    'chongi-day': '點數\n5倍',
    'new-in': '本月\n新品',
    'online-only': '線上\n獨家',
    gift: '滿額\n好禮',
  };
  return map[c.id] ?? '限時\n優惠';
}

/**
 * Photographic campaign artwork: editorial photograph, quiet scrim, serif headline,
 * real product cut-outs and a porcelain seal — composed in code, not a flat banner.
 */
export function CampaignArt({
  campaign,
  width,
  height,
  style,
  interactive = true,
  products: productCount = 2,
}: {
  campaign: Campaign;
  width: number;
  height: number;
  style?: StyleProp<ViewStyle>;
  interactive?: boolean;
  products?: number;
}) {
  const items = campaign.productIds
    .map(productById)
    .filter((p): p is Product => !!p)
    .slice(0, productCount);
  const compact = height < 230;
  const productH = Math.round(Math.min(height * (compact ? 0.5 : 0.36), 150));
  const seal = Math.round(Math.min(height * 0.22, 72));
  const productsW = items.length ? productH * 0.7 + (items.length - 1) * productH * 0.48 : 0;

  const body = (
    <View style={[styles.card, { width, height }, style]}>
      <Photo photo={campaign.cover} style={StyleSheet.absoluteFill} />
      <LinearGradient
        colors={['rgba(18,22,20,0)', 'rgba(18,22,20,0.12)', 'rgba(18,22,20,0.66)']}
        locations={[0, 0.4, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <View style={[styles.seal, { width: seal, height: seal, borderRadius: seal / 2 }]}>
        <T style={[styles.sealText, { fontSize: seal * 0.2, lineHeight: seal * 0.26 }]} align="center">
          {sealText(campaign)}
        </T>
      </View>

      {items.length ? (
        <View style={[styles.products, { bottom: compact ? 10 : 16 }]} pointerEvents="none">
          {items.map((p, i) => (
            <View key={p.id} style={{ marginLeft: i ? -productH * 0.22 : 0 }}>
              <ProductImage image={p.image} style={{ width: productH * 0.7, height: productH }} />
              <ContactShadow width={productH * 0.45} opacity={0.4} style={{ marginTop: -3 }} />
            </View>
          ))}
        </View>
      ) : null}

      <View style={[styles.copy, { right: productsW + 22, bottom: compact ? 14 : 20 }]}>
        <T variant="eyebrow" color="rgba(255,255,255,0.86)" numberOfLines={1}>
          {campaign.kicker}
        </T>
        <T variant={compact ? 'h2' : 'h1'} color={color.white} numberOfLines={1} style={{ marginTop: 6 }}>
          {campaign.title}
        </T>
        <T variant="title" color="#F1E3C2" numberOfLines={1} style={{ marginTop: 1 }}>
          {campaign.headline}
        </T>
        {!compact ? (
          <T variant="caption" color="rgba(255,255,255,0.75)" numberOfLines={1} style={{ marginTop: 6 }}>
            {campaign.period}
          </T>
        ) : null}
        {interactive && !compact ? (
          <View style={styles.cta}>
            <T variant="labelS" color={color.white} style={{ letterSpacing: 1 }}>
              立即選購
            </T>
            <Icon name="arrowRight" size={14} color={color.white} strokeWidth={1.8} />
          </View>
        ) : null}
      </View>
    </View>
  );

  if (!interactive) return body;
  return (
    <Press onPress={() => router.push(`/promotion/${campaign.id}` as Href)} scaleTo={0.985} accessibilityLabel={`${campaign.title}：${campaign.headline}，${campaign.period}`}>
      {body}
    </Press>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden', borderRadius: radius.md, backgroundColor: color.stage },
  seal: { position: 'absolute', top: 14, right: 14, backgroundColor: color.porcelain, alignItems: 'center', justifyContent: 'center' },
  sealText: { fontFamily: font.display, color: color.ink },
  products: { position: 'absolute', right: 14, flexDirection: 'row', alignItems: 'flex-end' },
  copy: { position: 'absolute', left: space.lg },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginTop: 12,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.7)',
  },
});
