import { router, useFocusEffect, useLocalSearchParams, type Href } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useDeferredValue, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PROMO_LINE, brandsByDepth, hasDeal, hotProducts, searchProducts, searchRelated, shortcuts, type Shortcut } from '@/components/browse/data';
import { BrandMark, FloatingBag, Highlight, IndexHead, Pill, ProductGrid, Quiet, Window, useBagInset, useGridColumn } from '@/components/browse/parts';
import { Icon } from '@/components/Icon';
import { Press, Reveal } from '@/components/primitives';
import { ProductCard } from '@/components/ProductCard';
import { T } from '@/components/T';
import { brands } from '@/data/brands';
import { categories, productsByIds, trendingSearches } from '@/data/catalog';
import { needs } from '@/data/needs';
import { products } from '@/data/products';
import type { CategoryId } from '@/data/types';
import { haptic } from '@/lib/haptics';
import { useStore } from '@/store/store';
import { color, font, space } from '@/theme';

type QuickKey = 'all' | 'deal' | 'express' | CategoryId;

/**
 * 搜尋 — the Finder. The dock's field rises to the top on the same 墨綠 ground; before a
 * single key is pressed the page is already an index (課題, recent, trending, departments,
 * brands), and every keystroke narrows straight to shortcuts and live results.
 */
