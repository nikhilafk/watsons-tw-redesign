import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';

import { useToast } from '@/components/chrome';
import { Icon } from '@/components/Icon';
import { Intro, MemberScreen, PillButton, StatusDot, TextTabs } from '@/components/member/parts';
import { cityOf, openStatus } from '@/components/member/util';
import { Photo } from '@/components/primitives';
import { T } from '@/components/T';
import { stores } from '@/data/catalog';
import type { Store } from '@/data/types';
import { haptic } from '@/lib/haptics';
import { useStore } from '@/store/store';
import { color, font, motion, space, windowShape } from '@/theme';

/**
 * 取貨門市 — a ruled list. The store you collect from carries the 2px teal line;
 * every row says whether it is open right now and how soon an order is ready.
 */
export default function StoresScreen() {
  const { width } = useWindowDimensions();
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [city, setCity] = useState<string>('all');
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const cities = useMemo(() => [...new Set(stores.map((s) => cityOf(s.district)))], []);
  const current = stores.find((s) => s.id === state.pickupStoreId);
  const list = useMemo(() => {
    const filtered = city === 'all' ? stores : stores.filter((s) => cityOf(s.district) === city);
    // Current pickup store first.
    return [...filtered].sort((a, b) => Number(b.id === state.pickupStoreId) - Number(a.id === state.pickupStoreId));
  }, [city, state.pickupStoreId]);
  const expressCount = stores.filter((s) => s.expressReady).length;
  const photoW = width - space.gutter * 2;
  const photoH = Math.round(photoW * 0.5);

  const setPickup = (s: Store) => {
    haptic.success();
    dispatch({ type: 'pickup/set', storeId: s.id });
    toast.show({ title: '已設為取貨門市', body: `${s.name}・${s.district}` });
  };

  return (
    <MemberScreen title="取貨門市" threshold={photoH + 120}>
      <View style={[{ width: photoW, height: photoH, marginHorizontal: space.gutter, marginTop: space.xs, overflow: 'hidden', backgroundColor: color.stage }, windowShape(photoH, 0.5)]}>
        <Photo photo="frHandsPass" style={StyleSheet.absoluteFill} priority="high" />
      </View>
      <Intro
        eyebrow="取貨門市"
        title={'線上下單，\n順路去拿。'}
        body={`${current ? `目前在「${current.name}」取貨。` : ''}${stores.length} 間門市，其中 ${expressCount} 間下單 1 小時後就能取（示意）。`}
        style={{ marginTop: space.xl }}
      />

      <TextTabs
        style={{ marginTop: space.xl }}
        tabs={[{ id: 'all', label: '全部', count: stores.length }, ...cities.map((c) => ({ id: c, label: c, count: stores.filter((s) => cityOf(s.district) === c).length }))]}
        value={city}
        onChange={setCity}
      />

      <View>
        {list.map((s, i) => {
          const isCurrent = s.id === state.pickupStoreId;
          const status = openStatus(s.hours, now);
          return (
            <Animated.View
              key={`${city}-${s.id}`}
              entering={FadeIn.duration(motion.base).delay(i * 40)}
              layout={LinearTransition.duration(motion.base)}
              style={[styles.row, i > 0 && styles.rule]}
              accessibilityLabel={`${s.name}，${s.district}，${s.hours}${isCurrent ? '，目前取貨門市' : ''}`}>
              {isCurrent ? <View style={styles.mark} /> : null}
              {isCurrent ? (
                <T variant="eyebrow" color={color.tealDeep} style={{ marginBottom: 4 }}>
                  目前取貨門市
                </T>
              ) : null}
              <View style={styles.nameRow}>
                <T variant={isCurrent ? 'h1' : 'h2'} style={{ flex: 1 }}>
                  {s.name}
                </T>
                {status ? <StatusDot on={status.open} label={status.label} detail={status.detail} /> : null}
              </View>
              <T variant="bodyS" style={{ marginTop: 4 }}>
                {s.district}・<T variant="bodyS" style={{ fontFamily: font.num }}>{s.hours}</T>
              </T>
              <T variant="caption" style={{ marginTop: 2 }}>
                {s.services.join('・')}
              </T>
              <View style={styles.foot}>
                <View style={styles.ready}>
                  {s.expressReady ? <Icon name="bolt" size={13} color={color.ink} strokeWidth={1.6} /> : null}
                  <T variant="labelS" color={s.expressReady ? color.ink : color.ink2}>
                    {s.expressReady ? '下單 1 小時後可取' : '需調貨，約 1 個工作天'}
                  </T>
                </View>
                {isCurrent ? (
                  <View style={styles.chosen}>
                    <Icon name="check" size={14} color={color.tealDeep} strokeWidth={2.2} />
                    <T variant="labelS" color={color.tealDeep}>
                      已選擇
                    </T>
                  </View>
                ) : (
                  <PillButton label="在這裡取貨" tone="line" size="sm" onPress={() => setPickup(s)} accessibilityLabel={`將 ${s.name} 設為取貨門市`} />
                )}
              </View>
            </Animated.View>
          );
        })}
      </View>

      <T variant="caption" style={styles.disclaimer}>
        門市清單為示範資料，營業時間與服務請以屈臣氏官方公告為準。
      </T>
    </MemberScreen>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: space.gutter, paddingVertical: space.xl },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  mark: { position: 'absolute', left: 0, top: space.xl, bottom: space.xl, width: 2, backgroundColor: color.teal },
  nameRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.md },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.md, minHeight: 36 },
  ready: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  chosen: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  disclaimer: { paddingHorizontal: space.gutter, marginTop: space.xl },
});
