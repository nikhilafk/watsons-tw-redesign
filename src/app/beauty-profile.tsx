import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInRight } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { BottomBar, PillButton, SectionHead, TextLink } from '@/components/member/parts';
import { MAX_CONCERNS, concerns, skinTypes, undertones, type Undertone } from '@/components/member/profile';
import { Photo, Press } from '@/components/primitives';
import { ProductCard } from '@/components/ProductCard';
import { T } from '@/components/T';
import { concernLabel, skinTypeLabel } from '@/data/catalog';
import { products } from '@/data/products';
import type { Concern, Product, SkinType } from '@/data/types';
import { haptic } from '@/lib/haptics';
import { scoreForProfile, useStore, type BeautyProfile } from '@/store/store';
import { color, font, motion, space, windowShape } from '@/theme';

const STEPS = [
  { name: '膚質', title: '你的膚質，\n比較接近哪一種？', hint: '依平常、還沒擦保養品時的狀態選。' },
  { name: '困擾', title: '最想改善的，\n是哪幾件事？', hint: `可以複選，最多 ${MAX_CONCERNS} 項。` },
  { name: '膚色', title: '你的膚色，\n偏哪一種色調？', hint: '用來挑底妝和唇色。不確定可以略過。' },
] as const;

/**
 * 美肌檔案 — three quiet questions, each option pictured with photography in the window,
 * then recommendations that open as one comparable set.
 */
export default function BeautyProfileScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { state, dispatch } = useStore();
  const saved = state.profile;
  const [step, setStep] = useState(saved?.skinType ? 3 : 0);
  const [skin, setSkin] = useState<SkinType | undefined>(saved?.skinType);
  const [picked, setPicked] = useState<Concern[]>(saved?.concerns ?? []);
  const [tone, setTone] = useState<Undertone | undefined>(saved?.undertone);
  const [limitHit, setLimitHit] = useState(false);

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/pass' as Href);
  };

  const finish = () => {
    const profile: BeautyProfile = { skinType: skin, concerns: picked, undertone: tone };
    haptic.success();
    dispatch({ type: 'profile/set', profile });
    setStep(3);
  };

  const canNext = step === 0 ? !!skin : step === 1 ? picked.length > 0 : true;
  const next = () => {
    if (!canNext) return;
    if (step < 2) setStep(step + 1);
    else finish();
  };

  const toggleConcern = (c: Concern) => {
    if (picked.includes(c)) {
      setPicked(picked.filter((x) => x !== c));
      setLimitHit(false);
    } else if (picked.length >= MAX_CONCERNS) {
      haptic.warn();
      setLimitHit(true);
    } else {
      haptic.select();
      setPicked([...picked, c]);
    }
  };

  if (step === 3 && saved) {
    return (
      <Results
        profile={saved}
        width={width}
        onRetake={() => {
          setStep(0);
          setLimitHit(false);
        }}
        onClose={close}
      />
    );
  }

  const s = STEPS[Math.min(step, 2)];
  const colW = (width - space.gutter * 2 - 14) / 2;
  const tileH = Math.round(colW * 0.58);

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 10) }]}>
      <View style={styles.grabber} />
      <View style={styles.head}>
        <View style={styles.progress} accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: 3, now: step + 1 }}>
          {STEPS.map((x, i) => (
            <View key={x.name} style={[styles.seg, i <= step && { backgroundColor: color.teal }]} />
          ))}
        </View>
        <Press onPress={close} style={styles.close} accessibilityLabel="關閉美肌檔案">
          <Icon name="close" size={22} />
        </Press>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 + insets.bottom }}>
        <Animated.View key={step} entering={FadeInRight.duration(motion.slow)}>
          <View style={styles.intro}>
            <View style={styles.numRow}>
              <T style={styles.num}>{String(step + 1).padStart(2, '0')}</T>
              <T variant="eyebrow">／03・{s.name}</T>
            </View>
            <T variant="hero" accessibilityRole="header" style={{ marginTop: 6 }}>
              {s.title}
            </T>
            <T variant="bodyS" style={{ marginTop: 8 }}>
              {s.hint}
            </T>
          </View>

          {step === 0 ? (
            <View accessibilityRole="radiogroup">
              {skinTypes.map((x) => {
                const on = skin === x.id;
                return (
                  <Press key={x.id} onPress={() => setSkin(x.id)} haptics scaleTo={0.985} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={`${skinTypeLabel[x.id]}，${x.note}`} style={[styles.row, styles.rule]}>
                    <View style={[styles.thumb, windowShape(60, 0.4)]}>
                      <Photo photo={x.photo} style={StyleSheet.absoluteFill} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <T variant="h2">{skinTypeLabel[x.id]}</T>
                      <T variant="bodyS">{x.note}</T>
                    </View>
                    <Radio on={on} />
                  </Press>
                );
              })}
            </View>
          ) : step === 1 ? (
            <>
              <View style={styles.grid}>
                {concerns.map((c) => {
                  const idx = picked.indexOf(c.id);
                  const on = idx >= 0;
                  const full = !on && picked.length >= MAX_CONCERNS;
                  return (
                    <Press key={c.id} onPress={() => toggleConcern(c.id)} scaleTo={0.97} accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: full }} accessibilityLabel={`${concernLabel[c.id]}，${c.note}`} style={[{ width: colW }, full && { opacity: 0.45 }]}>
                      <View style={[{ width: colW, height: tileH, overflow: 'hidden', backgroundColor: color.stage }, windowShape(tileH, 0.4)]}>
                        <Photo photo={c.photo} style={StyleSheet.absoluteFill} />
                        {on ? (
                          <View style={styles.order}>
                            <T style={styles.orderText}>{idx + 1}</T>
                          </View>
                        ) : null}
                      </View>
                      <View style={[styles.tileMark, on && { backgroundColor: color.teal }]} />
                      <T variant="h3">{concernLabel[c.id]}</T>
                      <T variant="caption">{c.note}</T>
                    </Press>
                  );
                })}
              </View>
              <T variant="labelS" color={limitHit ? color.ink : color.ink2} style={styles.count}>
                已選 {picked.length}／{MAX_CONCERNS}
                {limitHit ? '・最多 3 項，先取消一項再選' : ''}
              </T>
            </>
          ) : (
            <View accessibilityRole="radiogroup">
              {undertones.map((u) => {
                const on = tone === u.id;
                return (
                  <Press key={u.id} onPress={() => setTone(on ? undefined : u.id)} haptics scaleTo={0.985} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={`${u.label}，${u.hint}`} style={[styles.row, styles.rule]}>
                    <View style={[styles.thumb, styles.bands, windowShape(60, 0.4)]}>
                      {u.swatches.map((hex) => (
                        <View key={hex} style={{ flex: 1, backgroundColor: hex }} />
                      ))}
                    </View>
                    <View style={{ flex: 1 }}>
                      <T variant="h2">{u.label}</T>
                      <T variant="bodyS">{u.hint}</T>
                    </View>
                    <Radio on={on} />
                  </Press>
                );
              })}
              <View style={[styles.tip, styles.rule]}>
                <Icon name="info" size={16} color={color.tealDeep} />
                <T variant="bodyS" style={{ flex: 1 }}>
                  在自然光下看手腕內側的血管顏色，是最簡單的判斷方式。
                </T>
              </View>
            </View>
          )}
        </Animated.View>
      </ScrollView>

      <BottomBar>
        {step > 0 ? <TextLink label="上一步" tone={color.ink2} onPress={() => setStep(step - 1)} style={{ paddingRight: 6 }} /> : null}
        <PillButton label={step === 2 ? (tone ? '看推薦結果' : '略過，看推薦結果') : '下一步'} icon="arrowRight" onPress={next} disabled={!canNext} style={{ flex: 1 }} />
      </BottomBar>
    </View>
  );
}