export default function SearchScreen() {
  const params = useLocalSearchParams<{ q?: string }>();
  const insets = useSafeAreaInsets();
  const bagInset = useBagInset();
  const { state, dispatch } = useStore();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [q, setQ] = useState(params.q ? String(params.q) : '');
  const [quick, setQuick] = useState<QuickKey>('all');
  const dq = useDeferredValue(q.trim());
  const colW = useGridColumn();

  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('light', true);
      return () => setStatusBarStyle('dark', true);
    }, []),
  );

  const exact = useMemo(() => searchProducts(dq), [dq]);
  const related = useMemo(() => (exact.length ? [] : searchRelated(dq)), [exact, dq]);
  const partial = exact.length === 0 && related.length > 0;
  const results = partial ? related : exact;
  const links = useMemo(() => shortcuts(dq), [dq]);
  const quickOptions = useMemo(() => {
    const opts: { key: QuickKey; label: string; count: number; icon?: 'bolt' | 'tag' }[] = [
      { key: 'all', label: '全部', count: results.length },
      { key: 'deal', label: '有優惠', count: results.filter(hasDeal).length, icon: 'tag' },
      { key: 'express', label: '閃電送', count: results.filter((p) => p.promos.includes('express')).length, icon: 'bolt' },
    ];
    for (const c of categories) opts.push({ key: c.id, label: c.name, count: results.filter((p) => p.category === c.id).length });
    return opts.filter((o) => o.key === 'all' || o.count > 0);
  }, [results]);
  const shown = useMemo(() => {
    if (quick === 'all') return results;
    if (quick === 'deal') return results.filter(hasDeal);
    if (quick === 'express') return results.filter((p) => p.promos.includes('express'));
    return results.filter((p) => p.category === quick);
  }, [results, quick]);

  const run = (term: string) => {
    const t = term.trim();
    if (!t) return;
    haptic.select();
    setQ(t);
    setQuick('all');
    dispatch({ type: 'search/remember', q: t });
    Keyboard.dismiss();
  };

  const openShortcut = (s: Shortcut) => {
    dispatch({ type: 'search/remember', q: s.label });
    Keyboard.dismiss();
    if (s.kind === 'need') router.push(`/need/${s.need.id}` as Href);
    else if (s.kind === 'brand') router.push(`/brand/${s.brand.id}` as Href);
    else if (s.kind === 'category') router.push(`/category/${s.id}` as Href);
    else if (s.kind === 'sub') router.push(`/category/${s.id}?sub=${encodeURIComponent(s.sub)}` as Href);
    else router.push(`/category/all?promo=${s.promo}` as Href);
  };

  const cancel = () => {
    Keyboard.dismiss();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <View style={styles.field}>
          <Icon name="search" size={19} color={color.ink2} />
          <TextInput
            ref={input}
            value={q}
            onChangeText={(t) => {
              setQ(t);
              setQuick('all');
            }}
            onSubmitEditing={() => run(q)}
            autoFocus={!params.q}
            returnKeyType="search"
            placeholder="商品、品牌、課題或優惠"
            placeholderTextColor={color.muted}
            selectionColor={color.teal}
            accessibilityLabel="搜尋商品、品牌、課題或優惠"
            autoCorrect={false}
            autoCapitalize="none"
            style={[styles.input, Platform.OS === 'web' && ({ outlineWidth: 0, outlineStyle: 'none' } as object)]}
          />
          {q ? (
            <Press
              onPress={() => {
                setQ('');
                input.current?.focus();
              }}
              scaleTo={0.85}
              accessibilityLabel="清除搜尋文字"
              style={styles.clear}>
              <Icon name="close" size={14} color={color.ink2} strokeWidth={2} />
            </Press>
          ) : null}
        </View>
        <Press onPress={cancel} style={styles.cancel} accessibilityLabel="取消搜尋">
          <T variant="label" color={color.onDark2}>
            取消
          </T>
        </Press>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingBottom: bagInset + space.xl }} showsVerticalScrollIndicator={false}>
        {!dq ? (
          <Idle history={state.searchHistory} recent={state.recent} onRun={run} onClear={() => dispatch({ type: 'search/clear' })} />
        ) : links.length === 0 && results.length === 0 ? (
          <NoResults q={dq} onRun={run} />
        ) : (
          <Animated.View entering={FadeIn.duration(200)}>
            {links.length ? (
              <View style={styles.links}>
                {links.map((s, i) => (
                  <ShortcutRow key={s.key} s={s} q={dq} first={i === 0} onOpen={() => openShortcut(s)} />
                ))}
              </View>
            ) : null}

            {results.length ? (
              <>
                <View style={styles.resultHead}>
                  <T variant="latin">{results.length}</T>
                  <T variant="caption" numberOfLines={1} style={{ flex: 1 }}>
                    {partial ? `件相關商品・沒有同時符合「${dq}」的` : `件商品符合「${dq}」`}
                  </T>
                </View>
                {quickOptions.length > 2 ? (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.quick}>
                    {quickOptions.map((o) => (
                      <Pill key={o.key} label={o.label} count={o.count} icon={o.icon} selected={quick === o.key} onPress={() => setQuick(o.key)} />
                    ))}
                  </ScrollView>
                ) : (
                  <View style={{ height: space.lg }} />
                )}
                <ProductGrid key={quick} list={shown} colW={colW} />
                {results.length < 5 ? <Rail title="你可能也想找" list={hotProducts('all', 12).filter((p) => !results.includes(p)).slice(0, 8)} /> : null}
              </>
            ) : (
              <T variant="caption" style={{ paddingHorizontal: space.gutter, marginTop: space.lg }}>
                沒有直接符合「{dq}」的商品，從上面的入口進去看看。
              </T>
            )}
          </Animated.View>
        )}
      </ScrollView>
      <FloatingBag />
    </View>
  );
}

