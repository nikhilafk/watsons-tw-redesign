import { router, useLocalSearchParams, type Href } from 'expo-router';
import { View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TopBar } from '@/components/chrome';
import { EmptyState } from '@/components/primitives';
import { ProductPane } from '@/components/product/ProductPane';
import { useProductSheet } from '@/components/product/ProductSheet';
import { illustrations } from '@/data/illustrations';
import { productById } from '@/data/products';
import { color } from '@/theme';

/**
 * Direct link to a product (shared links, order history). Inside the app, products open
 * as a sheet over the current screen instead — see components/product/ProductSheet.
 */
export default function ProductPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sheet = useProductSheet();
  const product = productById(id ?? '');
  const back = () => (router.canGoBack() ? router.back() : router.replace('/' as Href));

  if (!product) {
    return (
      <View style={{ flex: 1, backgroundColor: color.canvas }}>
        <TopBar title="商品" />
        <EmptyState illustration={illustrations.noResults} title="找不到這項商品" body="它可能已經下架。回到課題看看其他選擇。" action="看看課題" onAction={() => router.replace('/needs' as Href)} style={{ marginTop: 120 }} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: color.tealInk, paddingTop: insets.top + 8 }}>
      <ProductPane product={product} width={width} height={height - insets.top - 8} onClose={back} onOpenProduct={sheet.open} />
    </View>
  );
}
