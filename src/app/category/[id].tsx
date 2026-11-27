import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  EMPTY_FILTERS,
  PRICE_BANDS,
  PROMO_LINE,
  PROMO_ORDER,
  SORTS,
  applyFilters,
  brandLocalName,
  campaignFor,
  campaignForPromo,
  filterCount,
  sortProducts,
  toggleIn,
  type Filters,
  type SortKey,
} from '@/components/browse/data';
import { ALL_PHOTO, DEPT_PHOTO, brandPhoto } from '@/components/browse/meta';
import { BarSearch, FloatingBag, IndexHead, InkButton, Pill, ProductGrid, ProductRow, Quiet, QuietBar, ViewToggle, Window, useBagInset, useGridColumn } from '@/components/browse/parts';
import { Icon } from '@/components/Icon';
import { Press } from '@/components/primitives';
import { CampaignArt } from '@/components/promo/CampaignArt';
import { Sheet } from '@/components/Sheet';
import { T } from '@/components/T';
import { brandById } from '@/data/brands';
import { categories, promoLabel, skinTypeLabel } from '@/data/catalog';
import type { PhotoKey } from '@/data/photos';
import { lowestPrice, products } from '@/data/products';
import type { Product, Promo, SkinType } from '@/data/types';
import { haptic } from '@/lib/haptics';
import { formatNumber } from '@/store/store';
import { color, font, layout, motion, space } from '@/theme';

const SKIN_KEYS = Object.keys(skinTypeLabel) as SkinType[];
const ALL_LINE = categories.map((c) => c.name).join('、');

/**
 * 商品列表 — a department, an offer or a brand's shelf. The title is set once, quietly; the
 * shelf controls stay within reach; and every card knows its neighbours, so opening one
 * product is already the start of a comparison.
 */
