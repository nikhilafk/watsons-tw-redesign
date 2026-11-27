import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { Photo, Press, Reveal } from '@/components/primitives';
import { T } from '@/components/T';
import { brandLogos } from '@/data/brandLogos';
import { brands } from '@/data/brands';
import { categories } from '@/data/catalog';
import { needProducts, needs } from '@/data/needs';
import { products } from '@/data/products';
import { color, font, layout, space } from '@/theme';

/**
 * 課題 — browse by what you want to fix, not by department.
 * Departments and brands are still here, demoted to a quiet index at the end.
 */
export default function Needs() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const bandH = Math.round(width * 0.31);
  const photoW = Math.round(width * 0.46);

  return (
    <ScrollView style={styles.root} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: insets.top + 18, paddingBottom: layout.dockClearance + 70 + insets.bottom }}>
      <View style={{ paddingHorizontal: space.gutter }}>
        <T variant="eyebrow">課題</T>
        <T variant="display" style={styles.title}>
          從困擾開始，{'\n'}不必先懂分類。
        </T>
        <T variant="body" style={{ marginTop: 10 }}>
          選一個最接近的狀況，我們把步驟和商品排好。
        </T>
      </View>

      <View style={{ marginTop: space.xxl }}>
        {needs.map((n, i) => {
          const right = i % 2 === 0;
          const count = needProducts(n).length;
          return (
            <Reveal key={n.id} index={Math.min(i, 5)}>
              <Press
                onPress={() => router.push(`/need/${n.id}` as Href)}
                scaleTo={0.985}
                style={[styles.band, { height: bandH, flexDirection: right ? 'row' : 'row-reverse' }]}
                accessibilityLabel={`${n.title}，${n.tagline}，${n.steps.length} 個步驟`}>
                <View style={styles.bandCopy}>
                  <T style={styles.bandNum}>{String(i + 1).padStart(2, '0')}</T>
                  <T variant="h1" style={{ marginTop: 2 }}>
                    {n.title}
                  </T>
                  <T variant="caption" style={{ marginTop: 3 }}>
                    {n.tagline}・{n.steps.length} 步驟・{count} 件
                  </T>
                </View>
                <View
                  style={[
                    { width: photoW, height: bandH, overflow: 'hidden', backgroundColor: color.stage },
                    right ? { borderTopLeftRadius: bandH / 2, borderBottomLeftRadius: 10 } : { borderTopRightRadius: 10, borderBottomRightRadius: bandH / 2 },
                  ]}>
                  <Photo photo={n.photo} style={StyleSheet.absoluteFill} />
                </View>
              </Press>
            </Reveal>
          );
        })}
      </View>

      {/* Quiet index for shoppers who do think in departments or brands */}
      <View style={styles.index}>
        <T variant="eyebrow">也可以這樣找</T>
        <View style={styles.deptGrid}>
          {categories.map((c) => (
            <Press key={c.id} onPress={() => router.push(`/category/${c.id}` as Href)} scaleTo={0.97} style={styles.dept} accessibilityLabel={c.name}>
              <T variant="h3">{c.name}</T>
              <T variant="caption">{products.filter((p) => p.category === c.id).length} 件</T>
            </Press>
          ))}
        </View>
        <View style={styles.brandHead}>
          <T variant="eyebrow">品牌</T>
          <Press onPress={() => router.push('/brands' as Href)} style={styles.brandAll} accessibilityLabel="全部品牌">
            <T variant="labelS" color={color.tealDeep}>
              全部 {brands.length} 個
            </T>
            <Icon name="arrowRight" size={13} color={color.tealDeep} />
          </Press>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 22, alignItems: 'center', paddingRight: space.gutter }}>
          {brands
            .filter((b) => brandLogos[b.id])
            .slice(0, 9)
            .map((b) => (
              <Press key={b.id} onPress={() => router.push(`/brand/${b.id}` as Href)} scaleTo={0.94} accessibilityLabel={b.name} style={{ height: 44, justifyContent: 'center' }}>
                <Image source={brandLogos[b.id]} style={{ width: 78, height: 22 }} contentFit="contain" />
              </Press>
            ))}
        </ScrollView>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.canvas },
  title: { marginTop: 10, fontSize: 34, lineHeight: 46 },
  band: { alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  bandCopy: { flex: 1, paddingHorizontal: space.gutter, justifyContent: 'center' },
  bandNum: { fontFamily: font.numLight, fontSize: 20, lineHeight: 24, color: color.tealDeep },
  index: { marginTop: space.xxxl, paddingLeft: space.gutter, paddingTop: space.xxl, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  deptGrid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8, paddingRight: space.gutter },
  dept: { width: '50%', paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: color.line },
  brandHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.xxl, marginBottom: 6, paddingRight: space.gutter },
  brandAll: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32 },
});
