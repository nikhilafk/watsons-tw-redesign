import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, router, type Href } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { WatsonsLogo } from '@/components/brand/WatsonsLogo';
import { useToast } from '@/components/chrome';
import { Icon } from '@/components/Icon';
import { ContactShadow, Photo, Press, ProductImage, Reveal } from '@/components/primitives';
import { useProductSheet } from '@/components/product/ProductSheet';
import { ProductCard } from '@/components/ProductCard';
import { T } from '@/components/T';
import { stories } from '@/data/catalog';
import { needs } from '@/data/needs';
import type { PhotoKey } from '@/data/photos';
import { productById, products } from '@/data/products';
import type { Product } from '@/data/types';
import { haptic } from '@/lib/haptics';
import { POINTS_PER_NT, formatNumber, pointsBalance, useStore } from '@/store/store';
import { color, font, layout, radius, space, windowShape } from '@/theme';

// ——— 本週主題 (art-directed campaign hero) ————————————————————————————————
type Slide = {
  campaignId: string;
  photo: PhotoKey;
  lines: [string, string];
  label: string;
  lockup: [string, string, string];
  productIds: [string, string];
  focus?: { top: string; left: string };
};

const SLIDES: Slide[] = [
  { campaignId: 'moisture-week', photo: 'campaignLeaf', lines: ['冬季', '保濕週'], label: '指定保養・11/20 – 12/10', lockup: ['第 2 件', '5', '折'], productIds: ['cerave-moisturizing-cream', 'cerave-daily-lotion'], focus: { top: '20%', left: '50%' } },
  { campaignId: 'bogo', photo: 'ritualRobeCream', lines: ['買一', '送一'], label: '洗沐・保養指定品・每週三上新', lockup: ['買 1 送', '1', ''], productIds: ['vaseline-lip-therapy', 'neutrogena-hydroboost-cleanser'], focus: { top: '10%', left: '40%' } },
  { campaignId: 'new-in', photo: 'mkCampaignCoral', lines: ['本月', '新品'], label: '彩妝・保養新上架', lockup: ['新品', String(products.filter((p) => p.promos.includes('new')).length), '款'], productIds: ['nivea-men-creme', 'maybelline-matte-ink'], focus: { top: '15%', left: '50%' } },
];