export default function CategoryScreen() {
  const params = useLocalSearchParams<{ id: string; sub?: string; promo?: string; brand?: string; sort?: string }>();
  const id = String(params.id ?? 'all');
  const promoParam = PROMO_ORDER.includes(params.promo as Promo) ? (params.promo as Promo) : undefined;
  const brandParam = params.brand ? brandById(String(params.brand)) : undefined;
  const cat = categories.find((c) => c.id === id);
  const isAll = !cat;

  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const colW = useGridColumn();
  const bagInset = useBagInset();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);

  const [chip, setChip] = useState<string>(params.sub ? String(params.sub) : 'all');
  const [sort, setSort] = useState<SortKey>(SORTS.some((s) => s.key === params.sort) ? (params.sort as SortKey) : 'recommended');
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [draft, setDraft] = useState<Filters>(EMPTY_FILTERS);
  const [sheet, setSheet] = useState<'sort' | 'filter' | null>(null);
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [solid, setSolid] = useState(false);

  /** Scope = route params (department, offer, brand). */
  const scope = useMemo(
    () => products.filter((p) => (isAll || p.category === id) && (!promoParam || p.promos.includes(promoParam)) && (!brandParam || p.brandId === brandParam.id)),
    [id, isAll, promoParam, brandParam],
  );

  /** Rail: sub-categories inside a department, departments for 全部. */
  const chips = useMemo(() => {
    if (isAll) return categories.map((c) => ({ key: c.id as string, label: c.name, count: scope.filter((p) => p.category === c.id).length })).filter((c) => c.count > 0);
    const subs = [...new Set(scope.map((p) => p.subcategory))];
    return subs.map((s) => ({ key: s, label: s, count: scope.filter((p) => p.subcategory === s).length }));
  }, [scope, isAll]);

  const chipped = useMemo(() => (chip === 'all' ? scope : scope.filter((p) => (isAll ? p.category === chip : p.subcategory === chip))), [scope, chip, isAll]);
  const results = useMemo(() => sortProducts(applyFilters(chipped, filters), sort), [chipped, filters, sort]);
  const resultIds = useMemo(() => results.map((p) => p.id), [results]);
  const draftCount = useMemo(() => applyFilters(chipped, draft).length, [chipped, draft]);
  const nFilters = filterCount(filters);
  const campaign = useMemo(() => campaignFor(scope, promoParam), [scope, promoParam]);

  // What this shelf is, in the page's own words.
  const place = cat?.name ?? '全館';
  const heading = brandParam ? brandLocalName(brandParam) : promoParam ? promoLabel[promoParam] : (cat?.name ?? '全部商品');
  const eyebrow = brandParam ? (promoParam ? `品牌・${promoLabel[promoParam]}` : '品牌') : promoParam ? `優惠・${place}` : cat ? '分類' : '全館';
  const line = brandParam ? brandParam.tagline : promoParam ? PROMO_LINE[promoParam] : (cat?.blurb ?? ALL_LINE);
  const photo: PhotoKey = brandParam ? brandPhoto(brandParam) : promoParam ? (campaignForPromo(promoParam)?.cover ?? ALL_PHOTO) : cat ? DEPT_PHOTO[cat.id] : ALL_PHOTO;
  const barTitle = chip !== 'all' && !isAll ? chip : heading;
  const sortLabel = SORTS.find((s) => s.key === sort)?.label ?? '推薦';
  const bannerW = width - space.gutter * 2;

  const tokens = [
    ...filters.promos.map((k) => ({ key: `p-${k}`, label: promoLabel[k], drop: () => setFilters({ ...filters, promos: filters.promos.filter((x) => x !== k) }) })),
    ...filters.brands.map((b) => ({ key: `b-${b}`, label: brandById(b)?.nameEn ?? b, drop: () => setFilters({ ...filters, brands: filters.brands.filter((x) => x !== b) }) })),
    ...filters.prices.map((b) => ({ key: `$-${b}`, label: PRICE_BANDS.find((x) => x.id === b)?.label ?? b, drop: () => setFilters({ ...filters, prices: filters.prices.filter((x) => x !== b) }) })),
    ...filters.skin.map((s) => ({ key: `s-${s}`, label: skinTypeLabel[s], drop: () => setFilters({ ...filters, skin: filters.skin.filter((x) => x !== s) }) })),
  ];

  const openFilter = () => {
    setDraft(filters);
    setSheet('filter');
  };
  const reset = () => {
    setFilters(EMPTY_FILTERS);
    setChip('all');
  };

  const head = results.slice(0, 4);
  const tail = results.slice(4);

  return (
    <View style={styles.screen}>
      <QuietBar title={barTitle} solid={solid} right={<BarSearch />} />
      <ScrollView
        ref={scroller}
        style={{ marginTop: insets.top + layout.appBarHeight }}
        contentContainerStyle={{ paddingBottom: bagInset }}
        stickyHeaderIndices={[1]}
        scrollEventThrottle={48}
        onScroll={(e) => {
          const past = e.nativeEvent.contentOffset.y > 64;
          if (past !== solid) setSolid(past);
        }}
        showsVerticalScrollIndicator={false}>
        <Intro eyebrow={eyebrow} heading={heading} line={line} count={scope.length} from={scope.length ? Math.min(...scope.map(lowestPrice)) : 0} photo={photo} />

        {/* shelf controls — stay under the bar */}
        <View style={styles.sticky}>
          {chips.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
              <Pill bare label="全部" count={scope.length} selected={chip === 'all'} onPress={() => setChip('all')} />
              {chips.map((c) => (
                <Pill bare key={c.key} label={c.label} count={c.count} selected={chip === c.key} onPress={() => setChip(chip === c.key ? 'all' : c.key)} />
              ))}
            </ScrollView>
          ) : null}
          <View style={styles.strip}>
            <Press onPress={() => setSheet('sort')} scaleTo={0.97} style={styles.stripCell} accessibilityLabel={`排序：${sortLabel}`}>
              <Icon name="sort" size={15} color={color.ink2} strokeWidth={1.6} />
              <T variant="labelS" numberOfLines={1}>
                {sort === 'recommended' ? '排序' : sortLabel}
              </T>
              <Icon name="chevronDown" size={12} color={color.ink2} strokeWidth={1.8} />
            </Press>
            <View style={styles.stripRule} />
            <Press onPress={openFilter} scaleTo={0.97} style={styles.stripCell} accessibilityLabel={nFilters ? `篩選，已選 ${nFilters} 項` : '篩選'}>
              <Icon name="filter" size={15} color={color.ink2} strokeWidth={1.6} />
              <T variant="labelS">篩選</T>
              {nFilters ? (
                <View style={styles.stripCount}>
                  <T style={styles.stripCountText}>{nFilters}</T>
                </View>
              ) : null}
            </Press>
            <T variant="caption" style={styles.stripTotal} accessibilityLiveRegion="polite">
              {results.length} 件
            </T>
            <ViewToggle value={view} onChange={setView} />
          </View>
        </View>

        <Animated.View key={`${view}-${chip}-${sort}-${nFilters}`} entering={FadeIn.duration(motion.base)}>
          {tokens.length ? (
            <View style={styles.tokens}>
              {tokens.map((t) => (
                <Press key={t.key} onPress={t.drop} haptics scaleTo={0.95} style={styles.token} accessibilityLabel={`移除篩選：${t.label}`}>
                  <T variant="labelS">{t.label}</T>
                  <Icon name="close" size={11} color={color.ink2} strokeWidth={2} />
                </Press>
              ))}
              <Press onPress={() => setFilters(EMPTY_FILTERS)} style={styles.tokenClear} accessibilityLabel="清除全部篩選">
                <T variant="labelS" color={color.tealDeep}>
                  全部清除
                </T>
              </Press>
            </View>
          ) : null}
          {sort === 'unitAsc' && results.length ? (
            <T variant="caption" style={styles.note}>
              依每 100ml／100g 的價格由低到高；沒有容量標示的排在最後。
            </T>
          ) : null}

          {results.length === 0 ? (
            scope.length === 0 ? (
              <Quiet title="這個架上還沒有商品" body="可能是活動剛結束，或連結有誤。回到全部商品看看其他選擇。" action="看全部商品" onAction={() => router.replace('/category/all' as Href)} />
            ) : (
              <Quiet title="沒有符合條件的商品" body="條件可能設得太細了。放寬篩選，或換一個分類試試。" action="清除篩選" onAction={reset} />
            )
          ) : (
            <View style={{ paddingTop: tokens.length || sort === 'unitAsc' ? space.md : space.xl }}>
              <Results list={head} view={view} colW={colW} siblings={resultIds} keyFigure={sort === 'unitAsc' ? 'unit' : undefined} />
              <View style={styles.banner}>
                <CampaignArt campaign={campaign} width={bannerW} height={Math.round(bannerW * 0.5)} />
              </View>
              {tail.length ? <Results list={tail} view={view} colW={colW} siblings={resultIds} startIndex={4} keyFigure={sort === 'unitAsc' ? 'unit' : undefined} /> : null}
              <T variant="caption" align="center" style={{ marginTop: space.xxl }}>
                已顯示全部 {results.length} 件
              </T>
            </View>
          )}
        </Animated.View>

        <Elsewhere current={isAll ? null : id} />
      </ScrollView>

      <FloatingBag />

      {/* 排序 */}
      <Sheet visible={sheet === 'sort'} onClose={() => setSheet(null)} title="排序方式">
        <View style={styles.sortList} accessibilityRole="radiogroup">
          {SORTS.map((s, i) => {
            const on = s.key === sort;
            return (
              <Press
                key={s.key}
                onPress={() => {
                  haptic.select();
                  setSort(s.key);
                  setSheet(null);
                  scroller.current?.scrollTo({ y: 0, animated: true });
                }}
                scaleTo={0.99}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={s.label}
                style={[styles.sortRow, i > 0 && styles.rule]}>
                <View style={{ flex: 1 }}>
                  <T variant="label" color={on ? color.ink : color.ink2} style={on ? { fontFamily: font.sansBold } : undefined}>
                    {s.label}
                  </T>
                  {s.hint ? (
                    <T variant="caption" style={{ marginTop: 2 }}>
                      {s.hint}
                    </T>
                  ) : null}
                </View>
                {on ? <Icon name="check" size={18} color={color.ink} strokeWidth={2} /> : null}
              </Press>
            );
          })}
        </View>
      </Sheet>

      {/* 篩選 */}
      <Sheet
        visible={sheet === 'filter'}
        onClose={() => setSheet(null)}
        title="篩選"
        eyebrow={barTitle}
        footer={
          <View style={styles.sheetFoot}>
            <InkButton label="清除" variant="line" onPress={() => setDraft(EMPTY_FILTERS)} style={{ flex: 1 }} />
            <InkButton
              label={draftCount ? `看 ${draftCount} 件商品` : '沒有符合的商品'}
              disabled={draftCount === 0}
              onPress={() => {
                setFilters(draft);
                setSheet(null);
                scroller.current?.scrollTo({ y: 0, animated: true });
              }}
              style={{ flex: 2 }}
            />
          </View>
        }>
        <FilterBody base={chipped} draft={draft} setDraft={setDraft} />
      </Sheet>
    </View>
  );
}

