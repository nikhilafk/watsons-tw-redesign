/**
 * Catalogue structure for the Watsons Taiwan redesign prototype:
 * departments, 優惠活動 campaigns, 折價券, delivery, stores, 好文推薦, WATSLive.
 * Campaign mechanics mirror the current app (買1送1, 第2件5折, 閃電送 1小時, 寵i點數).
 * All promotions, dates and stores are simulated for academic usability testing.
 */
import type { PhotoKey } from './photos';
import { products } from './products';
import type { Campaign, CategoryId, Concern, Coupon, Product, Promo, SkinType, Store, Story } from './types';

export const categories: { id: CategoryId; name: string; blurb: string; cover: PhotoKey; accent: string; soft: string }[] = [
  { id: 'skincare', name: '臉部保養', blurb: '洗卸、保濕、精華、防曬', cover: 'freshMirrorCleanse', accent: '#00A0A0', soft: '#DDF4F0' },
  { id: 'makeup', name: '彩妝', blurb: '底妝、唇彩、眼妝', cover: 'mkCampaignRouge', accent: '#E86A86', soft: '#FFE4EA' },
  { id: 'body', name: '身體沐浴', blurb: '沐浴、身體乳、護手', cover: 'botLavender', accent: '#4FA3D9', soft: '#E5F5FD' },
  { id: 'hair', name: '洗髮護髮', blurb: '洗髮、潤髮、護髮', cover: 'portraitBraids', accent: '#8C6FE0', soft: '#EFEAFF' },
  { id: 'oral', name: '口腔保健', blurb: '牙膏、漱口水', cover: 'friendsSelfie', accent: '#1FA97A', soft: '#E1F6EE' },
  { id: 'men', name: '男士專區', blurb: '洗臉、保濕、清爽', cover: 'menCream', accent: '#2F5D73', soft: '#E3EDF2' },
];

export const categoryById = (id: string) => categories.find((c) => c.id === id);

/** Sub-categories are derived from the real product data so filters never show empty groups. */
export function subcategoriesOf(category: CategoryId) {
  return [...new Set(products.filter((p) => p.category === category).map((p) => p.subcategory))];
}

export const promoLabel: Record<Promo, string> = {
  bogo: '買1送1',
  second50: '第2件5折',
  online: '網路限定',
  new: '新品',
  express: '閃電送',
  points: '寵i加碼',
  gift: '滿額贈',
};

const withPromo = (promo: Promo) => products.filter((p) => p.promos.includes(promo)).map((p) => p.id);