function Hero({ width }: { width: number }) {
  const insets = useSafeAreaInsets();
  const { state } = useStore();
  const [index, setIndex] = useState(0);
  const heroH = Math.round(Math.min(width * 1.28, 540)) + insets.top;
  const winW = Math.round(width * 0.655);
  const balance = pointsBalance(state.points);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    if (i !== index && i >= 0 && i < SLIDES.length) setIndex(i);
  };

  return (
    <View style={[styles.hero, { height: heroH }]}>
      <FlatList
        data={SLIDES}
        keyExtractor={(s) => s.campaignId}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={32}
        renderItem={({ item }) => {
          const [a, b] = item.productIds.map(productById) as [Product, Product];
          return (
            <Press
              onPress={() => router.push(`/promotion/${item.campaignId}` as Href)}
              scaleTo={0.99}
              style={{ width, height: heroH }}
              accessibilityLabel={`${item.lines.join('')}：${item.lockup.join('')}，${item.label}`}>
              <View style={[styles.window, { top: insets.top + 66, width: winW, height: Math.round(winW * 1.22) }, windowShape(winW)]}>
                <Photo photo={item.photo} style={StyleSheet.absoluteFill} contentPosition={item.focus} />
              </View>
              <View style={{ position: 'absolute', left: space.gutter, top: insets.top + 80 }}>
                <T variant="eyebrow" color={color.onDark2}>
                  本週主題
                </T>
                <T variant="display" color={color.onDark} style={styles.heroTitle}>
                  {item.lines[0]}
                  {'\n'}
                  {item.lines[1]}
                </T>
              </View>
              <View style={[styles.heroProducts, { bottom: 126 }]} pointerEvents="none">
                <View>
                  <ProductImage image={a.image} style={{ width: 104, height: 110 }} />
                  <ContactShadow width={70} opacity={0.5} style={{ marginTop: -4 }} />
                </View>
                <View style={{ marginLeft: -20 }}>
                  <ProductImage image={b.image} style={{ width: 66, height: 138 }} />
                  <ContactShadow width={46} opacity={0.5} style={{ marginTop: -4 }} />
                </View>
              </View>
              <View style={styles.heroFoot}>
                <View style={{ flex: 1 }}>
                  <T variant="labelS" color={color.onDark2} numberOfLines={1}>
                    {item.label}
                  </T>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', marginTop: 2 }}>
                    <T variant="h2" color={color.onDark}>
                      {item.lockup[0]}
                    </T>
                    <T style={styles.heroFigure}>{item.lockup[1]}</T>
                    <T variant="h2" color={color.onDark}>
                      {item.lockup[2]}
                    </T>
                  </View>
                  <View style={styles.redRule} />
                </View>
                <View style={styles.heroCta}>
                  <T variant="labelS" color={color.tealInk}>
                    逛活動
                  </T>
                  <Icon name="arrowRight" size={14} color={color.tealInk} />
                </View>
              </View>
            </Press>
          );
        }}
      />
      <View style={[styles.heroTop, { top: insets.top + 14 }]} pointerEvents="box-none">
        <WatsonsLogo height={22} />
        <Press onPress={() => router.push('/pass' as Href)} style={styles.passChip} accessibilityLabel={state.member ? `寵i會員，${balance} 點` : '登入寵i會員'}>
          <Icon name="crown" size={14} color={color.gold} />
          <T variant="labelS" color={color.onDark}>
            {state.member ? `寵i　${formatNumber(balance)} 點` : '寵i　登入'}
          </T>
        </Press>
      </View>
      <View style={styles.heroDots} pointerEvents="none">
        {SLIDES.map((s, i) => (
          <View key={s.campaignId} style={[styles.heroDot, i === index && styles.heroDotOn]} />
        ))}
      </View>
    </View>
  );
}

// ——— 今天想照顧什麼 ——————————————————————————————————————————————————
function NeedsRail() {
  return (
    <View>
      <View style={styles.head}>
        <T variant="h2">今天想照顧什麼？</T>
        <Press onPress={() => router.push('/needs' as Href)} style={styles.headLink} accessibilityLabel="全部課題">
          <T variant="labelS" color={color.tealDeep}>
            全部課題
          </T>
        </Press>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.gutter, gap: 12 }}>
        {needs.map((n) => (
          <Press key={n.id} onPress={() => router.push(`/need/${n.id}` as Href)} scaleTo={0.95} style={{ width: 78 }} accessibilityLabel={`課題：${n.title}`}>
            <View style={[{ width: 78, height: 96, overflow: 'hidden', backgroundColor: color.stage }, windowShape(78, 0.42)]}>
              <Photo photo={n.photo} style={StyleSheet.absoluteFill} />
            </View>
            <T variant="labelS" numberOfLines={1} style={{ marginTop: 8 }}>
              {n.title}
            </T>
          </Press>
        ))}
      </ScrollView>
    </View>
  );
}

// ——— 日常補貨 (replenish in one tap) ——————————————————————————————————
const STAPLES = ['listerine-teeth-gum', 'hs-classic-2in1', 'dove-body-wash', 'colgate-max-white', 'vaseline-advanced-repair', 'sensodyne-extra-fresh'];