function Results({ list, view, colW, siblings, startIndex = 0, keyFigure }: { list: Product[]; view: 'grid' | 'list'; colW: number; siblings: string[]; startIndex?: number; keyFigure?: 'unit' }) {
  if (view === 'grid') return <ProductGrid list={list} colW={colW} siblings={siblings} startIndex={startIndex} />;
  return (
    <View>
      {list.map((p, i) => (
        <ProductRow key={p.id} product={p} siblings={siblings} first={i === 0} keyFigure={keyFigure} />
      ))}
    </View>
  );
}

// ——— Title block ————————————————————————————————————————————————————————
function Intro({ eyebrow, heading, line, count, from, photo }: { eyebrow: string; heading: string; line: string; count: number; from: number; photo: PhotoKey }) {
  return (
    <View style={styles.intro}>
      <View style={{ flex: 1, paddingRight: space.lg }}>
        <T variant="eyebrow">{eyebrow}</T>
        <T variant="hero" numberOfLines={2} accessibilityRole="header" style={{ marginTop: 8 }}>
          {heading}
        </T>
        <T variant="bodyS" numberOfLines={2} style={{ marginTop: 6 }}>
          {line}
        </T>
        <View style={styles.figures} accessibilityLabel={count ? `${count} 件商品，${from} 元起` : '沒有商品'}>
          <T variant="latin">{count}</T>
          <T variant="caption" style={styles.figureUnit}>
            件
          </T>
          {count ? (
            <>
              <View style={styles.figureRule} />
              <T variant="latin">${formatNumber(from)}</T>
              <T variant="caption" style={styles.figureUnit}>
                起
              </T>
            </>
          ) : null}
        </View>
      </View>
      <Window photo={photo} width={92} height={118} ratio={0.42} priority="high" />
    </View>
  );
}