function Radio({ on }: { on: boolean }) {
  return <View style={[styles.radio, on && styles.radioOn]}>{on ? <Icon name="check" size={14} color={color.onDark} strokeWidth={2.2} /> : null}</View>;
}

// ——— Results ——————————————————————————————————————————————————————
function matchReasons(p: Product, profile: BeautyProfile) {
  const out: string[] = [];
  if (profile.skinType && p.skinTypes?.includes(profile.skinType)) out.push(skinTypeLabel[profile.skinType]);
  for (const c of profile.concerns) if (p.concerns?.includes(c)) out.push(concernLabel[c]);
  return out;
}

function Results({ profile, width, onRetake, onClose }: { profile: BeautyProfile; width: number; onRetake: () => void; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const colW = (width - space.gutter * 2 - 14) / 2;
  const picks = useMemo(
    () =>
      products
        .map((p, i) => ({ p, s: scoreForProfile(p, profile), i }))
        .filter((x) => x.s > 0)
        .sort((a, b) => b.s - a.s || a.i - b.i)
        .slice(0, 8)
        .map((x) => x.p),
    [profile],
  );
  const ids = picks.map((p) => p.id);
  const skin = skinTypes.find((s) => s.id === profile.skinType);
  const facts: [string, string][] = [
    ['困擾', profile.concerns.length ? profile.concerns.map((c) => concernLabel[c]).join('・') : '未選擇'],
    ['膚色', undertones.find((u) => u.id === profile.undertone)?.label ?? '未選擇'],
  ];

  return (
    <View style={styles.root}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 + insets.bottom }}>
        <View style={[styles.top, { paddingTop: Math.max(insets.top, 10) }]}>
          <View style={[styles.grabber, { backgroundColor: color.lineDark }]} />
          <View style={styles.head}>
            <T variant="eyebrow" color={color.gold} style={{ flex: 1 }}>
              你的美肌檔案
            </T>
            <Press onPress={onClose} style={styles.close} accessibilityLabel="關閉">
              <Icon name="close" size={22} color={color.onDark} />
            </Press>
          </View>
          <View style={styles.identity}>
            <View style={{ flex: 1 }}>
              <T variant="display" color={color.onDark}>
                {profile.skinType ? skinTypeLabel[profile.skinType] : '已建立'}
              </T>
              {skin ? (
                <T variant="bodyS" color={color.onDark2} style={{ marginTop: 4 }}>
                  {skin.note}
                </T>
              ) : null}
            </View>
            {skin ? (
              <View style={[{ width: 104, height: 136, overflow: 'hidden' }, windowShape(104, 0.4)]}>
                <Photo photo={skin.photo} style={StyleSheet.absoluteFill} />
              </View>
            ) : null}
          </View>
          <View style={{ marginTop: space.xl, marginRight: 28 }}>
            {facts.map(([k, v]) => (
              <View key={k} style={styles.fact}>
                <T variant="caption" color={color.onDark2} style={{ width: 48 }}>
                  {k}
                </T>
                <T variant="label" color={color.onDark} style={{ flex: 1 }}>
                  {v}
                </T>
              </View>
            ))}
          </View>
        </View>

        <SectionHead title="為你推薦" note={picks.length ? `${picks.length} 件・點開可左右比較` : undefined} style={{ marginBottom: 4 }} />
        <T variant="bodyS" style={{ paddingHorizontal: space.gutter, marginBottom: space.lg }}>
          依你的膚質與困擾，比對商品標示的適用膚質與功效。
        </T>
        {picks.length ? (
          <View style={styles.columns}>
            {[0, 1].map((col) => (
              <View key={col} style={{ width: colW, marginTop: col ? 30 : 0, gap: space.xxl }}>
                {picks
                  .map((p, i) => ({ p, i }))
                  .filter((x) => x.i % 2 === col)
                  .map(({ p, i }) => {
                    const why = matchReasons(p, profile);
                    return (
                      <Animated.View key={p.id} entering={FadeIn.duration(motion.slow).delay(i * 50)}>
                        <ProductCard product={p} width={colW} siblings={ids} />
                        {why.length ? (
                          <View style={styles.why}>
                            <Icon name="check" size={12} color={color.tealDeep} strokeWidth={2.2} />
                            <T variant="caption" color={color.tealDeep} numberOfLines={1} style={{ flex: 1 }}>
                              符合 {why.join('・')}
                            </T>
                          </View>
                        ) : null}
                      </Animated.View>
                    );
                  })}
              </View>
            ))}
          </View>
        ) : (
          <T variant="body" style={{ paddingHorizontal: space.gutter }}>
            目前沒有完全符合的商品，可以調整困擾再試一次。
          </T>
        )}
        <T variant="caption" style={{ paddingHorizontal: space.gutter, marginTop: space.xxl }}>
          推薦僅依商品標示比對，非醫療建議；肌膚不適請諮詢皮膚科醫師或門市藥師。
        </T>
      </ScrollView>
      <BottomBar>
        <TextLink label="重新測驗" tone={color.ink2} onPress={onRetake} style={{ paddingRight: 6 }} />
        <PillButton label="完成" onPress={onClose} style={{ flex: 1 }} />
      </BottomBar>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.canvas },
  grabber: { alignSelf: 'center', width: 38, height: 4, borderRadius: 2, backgroundColor: color.lineStrong, marginBottom: 6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingLeft: space.gutter, paddingRight: 10, height: 44 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  progress: { flex: 1, flexDirection: 'row', gap: 6 },
  seg: { flex: 1, height: 2, backgroundColor: color.lineStrong },
  intro: { paddingHorizontal: space.gutter, paddingTop: space.md, paddingBottom: space.xl },
  numRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  num: { fontFamily: font.numLight, fontSize: 56, lineHeight: 60, letterSpacing: -1, color: color.tealDeep },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg, marginHorizontal: space.gutter, paddingVertical: 12 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  thumb: { width: 60, height: 72, overflow: 'hidden', backgroundColor: color.stage },
  bands: { flexDirection: 'row' },
  radio: { width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: color.lineStrong, alignItems: 'center', justifyContent: 'center' },
  radioOn: { backgroundColor: color.tealInk, borderColor: color.tealInk },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.xl, paddingHorizontal: space.gutter },
  tileMark: { width: 22, height: 2, backgroundColor: 'transparent', marginTop: 8, marginBottom: 4 },
  order: { position: 'absolute', top: 8, right: 8, width: 28, height: 28, borderRadius: 14, backgroundColor: color.tealInk, alignItems: 'center', justifyContent: 'center' },
  orderText: { fontFamily: font.num, fontSize: 14, lineHeight: 18, color: color.onDark },
  count: { paddingHorizontal: space.gutter, marginTop: space.lg },
  tip: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginHorizontal: space.gutter, paddingTop: space.lg },
  top: { backgroundColor: color.tealInk, paddingBottom: space.xxl, borderBottomRightRadius: 64 },
  identity: { flexDirection: 'row', alignItems: 'flex-end', gap: space.lg, paddingHorizontal: space.gutter, marginTop: space.md },
  fact: { flexDirection: 'row', alignItems: 'baseline', paddingVertical: 10, marginLeft: space.gutter, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineDark },
  columns: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.gutter },
  why: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
});