function Replenish() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const sheet = useProductSheet();
  const reorder = useMemo(() => [...new Set(state.orders.flatMap((o) => o.lines.map((l) => l.productId)))], [state.orders]);
  const again = reorder.length >= 2;
  const ids = again ? reorder.slice(0, 6) : STAPLES;
  const list = ids.map(productById).filter((p): p is Product => !!p);

  return (
    <View style={styles.replenish}>
      <View style={[styles.head, { marginBottom: 4 }]}>
        <View>
          <T variant="h2">{again ? '再買一次' : '日常補貨'}</T>
          <View style={styles.inlineNote}>
            <Icon name="bolt" size={13} color={color.tealDeep} strokeWidth={1.8} />
            <T variant="caption" color={color.tealDeep}>
              閃電送，最快 1 小時到
            </T>
          </View>
        </View>
      </View>
      {list.map((p, i) => {
        const needsChoice = (p.shades?.length ?? 0) > 1 || p.sizes.length > 1;
        return (
          <View key={p.id} style={[styles.staple, i > 0 && styles.rule]}>
            <Press onPress={() => sheet.open(p.id, ids)} scaleTo={0.98} style={styles.stapleMain} accessibilityLabel={`${p.name}，${p.sizes[0].price} 元`}>
              <View style={styles.stapleStage}>
                <ProductImage image={p.image} style={{ width: 34, height: 44 }} />
              </View>
              <View style={{ flex: 1 }}>
                <T variant="name" numberOfLines={1}>
                  {p.name}
                </T>
                <T variant="caption">
                  {p.sizes[0].label}
                  {p.promos.includes('bogo') ? '・買1送1' : p.promos.includes('second50') ? '・第2件5折' : ''}
                </T>
              </View>
              <T variant="price">${formatNumber(p.sizes[0].price)}</T>
            </Press>
            <Press
              onPress={() => {
                if (needsChoice) return sheet.open(p.id, ids);
                haptic.success();
                dispatch({ type: 'bag/add', productId: p.id, sizeId: p.sizes[0].id });
                toast.show({ title: '已放入購物袋', body: p.name, image: p.image });
              }}
              scaleTo={0.88}
              style={styles.stapleAdd}
              accessibilityLabel={`放入購物袋：${p.name}`}>
              <Icon name="plus" size={16} color={color.tealInk} strokeWidth={1.9} />
            </Press>
          </View>
        );
      })}
    </View>
  );
}

// ——— 看見就能買 (shoppable look) ——————————————————————————————————————
const LOOK = [
  { step: '底妝', id: 'maybelline-fitme-matte' },
  { step: '遮瑕', id: 'maybelline-fitme-concealer' },
  { step: '唇彩', id: 'maybelline-matte-ink' },
];

function ShoppableLook({ width }: { width: number }) {
  const sheet = useProductSheet();
  const ids = LOOK.map((l) => l.id);
  const h = Math.round(width * 1.18);
  return (
    <View style={{ height: h + 46 }}>
      <View style={[{ width: width - space.gutter, height: h, overflow: 'hidden', borderTopRightRadius: Math.round(width * 0.3), borderBottomRightRadius: 12 }]}>
        <Photo photo="mkCampaignRouge" style={StyleSheet.absoluteFill} contentPosition={{ top: '0%', left: '50%' }} />
        <LinearGradient colors={['rgba(10,22,20,0.5)', 'rgba(10,22,20,0)']} style={styles.lookShade} pointerEvents="none" />
        <View style={{ position: 'absolute', left: space.gutter, top: 28 }}>
          <T variant="eyebrow" color={color.onDark2}>
            跟著畫面買
          </T>
          <T variant="hero" color={color.onDark} style={{ marginTop: 8 }}>
            五分鐘{'\n'}出門妝
          </T>
        </View>
      </View>
      <View style={[styles.lookTray, { width: width - space.gutter * 2 }]}>
        {LOOK.map((l, i) => {
          const p = productById(l.id)!;
          return (
            <Press key={l.id} onPress={() => sheet.open(l.id, ids)} scaleTo={0.96} style={[styles.lookItem, i > 0 && styles.lookRule]} accessibilityLabel={`${l.step}：${p.name}`}>
              <ProductImage image={p.image} style={{ width: 30, height: 54 }} />
              <View style={{ marginLeft: 8, flex: 1 }}>
                <T variant="caption">{l.step}</T>
                <T variant="priceS">${formatNumber(p.sizes[0].price)}</T>
              </View>
            </Press>
          );
        })}
      </View>
    </View>
  );
}

// ——— 本週人氣 ————————————————————————————————————————————————————————
const POPULAR = ['cerave-moisturizing-cream', 'bioderma-sensibio-h2o', 'lrp-effaclar-gel', 'maybelline-fitme-matte', 'loreal-extraordinary-oil', 'dove-body-wash'];