// ——— Other shelves ——————————————————————————————————————————————————————
function Elsewhere({ current }: { current: string | null }) {
  const others = categories.filter((c) => c.id !== current);
  return (
    <View style={styles.elsewhere}>
      <IndexHead label="繼續逛" action={current ? '全部商品' : '全部品牌'} onAction={() => router.push((current ? '/category/all' : '/brands') as Href)} style={{ paddingHorizontal: 0 }} />
      <View style={styles.deptGrid}>
        {others.map((c) => (
          <Press key={c.id} onPress={() => router.push(`/category/${c.id}` as Href)} scaleTo={0.97} style={styles.dept} accessibilityLabel={c.name}>
            <T variant="h3">{c.name}</T>
            <T variant="caption">{products.filter((p) => p.category === c.id).length} 件</T>
          </Press>
        ))}
      </View>
    </View>
  );
}

// ——— Filter sheet body ————————————————————————————————————————————————————
function FilterBody({ base, draft, setDraft }: { base: Product[]; draft: Filters; setDraft: (f: Filters) => void }) {
  const promos = PROMO_ORDER.map((k) => ({ k, n: base.filter((p) => p.promos.includes(k)).length })).filter((x) => x.n > 0);
  const brandIds = [...new Set(base.map((p) => p.brandId))];
  const brandOpts = brandIds
    .map((b) => ({ b: brandById(b), n: base.filter((p) => p.brandId === b).length }))
    .filter((x) => !!x.b)
    .sort((a, b) => b.n - a.n);
  const prices = PRICE_BANDS.map((band) => ({ band, n: base.filter((p) => lowestPrice(p) >= band.min && lowestPrice(p) <= band.max).length })).filter((x) => x.n > 0);
  const skins = SKIN_KEYS.map((k) => ({ k, n: base.filter((p) => p.skinTypes?.includes(k)).length })).filter((x) => x.n > 0);

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: space.xl }} showsVerticalScrollIndicator={false}>
      {promos.length ? (
        <FilterGroup title="優惠" first>
          {promos.map(({ k, n }) => (
            <Pill key={k} label={promoLabel[k]} count={n} selected={draft.promos.includes(k)} onPress={() => setDraft({ ...draft, promos: toggleIn(draft.promos, k) })} />
          ))}
        </FilterGroup>
      ) : null}
      {brandOpts.length > 1 ? (
        <FilterGroup title="品牌">
          {brandOpts.map(({ b, n }) => (
            <Pill key={b!.id} label={b!.nameEn} count={n} selected={draft.brands.includes(b!.id)} onPress={() => setDraft({ ...draft, brands: toggleIn(draft.brands, b!.id) })} />
          ))}
        </FilterGroup>
      ) : null}
      {prices.length ? (
        <FilterGroup title="價格">
          {prices.map(({ band, n }) => (
            <Pill key={band.id} label={band.label} count={n} selected={draft.prices.includes(band.id)} onPress={() => setDraft({ ...draft, prices: toggleIn(draft.prices, band.id) })} />
          ))}
        </FilterGroup>
      ) : null}
      {skins.length ? (
        <FilterGroup title="膚質">
          {skins.map(({ k, n }) => (
            <Pill key={k} label={skinTypeLabel[k]} count={n} selected={draft.skin.includes(k)} onPress={() => setDraft({ ...draft, skin: toggleIn(draft.skin, k) })} />
          ))}
        </FilterGroup>
      ) : null}
    </ScrollView>
  );
}

