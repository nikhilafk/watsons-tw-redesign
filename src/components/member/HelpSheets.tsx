import { router, type Href } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Accordion } from '@/components/chrome';
import { Icon } from '@/components/Icon';
import { Sheet } from '@/components/Sheet';
import { T } from '@/components/T';
import { POINTS_PER_NT, VIP_THRESHOLD, WELCOME_POINTS, formatNumber } from '@/store/store';
import { color, leaf, space } from '@/theme';

import { RowLink } from './parts';

export const FAQ: { q: string; a: string }[] = [
  { q: '如何成為寵i會員？', a: `在「我的」點選「登入 / 註冊」，輸入姓名與手機號碼即可加入。本示範不會傳送簡訊，加入後獲得入會禮 ${formatNumber(WELCOME_POINTS)} 點（示意）。` },
  { q: '寵i點數怎麼累積？', a: '本示範中每消費 NT$1 累積 1 點，訂單成立後自動入帳，可在「會員點數」查看明細。（示意）' },
  { q: '點數可以折抵多少？', a: `本示範規則為 ${POINTS_PER_NT} 點折抵 NT$1，結帳時可選擇是否使用點數。（示意）` },
  { q: '優惠券怎麼使用？', a: '不用領取、也不用輸入代碼。購物袋會自動比較所有門檻與配送方式，直接套用折最多的那一張；每筆訂單限用一張。' },
  { q: '閃電送多久會送到？', a: '由鄰近門市出貨，最快 1 小時送達。部分門市未提供閃電送，可在「查詢門市」查看。' },
  { q: '怎麼升級寵i VIP？', a: `本示範中累積消費滿 NT$${formatNumber(VIP_THRESHOLD)} 即自動升級為寵i VIP。（示意）` },
  { q: '門市取貨要帶什麼？', a: '訂單可取貨後，請出示訂單編號至選擇的門市櫃檯取貨。可在「查詢門市」設定常用取貨門市。' },
];

/** 常見問題 — honest answers describing the prototype's simulated rules. */
export function FaqSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose} eyebrow="幫助中心" title="常見問題">
      <ScrollView contentContainerStyle={styles.pad} showsVerticalScrollIndicator={false}>
        {FAQ.map((f, i) => (
          <Accordion key={f.q} title={f.q} initiallyOpen={i === 0}>
            <T variant="body">{f.a}</T>
          </Accordion>
        ))}
        <T variant="caption" style={{ marginTop: space.lg }}>
          本 App 為非官方學術設計提案，會員、點數與優惠規則皆為示意，實際權益請以屈臣氏官方公告為準。
        </T>
      </ScrollView>
    </Sheet>
  );
}

/** 線上客服 — the prototype has no live agent, so we say so and offer self-service paths. */
export function SupportSheet({ visible, onClose, onFaq }: { visible: boolean; onClose: () => void; onFaq: () => void }) {
  const go = (href: Href) => {
    onClose();
    setTimeout(() => router.push(href), 220);
  };
  return (
    <Sheet visible={visible} onClose={onClose} eyebrow="客服中心" title="線上客服">
      <ScrollView contentContainerStyle={styles.pad} showsVerticalScrollIndicator={false}>
        <View style={[styles.notice, leaf(20, 6)]}>
          <View style={[styles.noticeIcon, leaf(14, 4)]}>
            <Icon name="chat" size={22} color={color.white} strokeWidth={2} />
          </View>
          <View style={{ flex: 1 }}>
            <T variant="title" color={color.tealInk}>
              示範版本未連接客服
            </T>
            <T variant="bodyS" color={color.tealInk} style={{ marginTop: 2 }}>
              這是屈臣氏 App 的學術設計提案，線上客服沒有連線，訊息不會送出。實際問題請使用屈臣氏官方 App 或官網的客服管道。
            </T>
          </View>
        </View>
        <T variant="labelS" color={color.ink2} style={{ marginTop: space.xl, marginBottom: space.xs }}>
          你也可以先試試
        </T>
        <View style={[styles.list, leaf(18, 5)]}>
          <RowLink icon="package" label="查看訂單進度" onPress={() => go('/orders' as Href)} />
          <RowLink
            icon="help"
            label="常見問題"
            onPress={() => {
              onClose();
              setTimeout(onFaq, 320);
            }}
          />
          <RowLink icon="pin" label="查詢門市與營業時間" onPress={() => go('/stores' as Href)} last />
        </View>
      </ScrollView>
    </Sheet>
  );
}

/** 關於這個示範 */
export function AboutSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose} eyebrow="關於" title="關於這個示範 App">
      <ScrollView contentContainerStyle={styles.pad} showsVerticalScrollIndicator={false}>
        <T variant="body">
          本 App 為台灣屈臣氏介面之非官方學術設計提案，用於使用性研究。商品價格、優惠活動、寵i會員、點數與付款流程皆為模擬，不會產生實際交易，也與屈臣氏官方無關。
        </T>
        <T variant="body" style={{ marginTop: space.md }}>
          會員資料、收藏與訂單只儲存在這台裝置上，登出或清除瀏覽器資料即可移除。
        </T>
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: space.gutter, paddingBottom: space.lg },
  notice: { flexDirection: 'row', gap: space.md, backgroundColor: color.porcelain, borderWidth: StyleSheet.hairlineWidth, borderColor: color.line, padding: space.lg, marginTop: space.xs },
  noticeIcon: { width: 44, height: 44, backgroundColor: color.tealInk, alignItems: 'center', justifyContent: 'center' },
  list: { backgroundColor: color.white, borderWidth: 1, borderColor: color.line, overflow: 'hidden' },
});