/** 優惠活動 — the campaigns that drive the home carousel and the promotions hub. */
export const campaigns: Campaign[] = [
  {
    id: 'moisture-week',
    title: '冬季保濕週',
    kicker: '全館保養指定品',
    headline: '第2件5折',
    period: '11/20（四）– 12/10（三）',
    description: '天氣轉冷、肌膚容易乾癢。精選保濕乳霜、化妝水與身體乳，第 2 件 5 折，一次補齊整個冬天。',
    rules: ['限指定商品，同品項第 2 件享 5 折', '不得與買1送1 合併使用', '數量有限，售完為止'],
    cover: 'campaignSunlight',
    accent: '#FF7A66',
    productIds: withPromo('second50'),
  },
  {
    id: 'bogo',
    title: '買1送1 狂歡',
    kicker: '每週三上新',
    headline: '買1送1',
    period: '11/26（三）– 12/02（二）',
    description: '洗沐、口腔、日常保養指定品買 1 送 1，囤貨最划算。',
    rules: ['放入 2 件只需付 1 件', '贈品為同品項', '限量供應，售完為止'],
    cover: 'ritualRobeLight',
    accent: '#FFE45C',
    productIds: withPromo('bogo'),
  },
  {
    id: 'express',
    title: '閃電送 1 小時',
    kicker: '鄰近門市快速出貨',
    headline: '滿$1,000 折$120',
    period: '即日起 – 12/31（三）',
    description: '下單後由鄰近門市出貨，最快 1 小時送到家。選擇閃電送，滿 $1,000 自動折 $120。',
    rules: ['限選擇「閃電送 1 小時」之訂單', '符合條件時結帳自動套用，不需輸入代碼', '每筆訂單限用一次'],
    cover: 'freshHeadband',
    accent: '#00A0A0',
    productIds: withPromo('express'),
    code: 'FLASH120',
  },
  {
    id: 'chongi-day',
    title: '寵i會員日',
    kicker: '會員限定',
    headline: '指定品 點數 5 倍',
    period: '每月 1 日、15 日',
    description: '寵i會員購買指定品享點數加碼回饋，點數可於結帳折抵。（點數規則為示意）',
    rules: ['需登入寵i會員', '加碼點數於訂單完成後入帳', '點數 300 點折抵 NT$1（示意）'],
    cover: 'campaignLeaf',
    accent: '#00A0A0',
    productIds: withPromo('points'),
  },
  {
    id: 'new-in',
    title: '新品報到',
    kicker: '本月新上架',
    headline: '搶先試',
    period: '11 月新品',
    description: '開架美妝、保養本月新品搶先看。',
    rules: ['新品數量有限', '部分商品限網路販售'],
    cover: 'mkCampaignCoral',
    accent: '#B7A6F4',
    productIds: withPromo('new'),
  },
  {
    id: 'online-only',
    title: '網路限定',
    kicker: '只在屈臣氏 APP',
    headline: '線上獨家',
    period: '即日起',
    description: '只在線上商店販售的限定組合與獨家價格。',
    rules: ['僅限線上訂購', '可選擇宅配或門市取貨'],
    cover: 'frSatin',
    accent: '#132A2A',
    productIds: withPromo('online'),
  },
  {
    id: 'gift',
    title: '滿額好禮',
    kicker: '指定品牌',
    headline: '滿$1,500 送好禮',
    period: '11/26（三）– 12/15（一）',
    description: '購買指定商品滿額即送品牌好禮，送完為止。（贈品內容為示意）',
    rules: ['贈品隨訂單出貨', '退貨需連同贈品一併退回'],
    cover: 'frHandsPass',
    accent: '#E42313',
    productIds: withPromo('gift'),
  },
];

export const campaignById = (id: string) => campaigns.find((c) => c.id === id);

export const coupons: Coupon[] = [
  { code: 'W12', title: '滿 $500 折 $50', minSpend: 500, discount: 50, note: '全站適用', expires: '2026/12/31' },
  { code: 'JCDD', title: '滿 $1,200 折 $100', minSpend: 1200, discount: 100, note: '全站適用', expires: '2026/12/31' },
  { code: 'FLASH120', title: '閃電送滿 $1,000 折 $120', minSpend: 1000, discount: 120, note: '限閃電送 1 小時訂單', expires: '2026/12/31', expressOnly: true },
  { code: 'CHONGI80', title: '寵i會員 滿 $800 折 $80', minSpend: 800, discount: 80, note: '會員專屬（示意）', expires: '2026/12/15', memberOnly: true },
];

export const couponByCode = (code: string) => coupons.find((c) => c.code.toUpperCase() === code.trim().toUpperCase());

export const deliveryOptions = [
  { id: 'express' as const, title: '閃電送 1 小時', detail: '由鄰近門市出貨，最快 1 小時送達', fee: 99, freeOver: 1500 },
  { id: 'pickup' as const, title: '門市取貨', detail: '1 小時後可至門市取貨，免運費', fee: 0, freeOver: 0 },
  { id: 'home' as const, title: '宅配到府', detail: '2–3 個工作天送達', fee: 80, freeOver: 990 },
];

export const stores: Store[] = [
  { id: 'xinyi', name: '信義旗艦店', district: '台北市信義區', hours: '10:00 – 22:00', services: ['美容諮詢', '閃電送', '門市取貨'], expressReady: true },
  { id: 'zhongshan', name: '中山南西店', district: '台北市中山區', hours: '10:00 – 22:00', services: ['美容諮詢', '閃電送'], expressReady: true },
  { id: 'daan', name: '大安忠孝店', district: '台北市大安區', hours: '09:00 – 23:00', services: ['藥師諮詢', '閃電送'], expressReady: true },
  { id: 'banqiao', name: '板橋車站店', district: '新北市板橋區', hours: '08:00 – 22:00', services: ['藥師諮詢', '門市取貨'], expressReady: false },
  { id: 'taichung', name: '台中勤美店', district: '台中市西區', hours: '10:00 – 22:00', services: ['美容諮詢', '門市取貨'], expressReady: false },
  { id: 'kaohsiung', name: '高雄巨蛋店', district: '高雄市左營區', hours: '10:00 – 22:00', services: ['美容諮詢', '閃電送'], expressReady: true },
];