function Popular({ width }: { width: number }) {
  const list = POPULAR.map(productById).filter((p): p is Product => !!p);
  const w = Math.round(width * 0.4);
  return (
    <View>
      <View style={styles.head}>
        <T variant="h2">本週人氣</T>
        <Press onPress={() => router.push('/category/all' as Href)} style={styles.headLink} accessibilityLabel="看全部商品">
          <T variant="labelS" color={color.tealDeep}>
            全部商品
          </T>
        </Press>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.gutter, gap: 14 }}>
        {list.map((p, i) => (
          <ProductCard key={p.id} product={p} variant="rank" rank={i} width={w} siblings={POPULAR} />
        ))}
      </ScrollView>
    </View>
  );
}

// ——— 寵i ————————————————————————————————————————————————————————————
function PassBand({ width }: { width: number }) {
  const { state } = useStore();
  const balance = pointsBalance(state.points);
  const member = state.member;
  const winW = Math.round(width * 0.4);
  return (
    <Press onPress={() => router.push('/pass' as Href)} scaleTo={0.985} style={styles.passBand} accessibilityLabel={member ? `寵i會員 ${balance} 點` : '加入寵i會員'}>
      <View style={{ flex: 1 }}>
        <T variant="eyebrow" color={color.gold}>
          寵i 會員
        </T>
        {member ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 8 }}>
              <T variant="numL" color={color.onDark}>
                {formatNumber(balance)}
              </T>
              <T variant="labelS" color={color.onDark2}>
                點
              </T>
            </View>
            <T variant="bodyS" color={color.onDark2}>
              可折 ${Math.floor(balance / POINTS_PER_NT)}・結帳時一鍵折抵
            </T>
          </>
        ) : (
          <>
            <T variant="h2" color={color.onDark} style={{ marginTop: 8 }}>
              出示條碼，{'\n'}點數自動累積
            </T>
            <T variant="bodyS" color={color.onDark2} style={{ marginTop: 6 }}>
              入會禮 3,000 點（示意）
            </T>
          </>
        )}
        <View style={styles.passLink}>
          <T variant="labelS" color={color.onDark}>
            {member ? '出示會員條碼' : '免費加入'}
          </T>
          <Icon name="arrowRight" size={13} color={color.onDark} />
        </View>
      </View>
      <View style={[{ width: winW, height: Math.round(winW * 1.3), overflow: 'hidden' }, windowShape(winW)]}>
        <Photo photo="portraitPearl" style={StyleSheet.absoluteFill} />
      </View>
    </Press>
  );
}

// ——— 好文 ————————————————————————————————————————————————————————————
function Reads() {
  return (
    <View>
      <View style={styles.head}>
        <T variant="h2">藥師與顧問怎麼說</T>
      </View>
      <View style={{ paddingHorizontal: space.gutter }}>
        {stories.map((s, i) => (
          <Press key={s.id} onPress={() => router.push(`/story/${s.id}` as Href)} scaleTo={0.985} style={[styles.read, i > 0 && styles.rule]} accessibilityLabel={s.title}>
            <T style={styles.readNum}>{String(i + 1).padStart(2, '0')}</T>
            <View style={{ flex: 1 }}>
              <T variant="h3" numberOfLines={2}>
                {s.title}
              </T>
              <T variant="caption" style={{ marginTop: 3 }}>
                {s.readMinutes} 分鐘閱讀
              </T>
            </View>
            <View style={[{ width: 62, height: 76, overflow: 'hidden' }, windowShape(62, 0.4)]}>
              <Photo photo={s.cover} style={StyleSheet.absoluteFill} />
            </View>
          </Press>
        ))}
      </View>
    </View>
  );
}