function FilterGroup({ title, children, first }: { title: string; children: ReactNode; first?: boolean }) {
  return (
    <View style={[styles.group, !first && styles.rule]}>
      <T variant="eyebrow" style={{ marginBottom: space.md }}>
        {title}
      </T>
      <View style={styles.wrap}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.canvas },
  intro: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: space.gutter, paddingTop: space.sm, paddingBottom: space.xl },
  figures: { flexDirection: 'row', alignItems: 'baseline', marginTop: space.md },
  figureUnit: { marginLeft: 4 },
  figureRule: { width: StyleSheet.hairlineWidth, height: 14, backgroundColor: color.lineStrong, marginHorizontal: 12, alignSelf: 'center' },
  sticky: { backgroundColor: color.canvas },
  rail: { paddingHorizontal: space.gutter - 12, gap: 2, paddingBottom: space.md },
  strip: { flexDirection: 'row', alignItems: 'center', height: 46, paddingLeft: space.gutter, paddingRight: space.gutter - 8, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  stripCell: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 44 },
  stripRule: { width: StyleSheet.hairlineWidth, height: 16, backgroundColor: color.lineStrong, marginHorizontal: 16 },
  stripCount: { minWidth: 18, height: 18, borderRadius: 9, backgroundColor: color.ink, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  stripCountText: { fontFamily: font.num, fontSize: 11, lineHeight: 14, color: color.onDark },
  stripTotal: { flex: 1, textAlign: 'right', marginRight: 10 },
  tokens: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, paddingHorizontal: space.gutter, paddingTop: space.lg },
  token: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 30, paddingLeft: 12, paddingRight: 10, borderRadius: 15, borderWidth: 1, borderColor: color.ink },
  tokenClear: { height: 30, justifyContent: 'center', paddingHorizontal: 6 },
  note: { paddingHorizontal: space.gutter, paddingTop: space.lg },
  banner: { paddingHorizontal: space.gutter, marginVertical: space.xxl },
  elsewhere: { marginTop: space.xxxl, marginHorizontal: space.gutter, paddingTop: space.xl, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  deptGrid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 },
  dept: { width: '50%', paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: color.line },
  sortList: { paddingHorizontal: space.gutter, paddingBottom: space.sm },
  sortRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  sheetFoot: { flexDirection: 'row', gap: space.sm, paddingBottom: space.xs, paddingTop: space.xs },
  group: { paddingVertical: space.lg },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
