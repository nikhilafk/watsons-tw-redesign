import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Icon } from '@/components/Icon';
import { MemberScreen, PillButton, SectionHead, TextTabs, useBarInset } from '@/components/member/parts';
import { SignInSheet } from '@/components/member/SignInSheet';
import { monthKey, nextChongiDay, pointsToNT, weekday } from '@/components/member/util';
import { Photo, Press } from '@/components/primitives';
import { T } from '@/components/T';
import { campaignById } from '@/data/catalog';
import { POINTS_PER_DOLLAR, POINTS_PER_NT, WELCOME_POINTS, formatNumber, pointsBalance, useBag, useStore, type PointsEntry } from '@/store/store';
import { color, font, motion, space, windowShape } from '@/theme';

type Filter = 'all' | 'earn' | 'use';

const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${formatNumber(Math.abs(n))}`;

/**
 * 點數明細 — the balance as one large figure on 墨綠, what it is worth at the bag today,
 * then a ruled ledger by month and the three rules as a numbered list.
 */
export default function PointsScreen() {
  const barInset = useBarInset();
  const { state } = useStore();
  const bag = useBag();
  const [filter, setFilter] = useState<Filter>('all');
  const [signIn, setSignIn] = useState(false);

  const member = state.member;
  const balance = pointsBalance(state.points);
  const worth = pointsToNT(balance);
  const intoNext = Math.max(0, balance) % POINTS_PER_NT;
  const earned = state.points.filter((p) => p.delta > 0).reduce((s, p) => s + p.delta, 0);
  const used = -state.points.filter((p) => p.delta < 0).reduce((s, p) => s + p.delta, 0);
  const thisMonth = monthKey(new Date().toISOString());
  const monthNet = state.points.filter((p) => monthKey(p.date) === thisMonth).reduce((s, p) => s + p.delta, 0);
  const counts = { all: state.points.length, earn: state.points.filter((p) => p.delta > 0).length, use: state.points.filter((p) => p.delta < 0).length };

  const groups = useMemo(() => {
    const list = [...state.points]
      .filter((p) => (filter === 'all' ? true : filter === 'earn' ? p.delta > 0 : p.delta < 0))
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    const out: { key: string; net: number; items: PointsEntry[] }[] = [];
    for (const p of list) {
      const k = monthKey(p.date);
      const g = out.find((x) => x.key === k);
      if (g) {
        g.items.push(p);
        g.net += p.delta;
      } else out.push({ key: k, net: p.delta, items: [p] });
    }
    return out;
  }, [state.points, filter]);

  const campaign = campaignById('chongi-day');
  const day = nextChongiDay();
  const steps = [
    { title: '購物累積', body: `每消費 $1 累積 ${POINTS_PER_DOLLAR} 點，訂單成立後自動入帳。` },
    { title: '會員日加碼', body: '每月 1 日、15 日，指定品點數 5 倍。' },
    { title: '結帳折抵', body: `每 ${POINTS_PER_NT} 點折 $1。在購物袋打開「用寵i 點數折抵」就會算進去。` },
  ];

  return (
    <MemberScreen title="點數明細" bleed threshold={200}>
      {/* Statement */}
      <View style={[styles.top, { paddingTop: barInset + 6 }]}>
        <T variant="eyebrow" color={color.gold}>
          寵i 點數
        </T>
        {member ? (
          <>
            <View style={styles.balanceRow}>
              <T style={styles.balance} accessibilityLabel={`${balance} 點`}>
                {formatNumber(balance)}
              </T>
              <T variant="label" color={color.onDark2} style={{ marginBottom: 14 }}>
                點
              </T>
            </View>
            <View style={styles.worthRow}>
              <T variant="body" color={color.onDark2}>
                現在結帳可折
              </T>
              <View style={styles.worth}>
                <T variant="latin" color={color.onDark} style={{ fontSize: 24, lineHeight: 28 }}>
                  ${formatNumber(worth)}
                </T>
              </View>
            </View>
            <View style={styles.track} accessibilityLabel={`再 ${POINTS_PER_NT - intoNext} 點多折 1 元`}>
              <View style={[styles.fill, { width: `${Math.max(2, (intoNext / POINTS_PER_NT) * 100)}%` }]} />
            </View>
            <T variant="caption" color={color.onDark2} style={{ marginTop: 8 }}>
              每 {POINTS_PER_NT} 點折 $1（示意）・再 {POINTS_PER_NT - intoNext} 點多折 $1
            </T>

            <View style={styles.stats}>
              <View style={styles.stat}>
                <T variant="latin" color={color.onDark}>
                  {signed(earned)}
                </T>
                <T variant="caption" color={color.onDark2}>
                  累計獲得
                </T>
              </View>
              <View style={[styles.stat, styles.statRule]}>
                <T variant="latin" color={color.onDark}>
                  {used ? signed(-used) : '0'}
                </T>
                <T variant="caption" color={color.onDark2}>
                  累計折抵
                </T>
              </View>
              <View style={[styles.stat, styles.statRule]}>
                <T variant="latin" color={color.gold}>
                  {bag.itemCount > 0 ? signed(bag.pointsEarned) : signed(monthNet)}
                </T>
                <T variant="caption" color={color.onDark2}>
                  {bag.itemCount > 0 ? '購物袋結帳再得' : '本月入帳'}
                </T>
              </View>
            </View>

            {bag.itemCount > 0 && bag.maxPointsDiscount > 0 ? (
              <View style={styles.nudge}>
                <T variant="bodyS" color={color.onDark} style={{ flex: 1 }}>
                  {bag.usePoints ? `購物袋已用點數折 $${formatNumber(bag.pointsDiscount)}` : `購物袋有 ${bag.itemCount} 件，可用點數折 $${formatNumber(Math.min(bag.maxPointsDiscount, bag.total))}`}
                </T>
                <PillButton label="看購物袋" tone="light" size="sm" onPress={() => router.push('/bag' as Href)} />
              </View>
            ) : null}
          </>
        ) : (
          <>
            <T variant="hero" color={color.onDark} style={{ marginTop: 10 }}>
              登入之後，{'\n'}每一塊錢都算數。
            </T>
            <T variant="body" color={color.onDark2} style={{ marginTop: 10 }}>
              入會就有 {formatNumber(WELCOME_POINTS)} 點，之後每次消費自動累積，結帳直接折抵（示意）。
            </T>
            <PillButton label="登入／註冊" tone="light" size="md" onPress={() => setSignIn(true)} accessibilityLabel="登入或註冊寵i會員" style={{ alignSelf: 'flex-start', marginTop: space.xl }} />
          </>
        )}
      </View>

      {/* Ledger */}
      {member ? (
        <>
          <SectionHead title="明細" note={`${state.points.length} 筆紀錄`} style={{ marginBottom: 0 }} />
          <TextTabs
            tabs={[
              { id: 'all', label: '全部', count: counts.all },
              { id: 'earn', label: '獲得', count: counts.earn },
              { id: 'use', label: '折抵', count: counts.use },
            ]}
            value={filter}
            onChange={setFilter}
          />
          {groups.length === 0 ? (
            <T variant="body" style={styles.none}>
              {state.points.length === 0 ? '還沒有點數紀錄。下單之後，點數會出現在這裡。' : filter === 'use' ? '還沒有用點數折抵過。' : '這個分類沒有紀錄。'}
            </T>
          ) : (
            groups.map((g) => (
              <Animated.View key={`${filter}-${g.key}`} entering={FadeIn.duration(motion.base)} style={styles.group}>
                <View style={styles.month}>
                  <View style={styles.monthName}>
                    <T variant="h3">{g.key.split(' 年 ')[1]}</T>
                    <T variant="caption" style={{ fontFamily: font.num }}>
                      {g.key.slice(0, 4)}
                    </T>
                  </View>
                  <T variant="caption" style={{ fontFamily: font.num }}>
                    {signed(g.net)}
                  </T>
                </View>
                {g.items.map((p) => (
                  <LedgerRow key={p.id} entry={p} />
                ))}
              </Animated.View>
            ))
          )}
        </>
      ) : null}

      {/* Rules */}
      <SectionHead title="怎麼賺，怎麼用" note="規則為示意" />
      <View style={styles.steps}>
        {steps.map((s, i) => (
          <View key={s.title} style={[styles.step, i > 0 && styles.rule]}>
            <T style={styles.stepNum}>{String(i + 1).padStart(2, '0')}</T>
            <View style={{ flex: 1 }}>
              <T variant="h3">{s.title}</T>
              <T variant="bodyS" style={{ marginTop: 2 }}>
                {s.body}
              </T>
            </View>
          </View>
        ))}
      </View>

      {/* 寵i會員日 */}
      {campaign ? (
        <Press onPress={() => router.push('/promotion/chongi-day' as Href)} scaleTo={0.985} style={styles.campaign} accessibilityLabel={`${campaign.title}，${campaign.headline}，${day.today ? '今天' : `下一次 ${day.label}`}`}>
          <View style={[styles.campaignPhoto, windowShape(92, 0.4)]}>
            <Photo photo={campaign.cover} style={StyleSheet.absoluteFill} contentPosition={{ top: '15%', left: '55%' }} />
          </View>
          <View style={{ flex: 1 }}>
            <T variant="eyebrow">{day.today ? '今天是會員日' : `下一次・${day.label}`}</T>
            <T variant="h2" style={{ marginTop: 4 }}>
              {campaign.title}
            </T>
            <T variant="bodyS" color={color.ink}>
              {campaign.headline}
            </T>
          </View>
          <Icon name="arrowRight" size={16} />
        </Press>
      ) : null}

      <T variant="caption" style={styles.disclaimer}>
        點數累積與折抵規則為本提案之模擬，實際以屈臣氏官方公告為準。
      </T>
      <SignInSheet visible={signIn} onClose={() => setSignIn(false)} />
    </MemberScreen>
  );
}

function LedgerRow({ entry }: { entry: PointsEntry }) {
  const plus = entry.delta > 0;
  const match = entry.label.match(/^訂單\s+(\S+)\s*(.*)$/);
  const order = match?.[1];
  const title = match?.[2] || entry.label;
  const d = new Date(entry.date);
  const row = (
    <View style={[styles.row, styles.rule]}>
      <View style={styles.date}>
        <T variant="latin" style={{ fontSize: 22, lineHeight: 26 }}>
          {Number.isNaN(d.getTime()) ? '' : d.getDate()}
        </T>
        <T variant="caption">{weekday(entry.date)}</T>
      </View>
      <View style={{ flex: 1 }}>
        <T variant="label" numberOfLines={2}>
          {title}
        </T>
        {order ? (
          <View style={styles.orderLink}>
            <T variant="caption" color={color.tealDeep} style={{ fontFamily: font.num, letterSpacing: 0.3 }}>
              {order}
            </T>
            <Icon name="chevronRight" size={11} color={color.tealDeep} />
          </View>
        ) : (
          <T variant="caption" style={{ marginTop: 1 }}>
            {entry.id === 'welcome' ? '入會' : '活動回饋'}
          </T>
        )}
      </View>
      <T style={[styles.delta, !plus && { color: color.ink2 }]}>{signed(entry.delta)}</T>
    </View>
  );
  if (!order) return row;
  return (
    <Press onPress={() => router.push(`/order/${order}` as Href)} scaleTo={0.985} accessibilityLabel={`${title}，${plus ? '獲得' : '折抵'} ${Math.abs(entry.delta)} 點，查看訂單 ${order}`}>
      {row}
    </Press>
  );
}

const styles = StyleSheet.create({
  top: { backgroundColor: color.tealInk, paddingHorizontal: space.gutter, paddingBottom: space.xxl, borderBottomRightRadius: 64 },
  balanceRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 6 },
  balance: { fontFamily: font.numLight, fontSize: 84, lineHeight: 88, letterSpacing: -2.5, color: color.onDark, fontVariant: ['tabular-nums', 'lining-nums'] },
  worthRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 2 },
  worth: { borderBottomWidth: 2, borderBottomColor: color.logoRed, paddingBottom: 1 },
  track: { height: 2, backgroundColor: color.lineDark, marginTop: space.xl },
  fill: { height: 2, backgroundColor: color.teal },
  stats: { flexDirection: 'row', marginTop: space.xxl },
  stat: { flex: 1, gap: 2 },
  statRule: { borderLeftWidth: StyleSheet.hairlineWidth, borderColor: color.lineDark, paddingLeft: 14 },
  nudge: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: space.xl, paddingTop: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineDark, marginRight: 28 },
  none: { paddingHorizontal: space.gutter, paddingVertical: space.xxl },
  group: { paddingHorizontal: space.gutter, marginTop: space.xl },
  month: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingBottom: 10 },
  monthName: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, minHeight: 68 },
  date: { width: 40 },
  orderLink: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 2 },
  delta: { fontFamily: font.num, fontSize: 17, lineHeight: 22, color: color.ink, fontVariant: ['tabular-nums', 'lining-nums'] },
  steps: { paddingHorizontal: space.gutter },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, paddingVertical: space.lg },
  stepNum: { fontFamily: font.numLight, fontSize: 40, lineHeight: 44, color: color.tealDeep, width: 54 },
  campaign: { flexDirection: 'row', alignItems: 'center', gap: space.lg, marginHorizontal: space.gutter, marginTop: space.xl, paddingVertical: space.xl, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  campaignPhoto: { width: 92, height: 112, overflow: 'hidden', backgroundColor: color.stage },
  disclaimer: { paddingHorizontal: space.gutter, marginTop: space.xl },
});