export default function Today() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const lightBar = useRef(true);

  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle(lightBar.current ? 'light' : 'dark', true);
      return () => setStatusBarStyle('dark', true);
    }, []),
  );

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const light = e.nativeEvent.contentOffset.y < width * 1.2;
    if (light !== lightBar.current) {
      lightBar.current = light;
      setStatusBarStyle(light ? 'light' : 'dark', true);
    }
  };

  return (
    <View style={styles.root}>
      <ScrollView showsVerticalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={64} contentContainerStyle={{ paddingBottom: layout.dockClearance + 70 + insets.bottom }}>
        <Hero width={width} />
        <View style={{ height: space.xl }} />
        <NeedsRail />
        <View style={{ height: space.xxxl }} />
        <Reveal>
          <Replenish />
        </Reveal>
        <View style={{ height: space.xxxl }} />
        <ShoppableLook width={width} />
        <View style={{ height: space.xxxl }} />
        <Popular width={width} />
        <View style={{ height: space.xxxl }} />
        <PassBand width={width} />
        <View style={{ height: space.xxxl }} />
        <Reads />
        <T variant="caption" align="center" style={styles.disclaimer}>
          本 App 為台灣屈臣氏介面之非官方學術設計提案，{'\n'}價格、活動與會員功能皆為模擬。
        </T>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.canvas },
  hero: { backgroundColor: color.tealInk, borderBottomRightRadius: 72, overflow: 'hidden' },
  heroTop: { position: 'absolute', left: space.gutter, right: space.gutter, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  passChip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: color.lineDark },
  window: { position: 'absolute', right: -22, overflow: 'hidden', backgroundColor: color.botanical },
  heroTitle: { marginTop: 8, fontSize: 40, lineHeight: 49 },
  heroProducts: { position: 'absolute', left: space.gutter, flexDirection: 'row', alignItems: 'flex-end' },
  heroFoot: { position: 'absolute', left: space.gutter, right: space.gutter, bottom: 30, flexDirection: 'row', alignItems: 'flex-end' },
  heroFigure: { fontFamily: font.numLight, fontSize: 56, lineHeight: 58, color: color.onDark, marginHorizontal: 5 },
  redRule: { width: 44, height: 3, backgroundColor: color.logoRed, marginTop: 2 },
  heroCta: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: color.onDark, marginBottom: 4 },
  heroDots: { position: 'absolute', left: space.gutter, bottom: 14, flexDirection: 'row', gap: 5 },
  heroDot: { width: 14, height: 2, backgroundColor: color.lineDark },
  heroDotOn: { backgroundColor: color.onDark, width: 22 },
  head: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: space.gutter, marginBottom: 14 },
  headLink: { minHeight: 32, justifyContent: 'flex-end', paddingLeft: 12 },
  inlineNote: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  replenish: { marginHorizontal: space.gutter, backgroundColor: color.porcelain, borderRadius: radius.lg, paddingTop: space.xl, paddingBottom: 6 },
  staple: { flexDirection: 'row', alignItems: 'center', marginHorizontal: space.lg },
  stapleMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  stapleStage: { width: 46, height: 54, borderRadius: 8, backgroundColor: color.stage, alignItems: 'center', justifyContent: 'center' },
  stapleAdd: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: color.lineStrong, alignItems: 'center', justifyContent: 'center', marginLeft: 12 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  lookShade: { position: 'absolute', left: 0, right: 0, top: 0, height: 220 },
  lookTray: { position: 'absolute', left: space.gutter, bottom: 0, height: 86, backgroundColor: color.porcelain, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', shadowColor: '#0A1614', shadowOpacity: 0.1, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 4 },
  lookItem: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  lookRule: { borderLeftWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  passBand: { marginHorizontal: space.gutter, backgroundColor: color.tealInk, borderRadius: radius.lg, padding: space.xl, flexDirection: 'row', alignItems: 'center', gap: space.lg },
  passLink: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 16, alignSelf: 'flex-start', paddingBottom: 3, borderBottomWidth: 1, borderBottomColor: color.onDark2 },
  read: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  readNum: { fontFamily: font.numLight, fontSize: 28, lineHeight: 32, color: color.tealDeep, width: 38 },
  disclaimer: { marginTop: space.xxxl, paddingHorizontal: space.xxl },
});