const byConcern = (c: Concern, n = 4) => products.filter((p) => p.concerns?.includes(c)).slice(0, n).map((p) => p.id);
const byCategory = (c: CategoryId, n = 4) => products.filter((p) => p.category === c).slice(0, n).map((p) => p.id);

/** 好文推薦 — editorial tips in the voice of a Watsons beauty advisor. */
export const stories: Story[] = [
  {
    id: 'winter-moisture',
    title: '換季乾癢怎麼辦？保濕 3 步驟',
    dek: '溫和清潔、立刻補水、乳霜鎖水。冬天保養不用多，順序對了最重要。',
    cover: 'freshMirrorCleanse',
    readMinutes: 3,
    body: [
      { heading: '1　溫和清潔', text: '洗臉水溫接近體溫即可，避免過熱的水帶走肌膚油脂。選擇溫和、不緊繃的洗面乳。' },
      { heading: '2　洗後 3 分鐘內補水', text: '洗完臉趁肌膚微濕時使用化妝水或保濕精華，讓後續保養更好推開。', image: 'texCreamPeach' },
      { heading: '3　乳霜鎖住水分', text: '乾燥部位可以局部加強，晚上睡前多擦一層。身體也別忘了擦身體乳。' },
    ],
    productIds: byConcern('hydration'),
  },
  {
    id: 'sunscreen-guide',
    title: '冬天也要擦防曬嗎？',
    dek: '紫外線一年四季都在。看懂 SPF、PA，選一支擦得住的防曬。',
    cover: 'ritualSunWall',
    readMinutes: 2,
    body: [
      { heading: 'SPF 與 PA', text: 'SPF 主要與 UVB 防護有關，PA 的「+」越多代表 UVA 防護越好。通勤日常可依需求挑選。' },
      { heading: '補擦很重要', text: '長時間在戶外時，記得依產品說明補擦。', image: 'texCreamSwoosh' },
    ],
    productIds: byConcern('sun'),
  },
  {
    id: 'base-makeup',
    title: '新手也能上手的 5 分鐘底妝',
    dek: '一瓶粉底、一支遮瑕、一點蜜粉，通勤妝快速完成。',
    cover: 'freshPinkSponges',
    readMinutes: 3,
    body: [
      { heading: '少量多次', text: '粉底先點在臉部中央，再往外推開，需要的地方再疊加，妝感更自然。' },
      { heading: '定妝重點', text: 'T 字部位輕壓蜜粉，降低出油脫妝的困擾。', image: 'mkPowdersSpoon' },
    ],
    productIds: byCategory('makeup'),
  },
];

export const storyById = (id: string) => stories.find((s) => s.id === id);

/** WATSLive 直播 schedule (simulated). */
export const liveSessions: { id: string; title: string; host: string; when: string; cover: PhotoKey }[] = [
  { id: 'live-1', title: '冬季保濕囤貨清單', host: '屈臣氏美容顧問', when: '11/28（五）20:00', cover: 'freshGlitterMask' },
  { id: 'live-2', title: '開架底妝實測', host: '屈臣氏彩妝師', when: '12/02（二）20:30', cover: 'flatLilacBrushes' },
  { id: 'live-3', title: '藥師聊敏感肌保養', host: '屈臣氏藥師', when: '12/05（五）19:30', cover: 'portraitSereneHand' },
];

export const skinTypeLabel: Record<SkinType, string> = {
  dry: '乾性肌',
  oily: '油性肌',
  combination: '混合肌',
  sensitive: '敏感肌',
  normal: '中性肌',
};

export const concernLabel: Record<Concern, string> = {
  hydration: '保濕',
  acne: '痘痘粉刺',
  brightening: '暗沉',
  sensitive: '泛紅敏感',
  sun: '防曬',
  aging: '細紋',
};

export const trendingSearches = ['適樂膚', '防曬', '卸妝', '理膚寶水', '買1送1', '洗髮精', '牙膏', '粉底'];

export const productsByIds = (ids: string[]) => ids.map((id) => products.find((p) => p.id === id)).filter((p): p is Product => !!p);