// ——— Before typing: an index of everywhere ————————————————————————————————
function Idle({ history, recent, onRun, onClear }: { history: string[]; recent: string[]; onRun: (t: string) => void; onClear: () => void }) {
  const viewed = productsByIds(recent).slice(0, 10);
  return (
    <View>
      <Reveal index={0} style={styles.block}>
        <IndexHead label="從課題找" action="全部課題" onAction={() => router.push('/needs' as Href)} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.needRail}>
          {needs.map((n) => (
            <Press key={n.id} onPress={() => router.push(`/need/${n.id}` as Href)} scaleTo={0.95} style={{ width: 66 }} accessibilityLabel={`課題：${n.title}`}>
              <Window photo={n.photo} width={66} height={82} ratio={0.42} />
              <T variant="labelS" numberOfLines={1} style={{ marginTop: 7 }}>
                {n.title}
              </T>
            </Press>
          ))}
        </ScrollView>
      </Reveal>

      {history.length ? (
        <Reveal index={1} style={styles.block}>
          <IndexHead label="最近搜尋" action="清除" onAction={onClear} />
          <View style={styles.wrap}>
            {history.map((h) => (
              <Press key={h} onPress={() => onRun(h)} scaleTo={0.95} style={styles.recent} accessibilityLabel={`搜尋 ${h}`}>
                <Icon name="history" size={13} color={color.muted} strokeWidth={1.7} />
                <T variant="labelS" numberOfLines={1} style={{ maxWidth: 170 }}>
                  {h}
                </T>
              </Press>
            ))}
          </View>
        </Reveal>
      ) : null}

      <Reveal index={2} style={styles.block}>
        <IndexHead label="熱門搜尋" note="本週" />
        <View style={styles.trend}>
          {trendingSearches.map((t, i) => (
            <Press key={t} onPress={() => onRun(t)} scaleTo={0.97} style={[styles.trendCell, i % 2 === 0 ? { paddingRight: 12 } : { paddingLeft: 12 }]} accessibilityLabel={`熱門搜尋第 ${i + 1} 名：${t}`}>
              <T style={styles.trendNum}>{String(i + 1).padStart(2, '0')}</T>
              <T variant="label" numberOfLines={1} style={{ flex: 1 }}>
                {t}
              </T>
            </Press>
          ))}
        </View>
      </Reveal>

      <Reveal index={3} style={styles.block}>
        <IndexHead label="分類" action="全部商品" onAction={() => router.push('/category/all' as Href)} />
        <View style={{ paddingHorizontal: space.gutter }}>
          {categories.map((c, i) => (
            <Press key={c.id} onPress={() => router.push(`/category/${c.id}` as Href)} scaleTo={0.985} style={[styles.dept, i > 0 && styles.rule]} accessibilityLabel={`${c.name}，${c.blurb}`}>
              <T variant="h3">{c.name}</T>
              <T variant="caption" numberOfLines={1} style={{ flex: 1 }}>
                {c.blurb}
              </T>
              <T style={styles.deptNum}>{products.filter((p) => p.category === c.id).length}</T>
              <Icon name="chevronRight" size={14} color={color.muted} />
            </Press>
          ))}
        </View>
      </Reveal>

      <Reveal index={4} style={styles.block}>
        <IndexHead label="品牌" action={`全部 ${brands.length} 個`} onAction={() => router.push('/brands' as Href)} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.brandRail}>
          {brandsByDepth.slice(0, 10).map((b) => (
            <Press key={b.id} onPress={() => router.push(`/brand/${b.id}` as Href)} scaleTo={0.94} style={styles.brand} accessibilityLabel={b.name}>
              <BrandMark brand={b} width={78} height={22} />
            </Press>
          ))}
        </ScrollView>
      </Reveal>

      {viewed.length ? <Rail title="最近看過" list={viewed} /> : null}
    </View>
  );
}

function Rail({ title, list }: { title: string; list: ReturnType<typeof productsByIds> }) {
  const ids = list.map((p) => p.id);
  if (!list.length) return null;
  return (
    <View style={styles.block}>
      <IndexHead label={title} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.productRail}>
        {list.map((p) => (
          <ProductCard key={p.id} product={p} variant="rail" width={132} siblings={ids} />
        ))}
      </ScrollView>
    </View>
  );
}

// ——— Shortcut: a place the query names ————————————————————————————————————
const KIND: Record<Shortcut['kind'], string> = { need: '課題', brand: '品牌', promo: '優惠', category: '分類', sub: '分類' };

