import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TopBar } from '@/components/chrome';
import { Icon } from '@/components/Icon';
import { Chip, IconButton, Press, Reveal, SectionHeader } from '@/components/primitives';
import { CampaignArt } from '@/components/promo/CampaignArt';
import { CouponTickets, SplitCard, StatusPill, TicketRow, WeekCalendar } from '@/components/promo/cards';
import { FILTERS, matchesFilter, statusOf, type FilterId } from '@/components/promo/schedule';
import { T } from '@/components/T';
import { campaigns, productsByIds } from '@/data/catalog';
import type { Campaign } from '@/data/types';
import { color, layout, leaf, motion, space } from '@/theme';

/** 優惠活動 — every running campaign, a 7-day calendar, coupon claiming and filters. */
export default function Promotions() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<FilterId>('all');
  const cw = width - space.gutter * 2;
  const featured = campaigns[0];

  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.id, campaigns.filter((c) => matchesFilter(c, f.id)).length])), []);
  const list = campaigns.filter((c) => matchesFilter(c, filter) && (filter !== 'all' || c.id !== featured.id));

  return (
    <View style={styles.root}>
      <TopBar title="優惠活動" right={<IconButton name="ticket" label="我的優惠券" onPress={() => router.push('/coupons' as Href)} />} />
      <ScrollView
        style={{ marginTop: insets.top + layout.appBarHeight }}
        contentContainerStyle={{ paddingBottom: insets.bottom + space.xxxl }}
        showsVerticalScrollIndicator={false}
        stickyHeaderIndices={[4]}>
        {/* 0 — featured campaign */}
        <Reveal style={{ paddingTop: space.md }}>
          <View style={styles.featHead}>
            <Icon name="fire" size={18} color={color.red} strokeWidth={2} filled fillColor={color.coralSoft} />
            <T variant="h3">本期主打</T>
            <StatusPill status={statusOf(featured)} />
            <View style={{ flex: 1 }} />
            <T variant="caption">共 {campaigns.length} 檔活動</T>
          </View>
          <View style={{ paddingHorizontal: space.gutter }}>
            <CampaignArt campaign={featured} width={cw} height={Math.round(cw * 0.6)} />
          </View>
        </Reveal>

        {/* 1 — week calendar */}
        <Reveal index={1} style={{ marginTop: space.xxl }}>
          <SectionHeader title="本週日曆" note="點日期看當天活動" action={null} />
          <WeekCalendar width={cw} />
        </Reveal>

        {/* 2 — coupons */}
        <Reveal index={2} style={{ marginTop: space.xxl }}>
          <SectionHeader title="領券中心" note="領取後結帳可折抵" action="我的優惠券" onAction={() => router.push('/coupons' as Href)} />
          <CouponTickets />
        </Reveal>

        {/* 3 — list title */}
        <View style={{ marginTop: space.xxl }}>
          <SectionHeader title="全部活動" action={null} style={{ marginBottom: space.xs }} />
        </View>

        {/* 4 — sticky filters */}
        <View style={styles.filterBar}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
            {FILTERS.map((f) => (
              <Chip key={f.id} label={f.label} count={counts[f.id]} selected={filter === f.id} onPress={() => setFilter(f.id)} />
            ))}
          </ScrollView>
        </View>

        {/* 5 — campaign list, alternating compositions */}
        <View style={styles.list}>
          {list.map((c, i) => (
            <Animated.View key={`${filter}-${c.id}`} entering={FadeIn.duration(motion.base).delay(i * 40)} layout={LinearTransition.duration(motion.base)}>
              <CampaignRow campaign={c} index={i} width={cw} />
            </Animated.View>
          ))}
        </View>

        <View style={[styles.note, leaf(16, 5)]}>
          <Icon name="info" size={16} color={color.ink2} />
          <T variant="caption" color={color.ink2} style={{ flex: 1 }}>
            本 App 為學術重新設計原型，活動日期、折扣與贈品皆為示意，實際內容以屈臣氏官方公告為準。
          </T>
        </View>
      </ScrollView>
    </View>
  );
}

function CampaignRow({ campaign, index, width }: { campaign: Campaign; index: number; width: number }) {
  if (campaign.code) return <TicketRow campaign={campaign} width={width} />;
  if (index % 2 === 0) {
    const n = productsByIds(campaign.productIds).length;
    return (
      <View>
        <CampaignArt campaign={campaign} width={width} height={Math.round(width * 0.5)} />
        <Press onPress={() => router.push(`/promotion/${campaign.id}` as Href)} style={styles.wideMeta} accessibilityLabel={`${campaign.title}，${n} 件商品`}>
          <StatusPill status={statusOf(campaign)} />
          <T variant="caption" numberOfLines={1} style={{ flex: 1 }}>
            {campaign.description}
          </T>
          <T variant="labelS" color={color.tealDeep}>
            {n} 件商品
          </T>
          <Icon name="chevronRight" size={13} color={color.tealDeep} strokeWidth={2.2} />
        </Press>
      </View>
    );
  }
  return <SplitCard campaign={campaign} width={width} flip={index % 4 === 3} />;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.canvas },
  featHead: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.gutter, marginBottom: space.sm },
  filterBar: { backgroundColor: color.canvas, paddingVertical: space.sm },
  filters: { paddingHorizontal: space.gutter, gap: space.sm },
  list: { paddingHorizontal: space.gutter, gap: space.lg, paddingTop: space.sm },
  wideMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: space.sm, paddingHorizontal: 2, minHeight: 32 },
  note: { flexDirection: 'row', gap: 8, marginHorizontal: space.gutter, marginTop: space.xxl, padding: space.md, backgroundColor: color.mintSoft },
});