function ShortcutRow({ s, q, first, onOpen }: { s: Shortcut; q: string; first: boolean; onOpen: () => void }) {
  const detail =
    s.kind === 'need' ? `${s.need.tagline}・${s.need.steps.length} 步驟` : s.kind === 'brand' ? (s.brand.origin ?? '') : s.kind === 'promo' ? PROMO_LINE[s.promo] : s.kind === 'sub' ? s.parent : '';
  return (
    <Press onPress={onOpen} scaleTo={0.985} style={[styles.link, !first && styles.rule]} accessibilityLabel={`${KIND[s.kind]}：${s.label}`}>
      <View style={styles.linkLead}>
        {s.kind === 'need' ? (
          <Window photo={s.need.photo} width={38} height={46} ratio={0.42} />
        ) : s.kind === 'brand' ? (
          <BrandMark brand={s.brand} width={44} height={18} />
        ) : (
          <Icon name={s.kind === 'promo' ? 'tag' : 'shop'} size={19} color={color.ink2} strokeWidth={1.5} />
        )}
      </View>
      <View style={{ flex: 1 }}>
        <Highlight text={s.label} q={q} variant="label" />
        <T variant="caption" numberOfLines={1}>
          {[KIND[s.kind], detail, `${s.count} 件`].filter(Boolean).join('・')}
        </T>
      </View>
      <Icon name="arrowRight" size={15} color={color.muted} />
    </Press>
  );
}

// ——— No results ———————————————————————————————————————————————————————————
function NoResults({ q, onRun }: { q: string; onRun: (t: string) => void }) {
  return (
    <Animated.View entering={FadeIn.duration(200)}>
      <Quiet title={`找不到「${q}」`} body="檢查有沒有錯字，或換個說法：品牌名稱、商品類型、想解決的困擾，或直接輸入「買1送1」。" style={{ paddingBottom: space.lg }}>
        <View style={[styles.wrap, { paddingHorizontal: 0, marginTop: space.xl }]}>
          {trendingSearches.slice(0, 6).map((t) => (
            <Pill key={t} label={t} onPress={() => onRun(t)} />
          ))}
        </View>
      </Quiet>
      <Rail title="大家都在逛" list={hotProducts('all', 8)} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.canvas },
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 4, paddingBottom: 14, backgroundColor: color.tealInk, borderBottomRightRadius: 36 },
  field: { flex: 1, height: 46, borderRadius: 23, backgroundColor: color.onDark, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 6, gap: 8 },
  input: { flex: 1, height: 44, fontFamily: font.sans, fontSize: 16, color: color.ink, paddingVertical: 0 },
  clear: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  cancel: { height: 46, paddingHorizontal: 14, justifyContent: 'center' },
  block: { marginTop: space.xxl },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  needRail: { paddingHorizontal: space.gutter, gap: 12, paddingTop: 6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingHorizontal: space.gutter, paddingTop: 4 },
  recent: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: color.lineStrong },
  trend: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: space.gutter },
  trendCell: { width: '50%', height: 46, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  trendNum: { fontFamily: font.numLight, fontSize: 20, lineHeight: 24, color: color.tealDeep, width: 28 },
  dept: { flexDirection: 'row', alignItems: 'baseline', gap: 10, paddingVertical: 14 },
  deptNum: { fontFamily: font.numLight, fontSize: 18, lineHeight: 22, color: color.ink },
  brandRail: { paddingHorizontal: space.gutter, gap: 24, alignItems: 'center' },
  brand: { height: 44, justifyContent: 'center' },
  productRail: { paddingHorizontal: space.gutter, gap: 14, paddingTop: 8 },
  links: { paddingHorizontal: space.gutter, marginTop: space.sm },
  link: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 7 },
  linkLead: { width: 46, alignItems: 'center', justifyContent: 'center' },
  resultHead: { flexDirection: 'row', alignItems: 'baseline', gap: 8, paddingHorizontal: space.gutter, marginTop: space.xl },
  quick: { paddingHorizontal: space.gutter, gap: space.sm, paddingTop: space.md, paddingBottom: space.xl },
});
